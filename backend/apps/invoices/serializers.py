from rest_framework import serializers
from common.utilities import amount_to_words_pkr
from .models import Invoice, InvoiceItem


class InvoiceItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = InvoiceItem
        fields = ['id', 'description', 'quantity', 'unit', 'rate', 'amount']
        read_only_fields = ['id', 'amount']


class InvoiceSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source='client.name', read_only=True)
    client_phone = serializers.CharField(source='client.phone', read_only=True)
    client_whatsapp = serializers.CharField(source='client.whatsapp_number', read_only=True)
    client_address = serializers.CharField(source='client.address', read_only=True)
    project_job = serializers.CharField(source='project.job_number', read_only=True, default='')
    items = InvoiceItemSerializer(many=True, required=False)
    challan_ids = serializers.ListField(child=serializers.IntegerField(), write_only=True, required=False)
    linked_challan_numbers = serializers.SerializerMethodField()
    amount_in_words = serializers.SerializerMethodField()
    auto_finalize = serializers.BooleanField(write_only=True, required=False, default=True)

    class Meta:
        model = Invoice
        fields = [
            'id', 'invoice_number', 'invoice_date', 'due_date', 'client', 'client_name',
            'client_phone', 'client_whatsapp', 'client_address', 'project', 'project_job',
            'subtotal', 'discount', 'tax_rate', 'tax_amount', 'transport_charges',
            'installation_charges', 'grand_total', 'paid_amount', 'remaining_amount',
            'status', 'notes', 'terms', 'items', 'challan_ids', 'linked_challan_numbers',
            'amount_in_words', 'auto_finalize', 'created_at',
        ]
        read_only_fields = [
            'id', 'invoice_number', 'subtotal', 'tax_amount', 'grand_total',
            'paid_amount', 'remaining_amount', 'status', 'created_at',
        ]

    def get_linked_challan_numbers(self, obj):
        return [lc.challan.challan_number for lc in obj.linked_challans.select_related('challan').all()]

    def get_amount_in_words(self, obj):
        return amount_to_words_pkr(obj.grand_total)
