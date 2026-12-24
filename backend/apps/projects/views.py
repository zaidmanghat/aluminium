from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from common.permissions import has_role_permission
from .models import Project, Quotation
from .serializers import (
    ProjectMaterialConsumptionSerializer,
    ProjectSerializer,
    QuotationSerializer,
)
from .services import (
    consume_project_material,
    convert_quotation_to_project,
    create_project,
    create_quotation,
    get_project_profitability,
    update_quotation,
)


class QuotationViewSet(viewsets.ModelViewSet):
    queryset = Quotation.objects.select_related('client').prefetch_related('items').all()
    serializer_class = QuotationSerializer
    permission_classes = [has_role_permission('quotations')]
    filterset_fields = ['client', 'status']
    search_fields = ['quotation_number', 'client__name', 'site_address']

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        items_data = serializer.validated_data.pop('items')
        quotation = create_quotation(validated_data=serializer.validated_data, items_data=items_data, user=request.user)
        return Response(self.get_serializer(quotation).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        items_data = serializer.validated_data.pop('items', None)
        quotation = update_quotation(
            quotation=instance,
            validated_data=serializer.validated_data,
            items_data=items_data,
            user=request.user,
        )
        return Response(self.get_serializer(quotation).data)

    @action(detail=True, methods=['post'], url_path='convert-to-project')
    def convert_to_project(self, request, pk=None):
        quotation = self.get_object()
        project = convert_quotation_to_project(quotation=quotation, user=request.user)
        return Response(ProjectSerializer(project).data, status=status.HTTP_201_CREATED)


class ProjectViewSet(viewsets.ModelViewSet):
    queryset = Project.objects.select_related('client', 'quotation').prefetch_related('items').all()
    serializer_class = ProjectSerializer
    permission_classes = [has_role_permission('projects')]
    filterset_fields = ['client', 'status', 'project_type']
    search_fields = ['job_number', 'title', 'client__name', 'site_address']

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        items_data = serializer.validated_data.pop('items', [])
        project = create_project(validated_data=serializer.validated_data, items_data=items_data, user=request.user)
        return Response(self.get_serializer(project).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get', 'post'])
    def consumptions(self, request, pk=None):
        project = self.get_object()
        if request.method == 'GET':
            qs = project.material_consumptions.select_related('material').all()
            return Response(ProjectMaterialConsumptionSerializer(qs, many=True).data)
        serializer = ProjectMaterialConsumptionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        c = consume_project_material(
            project=project,
            material=serializer.validated_data['material'],
            quantity=serializer.validated_data['quantity'],
            consumption_date=serializer.validated_data['consumption_date'],
            is_wastage=serializer.validated_data.get('is_wastage', False),
            notes=serializer.validated_data.get('notes', ''),
            user=request.user,
        )
        return Response(ProjectMaterialConsumptionSerializer(c).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'])
    def profitability(self, request, pk=None):
        project = self.get_object()
        return Response(get_project_profitability(project))
