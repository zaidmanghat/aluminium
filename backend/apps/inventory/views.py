from decimal import Decimal
from django.db.models import F
from rest_framework import status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from common.permissions import has_role_permission
from common.utilities import log_audit, quantize_money
from .models import Material, MaterialCategory, StockAdjustment, StockMovement
from .serializers import (
    MaterialCategorySerializer,
    MaterialSerializer,
    StockAdjustmentSerializer,
    StockMovementSerializer,
)
from .services import create_stock_adjustment


class MaterialCategoryViewSet(viewsets.ModelViewSet):
    queryset = MaterialCategory.objects.all()
    serializer_class = MaterialCategorySerializer
    permission_classes = [has_role_permission('inventory')]
    search_fields = ['name', 'description']
    filterset_fields = ['category_type']

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def destroy(self, request, *args, **kwargs):
        obj = self.get_object()
        obj.soft_delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MaterialViewSet(viewsets.ModelViewSet):
    queryset = Material.objects.select_related('category').all()
    serializer_class = MaterialSerializer
    permission_classes = [has_role_permission('inventory')]
    search_fields = ['name', 'sku', 'specification', 'colour_finish', 'size']
    filterset_fields = ['category', 'category__category_type', 'status', 'unit']
    ordering_fields = ['name', 'current_stock', 'average_cost', 'created_at']

    def perform_create(self, serializer):
        obj = serializer.save(
            created_by=self.request.user,
            average_cost=serializer.validated_data.get('default_purchase_price', Decimal('0.00')),
        )
        log_audit(self.request.user, 'CREATE', 'Material', obj.id, after_data={'name': obj.name, 'sku': obj.sku})

    def destroy(self, request, *args, **kwargs):
        obj = self.get_object()
        obj.soft_delete()
        log_audit(request.user, 'SOFT_DELETE', 'Material', obj.id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class StockMovementViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = StockMovement.objects.select_related('material', 'created_by').all()
    serializer_class = StockMovementSerializer
    permission_classes = [has_role_permission('inventory')]
    filterset_fields = ['material', 'movement_type']
    search_fields = ['material__name', 'material__sku', 'reference_number', 'notes']


class StockAdjustmentViewSet(viewsets.ModelViewSet):
    queryset = StockAdjustment.objects.select_related('material').all()
    serializer_class = StockAdjustmentSerializer
    permission_classes = [has_role_permission('inventory')]
    http_method_names = ['get', 'post', 'head', 'options']
    filterset_fields = ['material', 'adjustment_type']

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        adj = create_stock_adjustment(validated_data=serializer.validated_data, user=request.user)
        return Response(self.get_serializer(adj).data, status=status.HTTP_201_CREATED)


class LowStockReportView(APIView):
    permission_classes = [has_role_permission('inventory')]

    def get(self, request):
        qs = Material.objects.select_related('category').filter(
            status='ACTIVE',
            current_stock__lte=F('minimum_stock'),
        )
        return Response(MaterialSerializer(qs, many=True).data)


class StockValuationView(APIView):
    permission_classes = [has_role_permission('inventory')]

    def get(self, request):
        materials = Material.objects.select_related('category').filter(status='ACTIVE')
        total_value = Decimal('0.00')
        by_category = {}
        items = []
        for m in materials:
            val = m.stock_value
            total_value += val
            cat_name = m.category.name
            by_category[cat_name] = quantize_money(by_category.get(cat_name, Decimal('0.00')) + val)
            items.append(MaterialSerializer(m).data)
        return Response({
            'total_stock_value': quantize_money(total_value),
            'total_items': len(items),
            'low_stock_count': sum(1 for m in materials if m.current_stock <= m.minimum_stock),
            'by_category': [{'category': k, 'value': v} for k, v in by_category.items()],
            'materials': items,
        })
