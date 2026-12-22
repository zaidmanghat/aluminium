from rest_framework import status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from common.permissions import IsAdminRole
from common.utilities import log_audit
from .models import CompanySetting, ExpenseCategory, IncomeCategory
from .serializers import CompanySettingSerializer, ExpenseCategorySerializer, IncomeCategorySerializer


class CompanySettingView(APIView):
    def get_permissions(self):
        if self.request.method == 'GET':
            return [IsAuthenticated()]
        return [IsAdminRole()]

    def get(self, request):
        obj = CompanySetting.get_solo()
        return Response(CompanySettingSerializer(obj, context={'request': request}).data)

    def put(self, request):
        return self._update(request, partial=False)

    def patch(self, request):
        return self._update(request, partial=True)

    def _update(self, request, partial=True):
        obj = CompanySetting.get_solo()
        before = CompanySettingSerializer(obj).data
        serializer = CompanySettingSerializer(obj, data=request.data, partial=partial, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_audit(request.user, 'UPDATE', 'CompanySetting', obj.id, before_data=before, after_data=serializer.data)
        return Response(serializer.data)


class IncomeCategoryViewSet(viewsets.ModelViewSet):
    queryset = IncomeCategory.objects.all()
    serializer_class = IncomeCategorySerializer
    search_fields = ['name', 'description']

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [IsAuthenticated()]
        return [IsAdminRole()]

    def perform_create(self, serializer):
        obj = serializer.save(created_by=self.request.user)
        log_audit(self.request.user, 'CREATE', 'IncomeCategory', obj.id, after_data={'name': obj.name})

    def destroy(self, request, *args, **kwargs):
        obj = self.get_object()
        if obj.is_system:
            return Response({'detail': 'System categories cannot be deleted.'}, status=status.HTTP_400_BAD_REQUEST)
        obj.soft_delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ExpenseCategoryViewSet(viewsets.ModelViewSet):
    queryset = ExpenseCategory.objects.all()
    serializer_class = ExpenseCategorySerializer
    search_fields = ['name', 'description']
    filterset_fields = ['scope']

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [IsAuthenticated()]
        return [IsAdminRole()]

    def perform_create(self, serializer):
        obj = serializer.save(created_by=self.request.user)
        log_audit(self.request.user, 'CREATE', 'ExpenseCategory', obj.id, after_data={'name': obj.name, 'scope': obj.scope})

    def destroy(self, request, *args, **kwargs):
        obj = self.get_object()
        if obj.is_system:
            return Response({'detail': 'System categories cannot be deleted.'}, status=status.HTTP_400_BAD_REQUEST)
        obj.soft_delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
