from rest_framework import serializers
from .models import Payment, PaymentAllocation


class PaymentAllocationSerializer(serializers.ModelSerializer):
    invoice_number = serializers.CharField(source='invoice.invoice_number', read_only=True, default='')
    purchase_number = serializers.CharField(source='purchase.purchase_number', read_only=True, default='')

    class Meta:
        model = PaymentAllocation
        fields = ['id', 'invoice', 'invoice_number', 'purchase', 'purchase_number', 'allocated_amount']
        read_only_fields = ['id']


class PaymentSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source='client.name', read_only=True, default='')
    vendor_name = serializers.CharField(source='vendor.name', read_only=True, default='')
    account_name = serializers.CharField(source='account.name', read_only=True)
    allocations = PaymentAllocationSerializer(many=True, required=False)

    class Meta:
        model = Payment
        fields = [
            'id', 'payment_number', 'payment_type', 'payment_date',
            'client', 'client_name', 'vendor', 'vendor_name',
            'amount', 'allocated_amount', 'unallocated_amount',
            'payment_method', 'account', 'account_name', 'reference',
            'notes', 'is_advance', 'allocations', 'created_at',
        ]
        read_only_fields = ['id', 'payment_number', 'allocated_amount', 'unallocated_amount', 'is_advance', 'created_at']
