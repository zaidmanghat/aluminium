from decimal import Decimal
from django.db import models
from common.models import BaseModel
from common.utilities import validate_file_upload
from apps.cash_accounts.models import Account
from apps.clients.models import Client
from apps.projects.models import Project
from apps.settings_app.models import ExpenseCategory, IncomeCategory


class Income(BaseModel):
    PAYMENT_METHODS = [
        ('CASH', 'Cash'),
        ('BANK', 'Bank'),
        ('CHEQUE', 'Cheque'),
        ('ONLINE', 'Online'),
    ]

    income_date = models.DateField(db_index=True)
    category = models.ForeignKey(IncomeCategory, on_delete=models.PROTECT, related_name='incomes')
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    payment_method = models.CharField(max_length=20, choices=PAYMENT_METHODS, default='CASH')
    account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name='incomes')
    client = models.ForeignKey(Client, on_delete=models.SET_NULL, null=True, blank=True, related_name='incomes')
    reference = models.CharField(max_length=100, blank=True, default='')
    notes = models.TextField(blank=True, default='')
    attachment = models.FileField(upload_to='income/', null=True, blank=True, validators=[validate_file_upload])
    source_type = models.CharField(max_length=40, default='MANUAL', db_index=True)  # MANUAL or CUSTOMER_PAYMENT
    source_id = models.CharField(max_length=100, blank=True, default='', db_index=True)

    class Meta:
        ordering = ['-income_date', '-id']


class Expense(BaseModel):
    EXPENSE_SCOPES = [
        ('COMPANY', 'Company Expense'),
        ('CUSTOMER', 'Customer Expense'),
    ]
    PAYMENT_METHODS = [
        ('CASH', 'Cash'),
        ('BANK', 'Bank'),
        ('CHEQUE', 'Cheque'),
        ('ONLINE', 'Online'),
    ]

    expense_date = models.DateField(db_index=True)
    expense_scope = models.CharField(max_length=20, choices=EXPENSE_SCOPES, default='COMPANY', db_index=True)
    category = models.ForeignKey(ExpenseCategory, on_delete=models.PROTECT, related_name='expenses')
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    paid_to = models.CharField(max_length=150, blank=True, default='')
    payment_method = models.CharField(max_length=20, choices=PAYMENT_METHODS, default='CASH')
    account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name='expenses')
    client = models.ForeignKey(Client, on_delete=models.PROTECT, null=True, blank=True, related_name='expenses')
    project = models.ForeignKey(Project, on_delete=models.SET_NULL, null=True, blank=True, related_name='expenses')
    reference = models.CharField(max_length=100, blank=True, default='')
    notes = models.TextField(blank=True, default='')
    receipt = models.FileField(upload_to='expenses/', null=True, blank=True, validators=[validate_file_upload])
    is_recurring = models.BooleanField(default=False)
    recurrence_day = models.PositiveSmallIntegerField(null=True, blank=True)
    # Prevents double-counting supplier settlements vs inventory/COGS in P&L
    affects_pnl = models.BooleanField(default=True, db_index=True)
    source_type = models.CharField(max_length=40, default='MANUAL', db_index=True)  # MANUAL, VENDOR_PAYMENT, SALARY_PAYMENT
    source_id = models.CharField(max_length=100, blank=True, default='', db_index=True)

    class Meta:
        ordering = ['-expense_date', '-id']
