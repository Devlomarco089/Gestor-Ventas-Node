from django.conf import settings
from django.db import models


class Categoria(models.Model):
    nombre = models.CharField(max_length=120, unique=True)
    descripcion = models.TextField(blank=True)

    class Meta:
        ordering = ['nombre']

    def __str__(self):
        return self.nombre


class Proveedor(models.Model):
    nombre = models.CharField(max_length=150)
    cuit = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    telefono = models.CharField(max_length=50, blank=True)
    activo = models.BooleanField(default=True)

    class Meta:
        ordering = ['nombre']

    def __str__(self):
        return self.nombre


class Producto(models.Model):
    id_externo = models.CharField(max_length=100, unique=True, help_text='ID usado en el backend Node, ej: prod-1')
    nombre = models.CharField(max_length=200)
    categoria = models.ForeignKey(Categoria, null=True, blank=True, on_delete=models.SET_NULL, related_name='productos')
    precio_centavos = models.PositiveIntegerField()
    costo_centavos = models.PositiveIntegerField(default=0)
    stock = models.IntegerField(default=0)
    stock_minimo = models.PositiveIntegerField(default=0)
    activo = models.BooleanField(default=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['id_externo']

    def __str__(self):
        return f'{self.id_externo} - {self.nombre}'


class OrdenCompra(models.Model):
    class Estado(models.TextChoices):
        BORRADOR = 'borrador', 'Borrador'
        EMITIDA = 'emitida', 'Emitida'
        RECIBIDA = 'recibida', 'Recibida'
        CANCELADA = 'cancelada', 'Cancelada'

    proveedor = models.ForeignKey(Proveedor, on_delete=models.PROTECT, related_name='ordenes')
    estado = models.CharField(max_length=20, choices=Estado.choices, default=Estado.BORRADOR)
    creada_en = models.DateTimeField(auto_now_add=True)
    creada_por = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    observaciones = models.TextField(blank=True)

    class Meta:
        ordering = ['-creada_en']

    def __str__(self):
        return f'OC #{self.id} - {self.proveedor}'


class LineaOrdenCompra(models.Model):
    orden = models.ForeignKey(OrdenCompra, on_delete=models.CASCADE, related_name='lineas')
    producto = models.ForeignKey(Producto, on_delete=models.PROTECT)
    cantidad = models.PositiveIntegerField()
    costo_unitario_centavos = models.PositiveIntegerField()

    def __str__(self):
        return f'{self.producto} x {self.cantidad}'


class RecepcionMercaderia(models.Model):
    orden = models.ForeignKey(OrdenCompra, on_delete=models.PROTECT, related_name='recepciones')
    recibida_en = models.DateTimeField(auto_now_add=True)
    recibida_por = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    notas = models.TextField(blank=True)

    class Meta:
        ordering = ['-recibida_en']


class MovimientoStock(models.Model):
    class Tipo(models.TextChoices):
        INGRESO = 'ingreso', 'Ingreso'
        AJUSTE = 'ajuste', 'Ajuste'
        VENTA = 'venta', 'Venta'
        ANULACION = 'anulacion', 'Anulación'

    producto = models.ForeignKey(Producto, on_delete=models.PROTECT, related_name='movimientos')
    tipo = models.CharField(max_length=20, choices=Tipo.choices)
    cantidad = models.IntegerField(help_text='Positivo ingresa, negativo egresa')
    stock_resultante = models.IntegerField()
    referencia = models.CharField(max_length=200, blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)
    creado_por = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    detalle = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['-creado_en']

    def __str__(self):
        return f'{self.tipo} {self.producto_id} {self.cantidad}'
