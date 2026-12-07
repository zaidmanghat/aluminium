from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import ExpenseViewSet, IncomeViewSet

router = DefaultRouter()
router.register(r'income', IncomeViewSet, basename='income')
router.register(r'expenses', ExpenseViewSet, basename='expenses')

urlpatterns = [path('', include(router.urls))]
