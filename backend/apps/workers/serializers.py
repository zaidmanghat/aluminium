from rest_framework import serializers
from .models import Attendance, SalarySheet, Worker, WorkerAdvance
from .services import get_worker_outstanding_advance


class WorkerSerializer(serializers.ModelSerializer):
    role_display = serializers.CharField(source='get_role_display', read_only=True)
    salary_type_display = serializers.CharField(source='get_salary_type_display', read_only=True)
    outstanding_advance = serializers.SerializerMethodField()

    class Meta:
        model = Worker
        fields = [
            'id', 'name', 'phone', 'cnic', 'role', 'role_display', 'joining_date',
            'salary_type', 'salary_type_display', 'salary_rate', 'overtime_hourly_rate',
            'status', 'document', 'notes', 'outstanding_advance', 'created_at',
        ]
        read_only_fields = ['id', 'outstanding_advance', 'created_at']

    def get_outstanding_advance(self, obj):
        return get_worker_outstanding_advance(obj)


class AttendanceSerializer(serializers.ModelSerializer):
    worker_name = serializers.CharField(source='worker.name', read_only=True)
    project_job = serializers.CharField(source='project.job_number', read_only=True, default='')

    class Meta:
        model = Attendance
        fields = ['id', 'worker', 'worker_name', 'attendance_date', 'status', 'overtime_hours', 'project', 'project_job', 'notes']
        read_only_fields = ['id']


class WorkerAdvanceSerializer(serializers.ModelSerializer):
    worker_name = serializers.CharField(source='worker.name', read_only=True)
    account_name = serializers.CharField(source='account.name', read_only=True)
    outstanding_amount = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)

    class Meta:
        model = WorkerAdvance
        fields = [
            'id', 'worker', 'worker_name', 'advance_date', 'amount', 'recovered_amount',
            'outstanding_amount', 'installment_amount', 'account', 'account_name', 'notes', 'created_at',
        ]
        read_only_fields = ['id', 'recovered_amount', 'outstanding_amount', 'created_at']


class SalarySheetSerializer(serializers.ModelSerializer):
    worker_name = serializers.CharField(source='worker.name', read_only=True)
    worker_role = serializers.CharField(source='worker.get_role_display', read_only=True)
    account_name = serializers.CharField(source='account.name', read_only=True, default='')

    class Meta:
        model = SalarySheet
        fields = [
            'id', 'worker', 'worker_name', 'worker_role', 'month', 'year',
            'present_days', 'absent_days', 'overtime_hours',
            'basic_salary', 'earned_salary', 'overtime_amount', 'bonus',
            'absent_deduction', 'other_deduction', 'advance_recovery', 'net_payable',
            'status', 'paid_date', 'account', 'account_name', 'notes', 'created_at',
        ]
        read_only_fields = ['id', 'status', 'paid_date', 'account', 'created_at']
