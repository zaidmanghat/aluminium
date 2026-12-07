from datetime import date
from decimal import Decimal
from django.db import transaction
from rest_framework import serializers
from apps.ledgers.services import get_party_balance, post_ledger_entry
from common.utilities import log_audit, quantize_money
from .models import Vendor


class VendorSerializer(serializers.ModelSerializer):
    vendor_type_display = serializers.CharField(source='get_vendor_type_display', read_only=True)
    current_balance = serializers.SerializerMethodField()

    class Meta:
        model = Vendor
        fields = [
            'id', 'name', 'phone', 'address', 'vendor_type', 'vendor_type_display',
            'opening_balance', 'current_balance', 'notes', 'status',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'current_balance', 'created_at', 'updated_at']

    def get_current_balance(self, obj):
        return get_party_balance('VENDOR', obj.id)

    @transaction.atomic
    def create(self, validated_data):
        user = self.context['request'].user
        opening = quantize_money(validated_data.get('opening_balance', Decimal('0.00')))
        vendor = Vendor.objects.create(**validated_data, created_by=user)
        if opening != Decimal('0.00'):
            post_ledger_entry(
                party_type='VENDOR',
                party_id=vendor.id,
                entry_date=date.today(),
                reference_type='OPENING_BALANCE',
                reference_id=str(vendor.id),
                reference_number=f"OB-V{vendor.id}",
                description='Opening Payable Balance',
                credit=opening if opening > 0 else Decimal('0.00'),
                debit=abs(opening) if opening < 0 else Decimal('0.00'),
                user=user,
            )
        log_audit(user, 'CREATE', 'Vendor', vendor.id, after_data={'name': vendor.name, 'opening_balance': str(opening)})
        return vendor

    def update(self, instance, validated_data):
        validated_data.pop('opening_balance', None)
        return super().update(instance, validated_data)
