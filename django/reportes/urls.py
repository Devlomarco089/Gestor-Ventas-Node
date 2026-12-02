from django.urls import path

from .views import AnulacionesReport, StockBajoReport, VentasDiariasReport

urlpatterns = [
    path('ventas-diarias/', VentasDiariasReport.as_view(), name='reporte-ventas-diarias'),
    path('anulaciones/', AnulacionesReport.as_view(), name='reporte-anulaciones'),
    path('stock-bajo/', StockBajoReport.as_view(), name='reporte-stock-bajo'),
]
