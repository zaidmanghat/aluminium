from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import PurchaseReturnViewSet, PurchaseViewSet

router = DefaultRouter()
router.register(r'returns', PurchaseReturnViewSet, basename='purchase-returns')
router.register(r'', PurchaseViewSet, basename='purchases')

urlpatterns = [path('', include(router.urls))]
