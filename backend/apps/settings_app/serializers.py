from rest_framework import serializers
from .models import CompanySetting, ExpenseCategory, IncomeCategory


class CompanySettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanySetting
        fields = '__all__'


class IncomeCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = IncomeCategory
        fields = ['id', 'name', 'description', 'is_system', 'created_at']
        read_only_fields = ['id', 'is_system', 'created_at']


class ExpenseCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ExpenseCategory
        fields = ['id', 'name', 'scope', 'description', 'is_system', 'created_at']
        read_only_fields = ['id', 'is_system', 'created_at']
