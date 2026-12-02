from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import EventoVentaViewSet, webhook_ventas

router = DefaultRouter()
router.register('eventos-ventas', EventoVentaViewSet, basename='eventos-ventas')

urlpatterns = [
    path('webhook/ventas/', webhook_ventas, name='webhook-ventas'),
] + router.urls
