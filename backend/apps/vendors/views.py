from decimal import Decimal
from django.db.models import Sum
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.ledgers.models import LedgerEntry
from apps.ledgers.serializers import LedgerEntrySerializer
from common.permissions import has_role_permission
from common.utilities import log_audit, quantize_money
from .models import Vendor
from .serializers import VendorSerializer


class VendorViewSet(viewsets.ModelViewSet):
    queryset = Vendor.objects.all()
    serializer_class = VendorSerializer
    permission_classes = [has_role_permission('vendors')]
    search_fields = ['name', 'phone', 'address']
    filterset_fields = ['vendor_type', 'status']
    ordering_fields = ['name', 'created_at']

    def destroy(self, request, *args, **kwargs):
        obj = self.get_object()
        obj.soft_delete()
        log_audit(request.user, 'SOFT_DELETE', 'Vendor', obj.id)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['get'])
    def ledger(self, request, pk=None):
        vendor = self.get_object()
        qs = LedgerEntry.objects.filter(party_type='VENDOR', party_id=vendor.id).order_by('entry_date', 'id')
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')
        if start_date:
            qs = qs.filter(entry_date__gte=start_date)
        if end_date:
            qs = qs.filter(entry_date__lte=end_date)

        agg = LedgerEntry.objects.filter(party_type='VENDOR', party_id=vendor.id).aggregate(
            total_debit=Sum('debit'),
            total_credit=Sum('credit'),
        )
        total_purchased = quantize_money(agg['total_credit'] or Decimal('0.00'))
        total_paid = quantize_money(agg['total_debit'] or Decimal('0.00'))
        remaining = quantize_money(total_purchased - total_paid)

        return Response({
            'vendor': VendorSerializer(vendor).data,
            'summary': {
                'opening_balance': vendor.opening_balance,
                'total_purchased': total_purchased,
                'total_paid': total_paid,
                'remaining_payable': remaining,
            },
            'entries': LedgerEntrySerializer(qs, many=True).data,
        })
