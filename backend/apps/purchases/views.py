from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from common.permissions import has_role_permission
from .models import Purchase, PurchaseReturn
from .serializers import PurchaseReturnSerializer, PurchaseSerializer
from .services import confirm_purchase, create_purchase, create_purchase_return


class PurchaseViewSet(viewsets.ModelViewSet):
    queryset = Purchase.objects.select_related('vendor', 'account').prefetch_related('items__material').all()
    serializer_class = PurchaseSerializer
    permission_classes = [has_role_permission('purchases')]
    filterset_fields = ['vendor', 'status', 'payment_method']
    search_fields = ['purchase_number', 'bill_number', 'vendor__name']
    http_method_names = ['get', 'post', 'head', 'options']

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        items_data = serializer.validated_data.pop('items')
        auto_confirm = serializer.validated_data.pop('auto_confirm', True)
        purchase = create_purchase(
            validated_data=serializer.validated_data,
            items_data=items_data,
            user=request.user,
            auto_confirm=auto_confirm,
        )
        return Response(self.get_serializer(purchase).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def confirm(self, request, pk=None):
        purchase = self.get_object()
        purchase = confirm_purchase(purchase=purchase, user=request.user)
        return Response(self.get_serializer(purchase).data)


class PurchaseReturnViewSet(viewsets.ModelViewSet):
    queryset = PurchaseReturn.objects.select_related('purchase', 'vendor', 'account').prefetch_related('items__material').all()
    serializer_class = PurchaseReturnSerializer
    permission_classes = [has_role_permission('purchases')]
    filterset_fields = ['vendor', 'purchase', 'settlement_type']
    search_fields = ['return_number', 'purchase__purchase_number', 'vendor__name']
    http_method_names = ['get', 'post', 'head', 'options']

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        items_data = serializer.validated_data.pop('items')
        pr = create_purchase_return(validated_data=serializer.validated_data, items_data=items_data, user=request.user)
        return Response(self.get_serializer(pr).data, status=status.HTTP_201_CREATED)
