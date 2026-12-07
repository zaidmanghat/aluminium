from rest_framework import serializers
from .models import LedgerEntry


class LedgerEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = LedgerEntry
        fields = [
            'id', 'party_type', 'party_id', 'entry_date', 'reference_type',
            'reference_id', 'reference_number', 'description',
            'debit', 'credit', 'running_balance', 'is_reversal', 'created_at',
        ]
