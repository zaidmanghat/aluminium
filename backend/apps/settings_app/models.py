from datetime import date
from decimal import Decimal
from django.db import models, transaction
from common.models import BaseModel
from common.utilities import validate_file_upload


class CompanySetting(models.Model):
    company_name = models.CharField(max_length=200, default='AluWorks Aluminium & Glass Works')
    logo = models.ImageField(upload_to='company/', null=True, blank=True, validators=[validate_file_upload])
    address = models.TextField(blank=True, default='Industrial Area, Lahore, Pakistan')
    phone = models.CharField(max_length=50, blank=True, default='+92-300-0000000')
    email = models.EmailField(blank=True, default='info@aluworks.pk')
    ntn = models.CharField(max_length=50, blank=True, default='')
    bank_details = models.TextField(blank=True, default='')
    invoice_terms = models.TextField(blank=True, default='Payment due within 15 days of invoice date.')
    challan_terms = models.TextField(blank=True, default='Goods received in good condition.')
    quotation_terms = models.TextField(blank=True, default='Quotation valid for 15 days. 50% advance on order confirmation.')
    footer_text = models.TextField(blank=True, default='Thank you for your business!')

    invoice_prefix = models.CharField(max_length=10, default='INV')
    challan_prefix = models.CharField(max_length=10, default='DC')
    quotation_prefix = models.CharField(max_length=10, default='QT')
    project_prefix = models.CharField(max_length=10, default='JOB')
    purchase_prefix = models.CharField(max_length=10, default='PUR')

    default_tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('0.00'))
    currency = models.CharField(max_length=10, default='PKR')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Company Setting'

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return self.company_name


class DocumentSequence(models.Model):
    doc_type = models.CharField(max_length=30)
    year = models.PositiveIntegerField()
    last_number = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = ('doc_type', 'year')

    @classmethod
    def next_number(cls, doc_type: str, prefix: str = None, doc_date: date = None) -> str:
        year = (doc_date or date.today()).year
        if not prefix:
            settings_obj = CompanySetting.get_solo()
            prefix_map = {
                'INVOICE': settings_obj.invoice_prefix,
                'CHALLAN': settings_obj.challan_prefix,
                'QUOTATION': settings_obj.quotation_prefix,
                'PROJECT': settings_obj.project_prefix,
                'PURCHASE': settings_obj.purchase_prefix,
                'PURCHASE_RETURN': 'PR',
                'PAYMENT': 'PAY',
            }
            prefix = prefix_map.get(doc_type, doc_type[:3].upper())

        with transaction.atomic():
            seq, _ = cls.objects.select_for_update().get_or_create(
                doc_type=doc_type,
                year=year,
                defaults={'last_number': 0},
            )
            seq.last_number += 1
            seq.save(update_fields=['last_number'])
            return f"{prefix}-{year}-{seq.last_number:04d}"


class IncomeCategory(BaseModel):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True, default='')
    is_system = models.BooleanField(default=False)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class ExpenseCategory(BaseModel):
    SCOPE_CHOICES = [
        ('COMPANY', 'Company Expense'),
        ('CUSTOMER', 'Customer Expense'),
    ]

    name = models.CharField(max_length=100, unique=True)
    scope = models.CharField(max_length=20, choices=SCOPE_CHOICES, default='COMPANY', db_index=True)
    description = models.TextField(blank=True, default='')
    is_system = models.BooleanField(default=False)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name
