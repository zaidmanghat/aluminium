from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from common.permissions import has_role_permission
from .models import Invoice
from .serializers import InvoiceSerializer
from .services import cancel_invoice, create_invoice, finalize_invoice


class InvoiceViewSet(viewsets.ModelViewSet):
    queryset = Invoice.objects.select_related('client', 'project').prefetch_related('items', 'linked_challans__challan').all()
    serializer_class = InvoiceSerializer
    permission_classes = [has_role_permission('invoices')]
    filterset_fields = ['client', 'project', 'status']
    search_fields = ['invoice_number', 'client__name', 'project__job_number']

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        items_data = serializer.validated_data.pop('items', [])
        challan_ids = serializer.validated_data.pop('challan_ids', [])
        auto_finalize = serializer.validated_data.pop('auto_finalize', True)
        invoice = create_invoice(
            validated_data=serializer.validated_data,
            items_data=items_data,
            challan_ids=challan_ids,
            user=request.user,
            auto_finalize=auto_finalize,
        )
        return Response(self.get_serializer(invoice).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.status != 'DRAFT':
            return Response(
                {'detail': 'Finalized invoices cannot be directly edited. Cancel the invoice or issue a reversing entry.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().update(request, *args, **kwargs)

    @action(detail=True, methods=['post'])
    def finalize(self, request, pk=None):
        inv = finalize_invoice(invoice=self.get_object(), user=request.user)
        return Response(self.get_serializer(inv).data)

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        inv = cancel_invoice(invoice=self.get_object(), reason=request.data.get('reason', ''), user=request.user)
        return Response(self.get_serializer(inv).data)
