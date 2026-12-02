from collections import defaultdict
from datetime import datetime

from django.db.models import F
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from integraciones.models import EventoVenta
from inventario.models import Producto


class VentasDiariasReport(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        desde = request.query_params.get('desde')
        hasta = request.query_params.get('hasta')
        qs = EventoVenta.objects.filter(tipo='venta.creada', procesado=True).order_by('recibido_en')
        if desde:
            qs = qs.filter(recibido_en__date__gte=desde)
        if hasta:
            qs = qs.filter(recibido_en__date__lte=hasta)

        dias = defaultdict(lambda: {'fecha': None, 'cantidad_ventas': 0, 'total_centavos': 0, 'descuento_centavos': 0})
        for ev in qs:
            fecha = ev.recibido_en.date().isoformat()
            d = dias[fecha]
            d['fecha'] = fecha
            d['cantidad_ventas'] += 1
            payload = ev.payload or {}
            d['total_centavos'] += int(payload.get('totalCentavos', 0) or 0)
            d['descuento_centavos'] += int(payload.get('descuentoCentavos', 0) or 0)

        return Response(sorted(dias.values(), key=lambda x: x['fecha']))


class AnulacionesReport(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = EventoVenta.objects.filter(tipo='venta.anulada').order_by('-recibido_en')
        data = [
            {
                'event_id': ev.event_id,
                'venta_id': ev.venta_id,
                'recibido_en': ev.recibido_en,
                'procesado': ev.procesado,
                'error': ev.error,
            }
            for ev in qs[:200]
        ]
        return Response(data)


class StockBajoReport(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        productos = Producto.objects.filter(activo=True, stock__lte=F('stock_minimo')).order_by('stock', 'nombre')
        return Response([
            {
                'id_externo': p.id_externo,
                'nombre': p.nombre,
                'stock': p.stock,
                'stock_minimo': p.stock_minimo,
                'faltante': max(p.stock_minimo - p.stock, 0),
            }
            for p in productos
        ])
