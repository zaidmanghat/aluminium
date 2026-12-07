from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import (
    LowStockReportView,
    MaterialCategoryViewSet,
    MaterialViewSet,
    StockAdjustmentViewSet,
    StockMovementViewSet,
    StockValuationView,
)

router = DefaultRouter()
router.register(r'categories', MaterialCategoryViewSet, basename='material-categories')
router.register(r'materials', MaterialViewSet, basename='materials')
router.register(r'movements', StockMovementViewSet, basename='stock-movements')
router.register(r'adjustments', StockAdjustmentViewSet, basename='stock-adjustments')

urlpatterns = [
    path('low-stock/', LowStockReportView.as_view(), name='low-stock'),
    path('valuation/', StockValuationView.as_view(), name='stock-valuation'),
    path('', include(router.urls)),
]
