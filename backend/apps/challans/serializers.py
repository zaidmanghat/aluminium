from rest_framework import serializers
from .models import ChallanItem, ChallanReturn, DeliveryChallan


class ChallanItemSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source='material.name', read_only=True, default='')
    material_sku = serializers.CharField(source='material.sku', read_only=True, default='')
    net_quantity = serializers.DecimalField(max_digits=14, decimal_places=3, read_only=True)

    class Meta:
        model = ChallanItem
        fields = [
            'id', 'material', 'material_name', 'material_sku', 'description',
            'quantity', 'returned_quantity', 'net_quantity', 'unit', 'unit_price',
        ]
        read_only_fields = ['id', 'returned_quantity', 'net_quantity']


class DeliveryChallanSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source='client.name', read_only=True)
    client_phone = serializers.CharField(source='client.phone', read_only=True)
    project_job = serializers.CharField(source='project.job_number', read_only=True, default='')
    items = ChallanItemSerializer(many=True)
    auto_dispatch = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = DeliveryChallan
        fields = [
            'id', 'challan_number', 'challan_date', 'client', 'client_name', 'client_phone',
            'project', 'project_job', 'delivery_address', 'vehicle_number', 'driver_name',
            'driver_phone', 'receiver_name', 'show_prices', 'status', 'notes',
            'items', 'auto_dispatch', 'created_at',
        ]
        read_only_fields = ['id', 'challan_number', 'status', 'created_at']


class ChallanReturnSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChallanReturn
        fields = ['id', 'challan', 'challan_item', 'return_date', 'quantity', 'reason', 'created_at']
        read_only_fields = ['id', 'challan', 'created_at']
