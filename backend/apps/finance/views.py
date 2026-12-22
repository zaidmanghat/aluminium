from rest_framework import status, viewsets
from rest_framework.response import Response

from common.permissions import has_role_permission
from .models import Expense, Income
from .serializers import ExpenseSerializer, IncomeSerializer
from .services import create_manual_expense, create_manual_income


class IncomeViewSet(viewsets.ModelViewSet):
    queryset = Income.objects.select_related('category', 'account', 'client').all()
    serializer_class = IncomeSerializer
    permission_classes = [has_role_permission('income')]
    filterset_fields = ['category', 'account', 'client', 'payment_method', 'source_type']
    search_fields = ['reference', 'notes', 'client__name', 'category__name']
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        qs = super().get_queryset()
        start = self.request.query_params.get('start_date')
        end = self.request.query_params.get('end_date')
        if start:
            qs = qs.filter(income_date__gte=start)
        if end:
            qs = qs.filter(income_date__lte=end)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        inc = create_manual_income(validated_data=serializer.validated_data, user=request.user)
        return Response(self.get_serializer(inc).data, status=status.HTTP_201_CREATED)


class ExpenseViewSet(viewsets.ModelViewSet):
    queryset = Expense.objects.select_related('category', 'account', 'client', 'project').all()
    serializer_class = ExpenseSerializer
    permission_classes = [has_role_permission('expenses')]
    filterset_fields = ['category', 'account', 'client', 'project', 'payment_method', 'is_recurring', 'source_type', 'expense_scope']
    search_fields = ['paid_to', 'reference', 'notes', 'category__name', 'client__name']
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        qs = super().get_queryset()
        start = self.request.query_params.get('start_date')
        end = self.request.query_params.get('end_date')
        if start:
            qs = qs.filter(expense_date__gte=start)
        if end:
            qs = qs.filter(expense_date__lte=end)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        exp = create_manual_expense(validated_data=serializer.validated_data, user=request.user)
        return Response(self.get_serializer(exp).data, status=status.HTTP_201_CREATED)
