import hashlib
import hmac

from django.conf import settings
from django.db import transaction
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from inventario.models import MovimientoStock, Producto

from .models import EventoVenta
from .serializers import EventoVentaSerializer


class EventoVentaViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = EventoVenta.objects.all()
    serializer_class = EventoVentaSerializer


def _secret_valido(request):
    secret = settings.NODE_WEBHOOK_SECRET
    proporcionado = request.headers.get('X-Webhook-Secret', '')
    if not secret or not proporcionado:
        return False
    return hmac.compare_digest(secret, proporcionado)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def webhook_ventas(request):
    if not _secret_valido(request):
        return Response({'detail': 'Secret inválido.'}, status=status.HTTP_401_UNAUTHORIZED)

    data = request.data if isinstance(request.data, dict) else {}
    event_id = str(data.get('event_id') or '').strip()
    tipo = str(data.get('tipo') or '').strip()
    venta_id = str(data.get('venta_id') or '').strip()
    payload = data.get('payload') if isinstance(data.get('payload'), dict) else data

    if not event_id or not tipo:
        return Response({'detail': 'event_id y tipo son obligatorios.'}, status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        evento, creado = EventoVenta.objects.get_or_create(
            event_id=event_id,
            defaults={'tipo': tipo, 'venta_id': venta_id, 'payload': payload},
        )
        if not creado:
            return Response({'status': 'duplicado', 'event_id': event_id}, status=status.HTTP_200_OK)

        try:
            _aplicar_evento(evento)
            evento.procesado = True
            evento.save(update_fields=['procesado'])
        except Exception as e:
            evento.error = str(e)
            evento.save(update_fields=['error'])
            return Response({'status': 'recibido_con_error', 'event_id': event_id, 'error': str(e)}, status=status.HTTP_202_ACCEPTED)

    return Response({'status': 'procesado', 'event_id': event_id}, status=status.HTTP_201_CREATED)


def _aplicar_evento(evento: EventoVenta):
    payload = evento.payload or {}
    tipo = evento.tipo
    items = payload.get('items') or []

    if tipo == 'venta.creada':
        factor = -1
        tipo_mov = MovimientoStock.Tipo.VENTA
    elif tipo == 'venta.anulada':
        factor = 1
        tipo_mov = MovimientoStock.Tipo.ANULACION
    else:
        return

    for item in items:
        producto_id = item.get('productoId') or item.get('producto_id')
        cantidad = int(item.get('cantidad', 0))
        if not producto_id or cantidad == 0:
            continue
        producto = Producto.objects.select_for_update().filter(id_externo=str(producto_id)).first()
        if not producto:
            continue
        delta = factor * cantidad
        producto.stock = producto.stock + delta
        producto.save(update_fields=['stock', 'actualizado_en'])
        MovimientoStock.objects.create(
            producto=producto,
            tipo=tipo_mov,
            cantidad=delta,
            stock_resultante=producto.stock,
            referencia=f'NODE:{evento.venta_id or evento.event_id}',
            detalle={'event_id': evento.event_id, 'tipo': tipo},
        )
