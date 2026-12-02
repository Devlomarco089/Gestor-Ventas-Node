from rest_framework import serializers

from .models import EventoVenta


class EventoVentaSerializer(serializers.ModelSerializer):
    class Meta:
        model = EventoVenta
        fields = ['id', 'event_id', 'tipo', 'venta_id', 'payload', 'recibido_en', 'procesado', 'error']
        read_only_fields = ['recibido_en', 'procesado', 'error']
