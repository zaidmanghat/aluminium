from datetime import date
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from common.permissions import has_role_permission
from .models import ChallanItem, DeliveryChallan
from .serializers import ChallanReturnSerializer, DeliveryChallanSerializer
from .services import (
    create_challan,
    dispatch_challan,
    mark_challan_delivered,
    return_challan_item,
)


class DeliveryChallanViewSet(viewsets.ModelViewSet):
    queryset = DeliveryChallan.objects.select_related('client', 'project').prefetch_related('items__material').all()
    serializer_class = DeliveryChallanSerializer
    permission_classes = [has_role_permission('challans')]
    filterset_fields = ['client', 'project', 'status']
    search_fields = ['challan_number', 'client__name', 'vehicle_number', 'driver_name']

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        items_data = serializer.validated_data.pop('items')
        auto_dispatch = serializer.validated_data.pop('auto_dispatch', False)
        challan = create_challan(
            validated_data=serializer.validated_data,
            items_data=items_data,
            user=request.user,
            auto_dispatch=auto_dispatch,
        )
        return Response(self.get_serializer(challan).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.status != 'DRAFT':
            return Response(
                {'detail': 'Dispatched or delivered challans cannot be edited directly. Use returns instead.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().update(request, *args, **kwargs)

    @action(detail=True, methods=['post'])
    def dispatch_goods(self, request, pk=None):
        challan = dispatch_challan(challan=self.get_object(), user=request.user)
        return Response(self.get_serializer(challan).data)

    @action(detail=True, methods=['post'])
    def deliver(self, request, pk=None):
        challan = mark_challan_delivered(
            challan=self.get_object(),
            receiver_name=request.data.get('receiver_name', ''),
            user=request.user,
        )
        return Response(self.get_serializer(challan).data)

    @action(detail=True, methods=['post'], url_path='return-item')
    def return_item(self, request, pk=None):
        challan = self.get_object()
        item = ChallanItem.objects.get(pk=request.data['challan_item'], challan=challan)
        ret = return_challan_item(
            challan=challan,
            challan_item=item,
            quantity=request.data['quantity'],
            return_date=date.fromisoformat(request.data.get('return_date', date.today().isoformat())),
            reason=request.data.get('reason', 'Customer return'),
            user=request.user,
        )
        return Response(ChallanReturnSerializer(ret).data, status=status.HTTP_201_CREATED)
