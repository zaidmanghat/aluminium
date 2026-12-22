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
    worker_status = serializers.CharField(source='worker.status', read_only=True)
    account_name = serializers.CharField(source='account.name', read_only=True)
    outstanding_amount = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)

    class Meta:
        model = WorkerAdvance
        fields = [
            'id', 'worker', 'worker_name', 'worker_status', 'advance_date', 'amount', 'recovered_amount',
            'outstanding_amount', 'installment_amount', 'account', 'account_name', 'notes', 'created_at',
        ]
        read_only_fields = ['id', 'recovered_amount', 'outstanding_amount', 'created_at']


class SalarySheetSerializer(serializers.ModelSerializer):
    worker_name = serializers.CharField(source='worker.name', read_only=True)
    worker_status = serializers.CharField(source='worker.status', read_only=True)
    worker_role = serializers.CharField(source='worker.get_role_display', read_only=True)
    worker_salary_type = serializers.CharField(source='worker.get_salary_type_display', read_only=True)
    account_name = serializers.CharField(source='account.name', read_only=True, default='')
    gross_salary = serializers.SerializerMethodField()
    total_advance = serializers.SerializerMethodField()
    remaining_advance = serializers.SerializerMethodField()

    class Meta:
        model = SalarySheet
        fields = [
            'id', 'worker', 'worker_name', 'worker_status', 'worker_role', 'worker_salary_type',
            'month', 'year', 'total_working_days', 'present_days', 'absent_days', 'leave_days', 'overtime_hours',
            'basic_salary', 'earned_salary', 'overtime_amount', 'bonus', 'gross_salary',
            'absent_deduction', 'other_deduction', 'total_advance', 'advance_recovery', 'remaining_advance',
            'net_payable', 'status', 'paid_date', 'account', 'account_name', 'notes', 'created_at',
        ]
        read_only_fields = ['id', 'status', 'paid_date', 'account', 'created_at']

    def get_gross_salary(self, obj):
        if obj.gross_salary and obj.gross_salary > 0:
            return obj.gross_salary
        return obj.earned_salary + obj.overtime_amount + obj.bonus

    def get_total_advance(self, obj):
        if obj.total_advance and obj.total_advance > 0:
            return obj.total_advance
        if obj.status == 'PAID':
            return get_worker_outstanding_advance(obj.worker) + obj.advance_recovery
        return get_worker_outstanding_advance(obj.worker)

    def get_remaining_advance(self, obj):
        total_adv = self.get_total_advance(obj)
        if obj.status == 'PAID':
            return get_worker_outstanding_advance(obj.worker)
        return max(obj.total_advance.__class__('0.00'), total_adv - obj.advance_recovery)
