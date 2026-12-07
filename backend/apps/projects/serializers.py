from rest_framework import serializers
from .models import Project, ProjectItem, ProjectMaterialConsumption, Quotation, QuotationItem


class QuotationItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuotationItem
        fields = ['id', 'item_type', 'width', 'height', 'quantity', 'colour', 'glass_type', 'unit_rate', 'total_amount']
        read_only_fields = ['id', 'total_amount']


class QuotationSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source='client.name', read_only=True)
    client_phone = serializers.CharField(source='client.phone', read_only=True)
    items = QuotationItemSerializer(many=True)

    class Meta:
        model = Quotation
        fields = [
            'id', 'quotation_number', 'client', 'client_name', 'client_phone',
            'quotation_date', 'valid_until', 'project_type', 'site_address',
            'subtotal', 'discount', 'total_amount', 'terms', 'notes', 'status',
            'items', 'created_at',
        ]
        read_only_fields = ['id', 'quotation_number', 'subtotal', 'total_amount', 'created_at']


class ProjectItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProjectItem
        fields = ['id', 'item_type', 'width', 'height', 'quantity', 'colour', 'glass_type', 'rate', 'total_amount']
        read_only_fields = ['id', 'total_amount']


class ProjectMaterialConsumptionSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source='material.name', read_only=True)
    material_sku = serializers.CharField(source='material.sku', read_only=True)
    material_unit = serializers.CharField(source='material.unit', read_only=True)

    class Meta:
        model = ProjectMaterialConsumption
        fields = [
            'id', 'project', 'material', 'material_name', 'material_sku', 'material_unit',
            'consumption_date', 'quantity', 'unit_cost', 'total_cost', 'is_wastage', 'notes', 'created_at',
        ]
        read_only_fields = ['id', 'project', 'unit_cost', 'total_cost', 'created_at']


class ProjectSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source='client.name', read_only=True)
    project_type_display = serializers.CharField(source='get_project_type_display', read_only=True)
    items = ProjectItemSerializer(many=True, required=False)

    class Meta:
        model = Project
        fields = [
            'id', 'job_number', 'client', 'client_name', 'quotation', 'title',
            'project_type', 'project_type_display', 'site_address', 'start_date',
            'expected_completion', 'status', 'estimated_revenue', 'labour_cost',
            'transport_cost', 'installation_cost', 'other_cost', 'wastage_cost',
            'notes', 'items', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'job_number', 'quotation', 'wastage_cost', 'created_at', 'updated_at']
