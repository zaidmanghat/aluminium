from decimal import Decimal
from django.db import models
from common.models import BaseModel


class MaterialCategory(BaseModel):
    CATEGORY_TYPES = [
        ('ALUMINIUM', 'Aluminium'),
        ('GLASS', 'Glass'),
        ('HARDWARE', 'Hardware / Accessories'),
        ('OTHER', 'Other'),
    ]

    name = models.CharField(max_length=120, unique=True)
    category_type = models.CharField(max_length=20, choices=CATEGORY_TYPES, default='OTHER', db_index=True)
    description = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class Material(BaseModel):
    STATUS_CHOICES = [
        ('ACTIVE', 'Active'),
        ('INACTIVE', 'Inactive'),
    ]

    name = models.CharField(max_length=200, db_index=True)
    category = models.ForeignKey(MaterialCategory, on_delete=models.PROTECT, related_name='materials')
    sku = models.CharField(max_length=80, unique=True, db_index=True)
    unit = models.CharField(max_length=30, default='Piece')
    specification = models.CharField(max_length=200, blank=True, default='')
    size = models.CharField(max_length=100, blank=True, default='')
    colour_finish = models.CharField(max_length=100, blank=True, default='')
    thickness = models.CharField(max_length=50, blank=True, default='')
    glass_type = models.CharField(max_length=50, blank=True, default='')
    default_purchase_price = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    selling_price = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    minimum_stock = models.DecimalField(max_digits=14, decimal_places=3, default=Decimal('0.000'))
    current_stock = models.DecimalField(max_digits=14, decimal_places=3, default=Decimal('0.000'))
    average_cost = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    description = models.TextField(blank=True, default='')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='ACTIVE', db_index=True)

    class Meta:
        ordering = ['name']
        indexes = [
            models.Index(fields=['category', 'status']),
        ]

    @property
    def stock_value(self):
        return (self.current_stock * self.average_cost).quantize(Decimal('0.01'))

    @property
    def stock_status(self):
        if self.current_stock <= Decimal('0.000'):
            return 'OUT_OF_STOCK'
        if self.current_stock <= self.minimum_stock:
            return 'LOW_STOCK'
        return 'IN_STOCK'

    def __str__(self):
        return f"{self.name} ({self.sku})"


class StockMovement(models.Model):
    MOVEMENT_TYPES = [
        ('PURCHASE_IN', 'Purchase In'),
        ('DELIVERY_OUT', 'Delivery Out'),
        ('PROJECT_CONSUMPTION', 'Project Consumption'),
        ('PURCHASE_RETURN', 'Purchase Return'),
        ('CUSTOMER_RETURN', 'Customer Return'),
        ('WASTAGE', 'Wastage'),
        ('ADJUSTMENT', 'Adjustment'),
    ]

    material = models.ForeignKey(Material, on_delete=models.PROTECT, related_name='stock_movements')
    movement_date = models.DateField(db_index=True)
    movement_type = models.CharField(max_length=30, choices=MOVEMENT_TYPES, db_index=True)
    quantity_change = models.DecimalField(max_digits=14, decimal_places=3)  # positive for IN, negative for OUT
    unit_cost = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    balance_after = models.DecimalField(max_digits=14, decimal_places=3)
    reference_type = models.CharField(max_length=50, blank=True, default='')
    reference_id = models.CharField(max_length=100, blank=True, default='')
    reference_number = models.CharField(max_length=100, blank=True, default='')
    notes = models.TextField(blank=True, default='')
    created_by = models.ForeignKey('accounts_auth.User', on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-movement_date', '-id']
        indexes = [
            models.Index(fields=['material', 'movement_date']),
        ]

    def __str__(self):
        return f"{self.material.sku} {self.movement_type} {self.quantity_change}"


class StockAdjustment(BaseModel):
    ADJUSTMENT_TYPES = [
        ('DAMAGE', 'Damage'),
        ('WASTAGE', 'Wastage'),
        ('PHYSICAL_COUNT', 'Physical Count Correction'),
        ('OPENING_STOCK', 'Opening Stock'),
    ]

    material = models.ForeignKey(Material, on_delete=models.PROTECT, related_name='adjustments')
    adjustment_date = models.DateField(db_index=True)
    adjustment_type = models.CharField(max_length=25, choices=ADJUSTMENT_TYPES)
    quantity_change = models.DecimalField(max_digits=14, decimal_places=3)
    unit_cost = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    reason = models.TextField()

    class Meta:
        ordering = ['-adjustment_date', '-id']
