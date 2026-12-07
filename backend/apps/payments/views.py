from rest_framework import status, viewsets
from rest_framework.response import Response
from common.permissions import has_role_permission
from .models import Payment
from .serializers import PaymentSerializer
from .services import record_payment


class PaymentViewSet(viewsets.ModelViewSet):
    queryset = Payment.objects.select_related('client', 'vendor', 'account').prefetch_related('allocations__invoice', 'allocations__purchase').all()
    serializer_class = PaymentSerializer
    permission_classes = [has_role_permission('payments')]
    filterset_fields = ['payment_type', 'client', 'vendor', 'payment_method', 'account']
    search_fields = ['payment_number', 'reference', 'client__name', 'vendor__name']
    http_method_names = ['get', 'post', 'head', 'options']

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        allocations_data = serializer.validated_data.pop('allocations', [])
        payment = record_payment(
            validated_data=serializer.validated_data,
            allocations_data=allocations_data,
            user=request.user,
        )
        return Response(self.get_serializer(payment).data, status=status.HTTP_201_CREATED)
