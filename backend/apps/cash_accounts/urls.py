from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import AccountTransactionViewSet, AccountTransferViewSet, AccountViewSet, CashBookView

router = DefaultRouter()
router.register(r'transactions', AccountTransactionViewSet, basename='account-transactions')
router.register(r'transfers', AccountTransferViewSet, basename='account-transfers')
router.register(r'', AccountViewSet, basename='accounts')

urlpatterns = [
    path('cash-book/', CashBookView.as_view(), name='cash-book'),
    path('', include(router.urls)),
]
