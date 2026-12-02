from django.db import transaction
from django.db.models import F
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from integraciones.node_client import NodeClientError, actualizar_stock_producto

from .models import Categoria, MovimientoStock, OrdenCompra, Producto, Proveedor, RecepcionMercaderia
from .serializers import (
    CategoriaSerializer,
    MovimientoStockSerializer,
    OrdenCompraSerializer,
    ProductoSerializer,
    ProveedorSerializer,
    RecepcionMercaderiaSerializer,
)


class CategoriaViewSet(viewsets.ModelViewSet):
    queryset = Categoria.objects.all()
    serializer_class = CategoriaSerializer


class ProveedorViewSet(viewsets.ModelViewSet):
    queryset = Proveedor.objects.all()
    serializer_class = ProveedorSerializer


class ProductoViewSet(viewsets.ModelViewSet):
    queryset = Producto.objects.all()
    serializer_class = ProductoSerializer
    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if 'activo' in params:
            qs = qs.filter(activo=params.get('activo').lower() == 'true')
        if params.get('categoria'):
            qs = qs.filter(categoria_id=params.get('categoria'))
        if params.get('id_externo'):
            qs = qs.filter(id_externo=params.get('id_externo'))
        if params.get('q'):
            qs = qs.filter(nombre__icontains=params.get('q'))
        if params.get('stock_bajo') == 'true':
            qs = qs.filter(stock__lte=F('stock_minimo'))
        return qs


class OrdenCompraViewSet(viewsets.ModelViewSet):
    queryset = OrdenCompra.objects.prefetch_related('lineas', 'lineas__producto').all()
    serializer_class = OrdenCompraSerializer

    @action(detail=True, methods=['post'], url_path='recepcion')
    def recepcion(self, request, pk=None):
        orden = self.get_object()
        if orden.estado == OrdenCompra.Estado.RECIBIDA:
            return Response({'detail': 'La orden ya fue recibida.'}, status=status.HTTP_409_CONFLICT)
        if orden.estado == OrdenCompra.Estado.CANCELADA:
            return Response({'detail': 'La orden está cancelada.'}, status=status.HTTP_409_CONFLICT)
        if not orden.lineas.exists():
            return Response({'detail': 'La orden no tiene líneas.'}, status=status.HTTP_400_BAD_REQUEST)

        notas = request.data.get('notas', '') if isinstance(request.data, dict) else ''
        sync_node = str(request.data.get('sync_node', 'true')).lower() != 'false'

        with transaction.atomic():
            recepcion = RecepcionMercaderia.objects.create(orden=orden, recibida_por=request.user if request.user.is_authenticated else None, notas=notas)
            movimientos = []
            for linea in orden.lineas.select_for_update().select_related('producto'):
                producto = linea.producto
                producto.stock = producto.stock + linea.cantidad
                producto.costo_centavos = linea.costo_unitario_centavos
                producto.save(update_fields=['stock', 'costo_centavos', 'actualizado_en'])
                mov = MovimientoStock.objects.create(
                    producto=producto,
                    tipo=MovimientoStock.Tipo.INGRESO,
                    cantidad=linea.cantidad,
                    stock_resultante=producto.stock,
                    referencia=f'OC:{orden.id}/REC:{recepcion.id}',
                    creado_por=request.user if request.user.is_authenticated else None,
                    detalle={'orden_id': orden.id, 'recepcion_id': recepcion.id},
                )
                movimientos.append(mov)
            orden.estado = OrdenCompra.Estado.RECIBIDA
            orden.save(update_fields=['estado'])

        sync_errores = []
        if sync_node:
            for linea in orden.lineas.select_related('producto'):
                try:
                    actualizar_stock_producto(linea.producto.id_externo, linea.producto.stock)
                except NodeClientError as e:
                    sync_errores.append({'producto': linea.producto.id_externo, 'error': str(e)})

        return Response({
            'recepcion': RecepcionMercaderiaSerializer(recepcion).data,
            'movimientos': MovimientoStockSerializer(movimientos, many=True).data,
            'sync_node': {'ok': len(sync_errores) == 0, 'errores': sync_errores},
        }, status=status.HTTP_201_CREATED)


class MovimientoStockViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = MovimientoStock.objects.select_related('producto').all()
    serializer_class = MovimientoStockSerializer
    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if params.get('producto'):
            qs = qs.filter(producto_id=params.get('producto'))
        if params.get('tipo'):
            qs = qs.filter(tipo=params.get('tipo'))
        return qs
