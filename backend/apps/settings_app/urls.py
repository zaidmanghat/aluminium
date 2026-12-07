from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import CompanySettingView, ExpenseCategoryViewSet, IncomeCategoryViewSet

router = DefaultRouter()
router.register(r'income-categories', IncomeCategoryViewSet, basename='income-categories')
router.register(r'expense-categories', ExpenseCategoryViewSet, basename='expense-categories')

urlpatterns = [
    path('company/', CompanySettingView.as_view(), name='company-settings'),
    path('', include(router.urls)),
]
