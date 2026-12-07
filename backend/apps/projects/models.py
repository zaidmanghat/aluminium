from decimal import Decimal
from django.db import models
from common.models import BaseModel
from apps.clients.models import Client
from apps.inventory.models import Material


class Quotation(BaseModel):
    STATUS_CHOICES = [
        ('DRAFT', 'Draft'),
        ('SENT', 'Sent'),
        ('APPROVED', 'Approved'),
        ('CONVERTED', 'Converted to Project'),
        ('REJECTED', 'Rejected'),
        ('EXPIRED', 'Expired'),
    ]

    quotation_number = models.CharField(max_length=50, unique=True, db_index=True)
    client = models.ForeignKey(Client, on_delete=models.PROTECT, related_name='quotations')
    quotation_date = models.DateField(db_index=True)
    valid_until = models.DateField(null=True, blank=True)
    project_type = models.CharField(max_length=30, default='NEW_INSTALLATION')
    site_address = models.TextField(blank=True, default='')
    subtotal = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    discount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    terms = models.TextField(blank=True, default='')
    notes = models.TextField(blank=True, default='')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='DRAFT', db_index=True)

    class Meta:
        ordering = ['-quotation_date', '-id']

    def __str__(self):
        return f"{self.quotation_number} - {self.client.name}"


class QuotationItem(models.Model):
    quotation = models.ForeignKey(Quotation, on_delete=models.CASCADE, related_name='items')
    item_type = models.CharField(max_length=150)  # e.g. Sliding Window, Swing Door
    width = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    height = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    quantity = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('1.00'))
    colour = models.CharField(max_length=80, blank=True, default='')
    glass_type = models.CharField(max_length=100, blank=True, default='')
    unit_rate = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))


class Project(BaseModel):
    PROJECT_TYPES = [
        ('NEW_INSTALLATION', 'New Installation'),
        ('REPAIR', 'Repair'),
        ('REPLACEMENT', 'Replacement'),
    ]
    STATUS_CHOICES = [
        ('QUOTATION', 'Quotation'),
        ('APPROVED', 'Approved'),
        ('IN_PROGRESS', 'In Progress'),
        ('DELIVERED', 'Delivered'),
        ('COMPLETED', 'Completed'),
        ('CANCELLED', 'Cancelled'),
    ]

    job_number = models.CharField(max_length=50, unique=True, db_index=True)
    client = models.ForeignKey(Client, on_delete=models.PROTECT, related_name='projects')
    quotation = models.OneToOneField(Quotation, on_delete=models.SET_NULL, null=True, blank=True, related_name='project')
    title = models.CharField(max_length=200, blank=True, default='')
    project_type = models.CharField(max_length=30, choices=PROJECT_TYPES, default='NEW_INSTALLATION', db_index=True)
    site_address = models.TextField(blank=True, default='')
    start_date = models.DateField(null=True, blank=True)
    expected_completion = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='APPROVED', db_index=True)
    estimated_revenue = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    labour_cost = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    transport_cost = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    installation_cost = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    other_cost = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    wastage_cost = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.job_number} - {self.client.name}"


class ProjectItem(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='items')
    item_type = models.CharField(max_length=150)
    width = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    height = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    quantity = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('1.00'))
    colour = models.CharField(max_length=80, blank=True, default='')
    glass_type = models.CharField(max_length=100, blank=True, default='')
    rate = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))


class ProjectMaterialConsumption(BaseModel):
    project = models.ForeignKey(Project, on_delete=models.PROTECT, related_name='material_consumptions')
    material = models.ForeignKey(Material, on_delete=models.PROTECT, related_name='project_consumptions')
    consumption_date = models.DateField(db_index=True)
    quantity = models.DecimalField(max_digits=14, decimal_places=3)
    unit_cost = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    total_cost = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    is_wastage = models.BooleanField(default=False)
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-consumption_date', '-id']
