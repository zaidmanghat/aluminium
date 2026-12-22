from rest_framework import serializers
from .models import Expense, Income


class IncomeSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    account_name = serializers.CharField(source='account.name', read_only=True)
    client_name = serializers.CharField(source='client.name', read_only=True, default='')

    class Meta:
        model = Income
        fields = [
            'id', 'income_date', 'category', 'category_name', 'amount', 'payment_method',
            'account', 'account_name', 'client', 'client_name', 'reference', 'notes',
            'attachment', 'source_type', 'source_id', 'created_at',
        ]
        read_only_fields = ['id', 'source_type', 'source_id', 'created_at']


class ExpenseSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    account_name = serializers.CharField(source='account.name', read_only=True)
    client_name = serializers.CharField(source='client.name', read_only=True, default='')
    project_job = serializers.CharField(source='project.job_number', read_only=True, default='')

    class Meta:
        model = Expense
        fields = [
            'id', 'expense_date', 'expense_scope', 'category', 'category_name', 'amount', 'paid_to',
            'payment_method', 'account', 'account_name', 'client', 'client_name', 'project', 'project_job',
            'reference', 'notes', 'receipt', 'is_recurring', 'recurrence_day',
            'affects_pnl', 'source_type', 'source_id', 'created_at',
        ]
        read_only_fields = ['id', 'affects_pnl', 'source_type', 'source_id', 'created_at']
