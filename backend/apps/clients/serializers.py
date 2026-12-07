from datetime import date
from decimal import Decimal
from django.db import transaction
from rest_framework import serializers
from apps.ledgers.services import get_party_balance, post_ledger_entry
from common.utilities import log_audit, quantize_money
from .models import Client


class ClientSerializer(serializers.ModelSerializer):
    current_balance = serializers.SerializerMethodField()

    class Meta:
        model = Client
        fields = [
            'id', 'name', 'company_name', 'phone', 'whatsapp_number',
            'address', 'city', 'cnic_ntn', 'opening_balance', 'current_balance',
            'notes', 'status', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'current_balance', 'created_at', 'updated_at']

    def get_current_balance(self, obj):
        return get_party_balance('CLIENT', obj.id)

    @transaction.atomic
    def create(self, validated_data):
        user = self.context['request'].user
        opening = quantize_money(validated_data.get('opening_balance', Decimal('0.00')))
        client = Client.objects.create(**validated_data, created_by=user)
        if opening != Decimal('0.00'):
            post_ledger_entry(
                party_type='CLIENT',
                party_id=client.id,
                entry_date=date.today(),
                reference_type='OPENING_BALANCE',
                reference_id=str(client.id),
                reference_number=f"OB-C{client.id}",
                description='Opening Balance',
                debit=opening if opening > 0 else Decimal('0.00'),
                credit=abs(opening) if opening < 0 else Decimal('0.00'),
                user=user,
            )
        log_audit(user, 'CREATE', 'Client', client.id, after_data={'name': client.name, 'opening_balance': str(opening)})
        return client

    def update(self, instance, validated_data):
        validated_data.pop('opening_balance', None)
        return super().update(instance, validated_data)
