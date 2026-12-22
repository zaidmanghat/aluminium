from decimal import Decimal
from django.db import models
from common.models import BaseModel
from common.utilities import validate_file_upload
from apps.cash_accounts.models import Account
from apps.projects.models import Project


class Worker(BaseModel):
    WORKER_ROLES = [
        ('FABRICATOR', 'Fabricator'),
        ('FITTER', 'Fitter'),
        ('GLASS_WORKER', 'Glass Worker'),
        ('HELPER', 'Helper'),
        ('DRIVER', 'Driver'),
        ('DESIGNER', 'Designer'),
        ('OFFICE_STAFF', 'Office Staff'),
    ]
    SALARY_TYPES = [
        ('MONTHLY', 'Monthly'),
        ('DAILY', 'Daily Wage'),
        ('PER_PIECE', 'Per Piece'),
        ('PER_PROJECT', 'Per Project'),
    ]
    STATUS_CHOICES = [
        ('ACTIVE', 'Active'),
        ('INACTIVE', 'Inactive'),
    ]

    name = models.CharField(max_length=150, db_index=True)
    phone = models.CharField(max_length=30)
    cnic = models.CharField(max_length=30, blank=True, default='')
    role = models.CharField(max_length=25, choices=WORKER_ROLES, default='FABRICATOR', db_index=True)
    joining_date = models.DateField()
    salary_type = models.CharField(max_length=20, choices=SALARY_TYPES, default='MONTHLY')
    salary_rate = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    overtime_hourly_rate = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='ACTIVE', db_index=True)
    document = models.FileField(upload_to='workers/', null=True, blank=True, validators=[validate_file_upload])
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.get_role_display()})"


class Attendance(models.Model):
    STATUS_CHOICES = [
        ('PRESENT', 'Present'),
        ('ABSENT', 'Absent'),
        ('HALF_DAY', 'Half Day'),
        ('LEAVE', 'Leave'),
    ]

    worker = models.ForeignKey(Worker, on_delete=models.CASCADE, related_name='attendances')
    attendance_date = models.DateField(db_index=True)
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='PRESENT')
    overtime_hours = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('0.00'))
    project = models.ForeignKey(Project, on_delete=models.SET_NULL, null=True, blank=True, related_name='worker_attendances')
    notes = models.CharField(max_length=255, blank=True, default='')
    created_by = models.ForeignKey('accounts_auth.User', on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        unique_together = ('worker', 'attendance_date')
        ordering = ['-attendance_date', 'worker__name']


class WorkerAdvance(BaseModel):
    worker = models.ForeignKey(Worker, on_delete=models.PROTECT, related_name='advances')
    advance_date = models.DateField(db_index=True)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    recovered_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    installment_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name='worker_advances')
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-advance_date', '-id']

    @property
    def outstanding_amount(self):
        return max(Decimal('0.00'), self.amount - self.recovered_amount)


class SalarySheet(BaseModel):
    STATUS_CHOICES = [
        ('DRAFT', 'Draft'),
        ('APPROVED', 'Approved'),
        ('PAID', 'Paid'),
    ]

    worker = models.ForeignKey(Worker, on_delete=models.PROTECT, related_name='salary_sheets')
    month = models.PositiveSmallIntegerField()  # 1-12
    year = models.PositiveIntegerField()

    total_working_days = models.PositiveSmallIntegerField(default=30)
    present_days = models.DecimalField(max_digits=5, decimal_places=1, default=Decimal('0.0'))
    absent_days = models.DecimalField(max_digits=5, decimal_places=1, default=Decimal('0.0'))
    leave_days = models.DecimalField(max_digits=5, decimal_places=1, default=Decimal('0.0'))
    overtime_hours = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal('0.00'))

    basic_salary = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    earned_salary = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    overtime_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    bonus = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    gross_salary = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    absent_deduction = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    other_deduction = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    total_advance = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    advance_recovery = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    net_payable = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))

    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='DRAFT', db_index=True)
    paid_date = models.DateField(null=True, blank=True)
    account = models.ForeignKey(Account, on_delete=models.PROTECT, null=True, blank=True, related_name='salary_payments')
    notes = models.TextField(blank=True, default='')

    class Meta:
        unique_together = ('worker', 'month', 'year')
        ordering = ['-year', '-month', 'worker__name']
