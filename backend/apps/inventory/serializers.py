from rest_framework import serializers
from .models import Material, MaterialCategory, StockAdjustment, StockMovement


class MaterialCategorySerializer(serializers.ModelSerializer):
    category_type_display = serializers.CharField(source='get_category_type_display', read_only=True)
    material_count = serializers.IntegerField(source='materials.count', read_only=True)

    class Meta:
        model = MaterialCategory
        fields = ['id', 'name', 'category_type', 'category_type_display', 'description', 'material_count', 'created_at']
        read_only_fields = ['id', 'created_at']


class MaterialSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    category_type = serializers.CharField(source='category.category_type', read_only=True)
    stock_value = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    stock_status = serializers.CharField(read_only=True)

    class Meta:
        model = Material
        fields = [
            'id', 'name', 'category', 'category_name', 'category_type', 'sku', 'unit',
            'specification', 'size', 'colour_finish', 'thickness', 'glass_type',
            'default_purchase_price', 'selling_price', 'minimum_stock',
            'current_stock', 'average_cost', 'stock_value', 'stock_status',
            'description', 'status', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'current_stock', 'average_cost', 'stock_value', 'stock_status', 'created_at', 'updated_at']


class StockMovementSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source='material.name', read_only=True)
    material_sku = serializers.CharField(source='material.sku', read_only=True)
    material_unit = serializers.CharField(source='material.unit', read_only=True)
    movement_type_display = serializers.CharField(source='get_movement_type_display', read_only=True)
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True, default='System')

    class Meta:
        model = StockMovement
        fields = [
            'id', 'material', 'material_name', 'material_sku', 'material_unit',
            'movement_date', 'movement_type', 'movement_type_display',
            'quantity_change', 'unit_cost', 'balance_after',
            'reference_type', 'reference_id', 'reference_number', 'notes',
            'created_by_name', 'created_at',
        ]


class StockAdjustmentSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source='material.name', read_only=True)
    material_sku = serializers.CharField(source='material.sku', read_only=True)
    adjustment_type_display = serializers.CharField(source='get_adjustment_type_display', read_only=True)

    class Meta:
        model = StockAdjustment
        fields = [
            'id', 'material', 'material_name', 'material_sku', 'adjustment_date',
            'adjustment_type', 'adjustment_type_display', 'quantity_change',
            'unit_cost', 'reason', 'created_at',
        ]
        read_only_fields = ['id', 'created_at']
