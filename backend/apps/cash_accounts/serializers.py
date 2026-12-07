from rest_framework import serializers
from .models import Account, AccountTransaction, AccountTransfer


class AccountSerializer(serializers.ModelSerializer):
    account_type_display = serializers.CharField(source='get_account_type_display', read_only=True)

    class Meta:
        model = Account
        fields = [
            'id', 'name', 'account_type', 'account_type_display', 'bank_name',
            'account_number', 'opening_balance', 'current_balance', 'is_active',
            'notes', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'current_balance', 'created_at', 'updated_at']


class AccountTransactionSerializer(serializers.ModelSerializer):
    account_name = serializers.CharField(source='account.name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True, default='System')

    class Meta:
        model = AccountTransaction
        fields = [
            'id', 'account', 'account_name', 'transaction_date', 'transaction_type',
            'amount', 'running_balance', 'reference_type', 'reference_id',
            'reference_number', 'description', 'created_by_name', 'created_at',
        ]


class AccountTransferSerializer(serializers.ModelSerializer):
    from_account_name = serializers.CharField(source='from_account.name', read_only=True)
    to_account_name = serializers.CharField(source='to_account.name', read_only=True)

    class Meta:
        model = AccountTransfer
        fields = [
            'id', 'from_account', 'from_account_name', 'to_account', 'to_account_name',
            'transfer_date', 'amount', 'reference', 'notes', 'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class ManualAccountAdjustmentSerializer(serializers.Serializer):
    transaction_type = serializers.ChoiceField(choices=['IN', 'OUT'])
    amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    transaction_date = serializers.DateField()
    reference_number = serializers.CharField(required=False, allow_blank=True, default='')
    description = serializers.CharField(required=True)
