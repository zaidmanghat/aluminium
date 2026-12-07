from decimal import Decimal
from django.db import models
from common.models import BaseModel
from apps.vendors.models import Vendor
from apps.inventory.models import Material
from apps.cash_accounts.models import Account


class Purchase(BaseModel):
    STATUS_CHOICES = [
        ('DRAFT', 'Draft'),
        ('CONFIRMED', 'Confirmed'),
        ('CANCELLED', 'Cancelled'),
    ]
    PAYMENT_METHODS = [
        ('CASH', 'Cash'),
        ('BANK', 'Bank'),
        ('CHEQUE', 'Cheque'),
        ('ONLINE', 'Online'),
    ]

    purchase_number = models.CharField(max_length=50, unique=True, db_index=True)
    vendor = models.ForeignKey(Vendor, on_delete=models.PROTECT, related_name='purchases')
    purchase_date = models.DateField(db_index=True)
    bill_number = models.CharField(max_length=100, blank=True, default='')
    subtotal = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    discount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    freight = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    grand_total = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    paid_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    remaining_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    payment_method = models.CharField(max_length=20, choices=PAYMENT_METHODS, default='CASH')
    account = models.ForeignKey(Account, on_delete=models.PROTECT, null=True, blank=True, related_name='purchases')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='DRAFT', db_index=True)
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-purchase_date', '-id']

    def __str__(self):
        return f"{self.purchase_number} - {self.vendor.name}"


class PurchaseItem(models.Model):
    purchase = models.ForeignKey(Purchase, on_delete=models.CASCADE, related_name='items')
    material = models.ForeignKey(Material, on_delete=models.PROTECT, related_name='purchase_items')
    quantity = models.DecimalField(max_digits=14, decimal_places=3)
    unit = models.CharField(max_length=30, blank=True, default='')
    rate = models.DecimalField(max_digits=14, decimal_places=2)
    amount = models.DecimalField(max_digits=14, decimal_places=2)

    def __str__(self):
        return f"{self.material.name} x {self.quantity}"


class PurchaseReturn(BaseModel):
    SETTLEMENT_TYPES = [
        ('VENDOR_ADJUSTMENT', 'Supplier Balance Adjustment'),
        ('CASH_REFUND', 'Cash / Bank Refund'),
    ]

    return_number = models.CharField(max_length=50, unique=True, db_index=True)
    purchase = models.ForeignKey(Purchase, on_delete=models.PROTECT, related_name='returns')
    vendor = models.ForeignKey(Vendor, on_delete=models.PROTECT, related_name='purchase_returns')
    return_date = models.DateField(db_index=True)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    settlement_type = models.CharField(max_length=25, choices=SETTLEMENT_TYPES, default='VENDOR_ADJUSTMENT')
    account = models.ForeignKey(Account, on_delete=models.PROTECT, null=True, blank=True)
    reason = models.TextField()

    class Meta:
        ordering = ['-return_date', '-id']


class PurchaseReturnItem(models.Model):
    purchase_return = models.ForeignKey(PurchaseReturn, on_delete=models.CASCADE, related_name='items')
    material = models.ForeignKey(Material, on_delete=models.PROTECT)
    quantity = models.DecimalField(max_digits=14, decimal_places=3)
    rate = models.DecimalField(max_digits=14, decimal_places=2)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
