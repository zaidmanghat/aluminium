from datetime import date
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from common.permissions import has_role_permission
from common.utilities import log_audit
from .models import Account, AccountTransaction, AccountTransfer
from .serializers import (
    AccountSerializer,
    AccountTransactionSerializer,
    AccountTransferSerializer,
    ManualAccountAdjustmentSerializer,
)
from .services import (
    create_account,
    get_cash_book,
    record_account_transaction,
    transfer_between_accounts,
)


class AccountViewSet(viewsets.ModelViewSet):
    queryset = Account.objects.all()
    serializer_class = AccountSerializer
    permission_classes = [has_role_permission('accounts')]
    search_fields = ['name', 'bank_name', 'account_number']
    filterset_fields = ['account_type', 'is_active']

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        account = create_account(validated_data=serializer.validated_data, user=request.user)
        return Response(self.get_serializer(account).data, status=status.HTTP_201_CREATED)

    def perform_update(self, serializer):
        before = AccountSerializer(self.get_object()).data
        # Prevent altering opening_balance after creation directly
        serializer.validated_data.pop('opening_balance', None)
        obj = serializer.save()
        log_audit(self.request.user, 'UPDATE', 'Account', obj.id, before_data=before, after_data=AccountSerializer(obj).data)

    def destroy(self, request, *args, **kwargs):
        obj = self.get_object()
        obj.soft_delete()
        log_audit(request.user, 'SOFT_DELETE', 'Account', obj.id)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['post'])
    def manual_entry(self, request, pk=None):
        account = self.get_object()
        serializer = ManualAccountAdjustmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tx = record_account_transaction(
            account=account,
            transaction_type=serializer.validated_data['transaction_type'],
            amount=serializer.validated_data['amount'],
            transaction_date=serializer.validated_data['transaction_date'],
            reference_type='DEPOSIT' if serializer.validated_data['transaction_type'] == 'IN' else 'WITHDRAWAL',
            reference_id=str(account.id),
            reference_number=serializer.validated_data.get('reference_number', ''),
            description=serializer.validated_data['description'],
            user=request.user,
        )
        return Response(AccountTransactionSerializer(tx).data, status=status.HTTP_201_CREATED)


class AccountTransactionViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AccountTransaction.objects.select_related('account', 'created_by').all()
    serializer_class = AccountTransactionSerializer
    permission_classes = [has_role_permission('accounts')]
    filterset_fields = ['account', 'transaction_type', 'reference_type']
    search_fields = ['reference_number', 'description', 'account__name']
    ordering_fields = ['transaction_date', 'amount', 'id']


class AccountTransferViewSet(viewsets.ModelViewSet):
    queryset = AccountTransfer.objects.select_related('from_account', 'to_account').all()
    serializer_class = AccountTransferSerializer
    permission_classes = [has_role_permission('accounts')]
    http_method_names = ['get', 'post', 'head', 'options']

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        transfer = transfer_between_accounts(
            from_account=serializer.validated_data['from_account'],
            to_account=serializer.validated_data['to_account'],
            amount=serializer.validated_data['amount'],
            transfer_date=serializer.validated_data['transfer_date'],
            reference=serializer.validated_data.get('reference', ''),
            notes=serializer.validated_data.get('notes', ''),
            user=request.user,
        )
        return Response(self.get_serializer(transfer).data, status=status.HTTP_201_CREATED)


class CashBookView(APIView):
    permission_classes = [has_role_permission('accounts')]

    def get(self, request):
        today = date.today()
        start_str = request.query_params.get('start_date')
        end_str = request.query_params.get('end_date')
        start_date = date.fromisoformat(start_str) if start_str else today
        end_date = date.fromisoformat(end_str) if end_str else today
        account_id = request.query_params.get('account')
        account_type = request.query_params.get('account_type')

        data = get_cash_book(
            start_date=start_date,
            end_date=end_date,
            account_id=account_id,
            account_type=account_type,
        )
        return Response({
            'start_date': data['start_date'],
            'end_date': data['end_date'],
            'opening_balance': data['opening_balance'],
            'total_received': data['total_received'],
            'total_paid': data['total_paid'],
            'closing_balance': data['closing_balance'],
            'transactions': AccountTransactionSerializer(data['transactions'], many=True).data,
        })
