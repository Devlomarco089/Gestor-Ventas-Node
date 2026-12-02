from django.db import models


class EventoVenta(models.Model):
    """Evento idempotente recibido desde el backend Node."""

    event_id = models.CharField(max_length=120, unique=True)
    tipo = models.CharField(max_length=50)  # venta.creada, venta.anulada
    venta_id = models.CharField(max_length=120, blank=True)
    payload = models.JSONField(default=dict)
    recibido_en = models.DateTimeField(auto_now_add=True)
    procesado = models.BooleanField(default=False)
    error = models.TextField(blank=True)

    class Meta:
        ordering = ['-recibido_en']

    def __str__(self):
        return f'{self.tipo} {self.event_id}'
