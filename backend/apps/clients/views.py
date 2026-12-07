from decimal import Decimal
from django.db.models import Sum
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.ledgers.models import LedgerEntry
from apps.ledgers.serializers import LedgerEntrySerializer
from apps.ledgers.services import get_party_balance
from common.permissions import has_role_permission
from common.utilities import log_audit, quantize_money
from .models import Client
from .serializers import ClientSerializer


class ClientViewSet(viewsets.ModelViewSet):
    queryset = Client.objects.all()
    serializer_class = ClientSerializer
    permission_classes = [has_role_permission('clients')]
    search_fields = ['name', 'company_name', 'phone', 'whatsapp_number', 'city', 'cnic_ntn']
    filterset_fields = ['status', 'city']
    ordering_fields = ['name', 'created_at']

    def get_queryset(self):
        qs = super().get_queryset()
        balance_filter = self.request.query_params.get('balance_status')
        if balance_filter in ('pending', 'cleared'):
            ids = []
            for c in qs:
                bal = get_party_balance('CLIENT', c.id)
                if balance_filter == 'pending' and bal > 0:
                    ids.append(c.id)
                elif balance_filter == 'cleared' and bal <= 0:
                    ids.append(c.id)
            qs = qs.filter(id__in=ids)
        return qs

    def destroy(self, request, *args, **kwargs):
        obj = self.get_object()
        obj.soft_delete()
        log_audit(request.user, 'SOFT_DELETE', 'Client', obj.id)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['get'])
    def ledger(self, request, pk=None):
        client = self.get_object()
        qs = LedgerEntry.objects.filter(party_type='CLIENT', party_id=client.id).order_by('entry_date', 'id')
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')
        if start_date:
            qs = qs.filter(entry_date__gte=start_date)
        if end_date:
            qs = qs.filter(entry_date__lte=end_date)

        agg = LedgerEntry.objects.filter(party_type='CLIENT', party_id=client.id).aggregate(
            total_debit=Sum('debit'),
            total_credit=Sum('credit'),
        )
        total_billed = quantize_money(agg['total_debit'] or Decimal('0.00'))
        total_received = quantize_money(agg['total_credit'] or Decimal('0.00'))
        remaining = quantize_money(total_billed - total_received)

        return Response({
            'client': ClientSerializer(client).data,
            'summary': {
                'opening_balance': client.opening_balance,
                'total_billed': total_billed,
                'total_received': total_received,
                'remaining_balance': remaining,
            },
            'entries': LedgerEntrySerializer(qs, many=True).data,
        })
