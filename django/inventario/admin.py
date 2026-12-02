from django.contrib import admin

from .models import Categoria, LineaOrdenCompra, MovimientoStock, OrdenCompra, Producto, Proveedor, RecepcionMercaderia

admin.site.register(Categoria)
admin.site.register(Proveedor)
admin.site.register(Producto)
admin.site.register(OrdenCompra)
admin.site.register(LineaOrdenCompra)
admin.site.register(RecepcionMercaderia)
admin.site.register(MovimientoStock)
