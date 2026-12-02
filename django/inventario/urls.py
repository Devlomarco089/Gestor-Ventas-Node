from rest_framework.routers import DefaultRouter

from .views import CategoriaViewSet, MovimientoStockViewSet, OrdenCompraViewSet, ProductoViewSet, ProveedorViewSet

router = DefaultRouter()
router.register('categorias', CategoriaViewSet)
router.register('proveedores', ProveedorViewSet)
router.register('productos', ProductoViewSet)
router.register('ordenes-compra', OrdenCompraViewSet)
router.register('movimientos-stock', MovimientoStockViewSet)

urlpatterns = router.urls
