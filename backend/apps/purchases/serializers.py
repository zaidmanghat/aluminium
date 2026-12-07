from rest_framework import serializers
from .models import Purchase, PurchaseItem, PurchaseReturn, PurchaseReturnItem


class PurchaseItemSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source='material.name', read_only=True)
    material_sku = serializers.CharField(source='material.sku', read_only=True)

    class Meta:
        model = PurchaseItem
        fields = ['id', 'material', 'material_name', 'material_sku', 'quantity', 'unit', 'rate', 'amount']
        read_only_fields = ['id', 'amount']


class PurchaseSerializer(serializers.ModelSerializer):
    vendor_name = serializers.CharField(source='vendor.name', read_only=True)
    account_name = serializers.CharField(source='account.name', read_only=True, default='')
    items = PurchaseItemSerializer(many=True)
    auto_confirm = serializers.BooleanField(write_only=True, required=False, default=True)

    class Meta:
        model = Purchase
        fields = [
            'id', 'purchase_number', 'vendor', 'vendor_name', 'purchase_date',
            'bill_number', 'subtotal', 'discount', 'freight', 'grand_total',
            'paid_amount', 'remaining_amount', 'payment_method', 'account',
            'account_name', 'status', 'notes', 'items', 'auto_confirm', 'created_at',
        ]
        read_only_fields = ['id', 'purchase_number', 'subtotal', 'grand_total', 'remaining_amount', 'status', 'created_at']


class PurchaseReturnItemSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source='material.name', read_only=True)

    class Meta:
        model = PurchaseReturnItem
        fields = ['id', 'material', 'material_name', 'quantity', 'rate', 'amount']
        read_only_fields = ['id', 'amount']


class PurchaseReturnSerializer(serializers.ModelSerializer):
    vendor_name = serializers.CharField(source='vendor.name', read_only=True)
    purchase_number = serializers.CharField(source='purchase.purchase_number', read_only=True)
    items = PurchaseReturnItemSerializer(many=True)

    class Meta:
        model = PurchaseReturn
        fields = [
            'id', 'return_number', 'purchase', 'purchase_number', 'vendor', 'vendor_name',
            'return_date', 'total_amount', 'settlement_type', 'account', 'reason', 'items', 'created_at',
        ]
        read_only_fields = ['id', 'return_number', 'vendor', 'total_amount', 'created_at']
