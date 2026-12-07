from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import DeliveryChallanViewSet

router = DefaultRouter()
router.register(r'', DeliveryChallanViewSet, basename='challans')

urlpatterns = [path('', include(router.urls))]
