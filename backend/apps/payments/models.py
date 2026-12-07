from decimal import Decimal
from django.db import models
from common.models import BaseModel
from apps.cash_accounts.models import Account
from apps.clients.models import Client
from apps.vendors.models import Vendor
from apps.invoices.models import Invoice
from apps.purchases.models import Purchase


class Payment(BaseModel):
    PAYMENT_TYPES = [
        ('CUSTOMER_RECEIPT', 'Customer Payment Received'),
        ('VENDOR_PAYMENT', 'Vendor / Supplier Payment'),
    ]
    PAYMENT_METHODS = [
        ('CASH', 'Cash'),
        ('BANK', 'Bank'),
        ('CHEQUE', 'Cheque'),
        ('ONLINE', 'Online'),
    ]

    payment_number = models.CharField(max_length=50, unique=True, db_index=True)
    payment_type = models.CharField(max_length=25, choices=PAYMENT_TYPES, db_index=True)
    payment_date = models.DateField(db_index=True)
    client = models.ForeignKey(Client, on_delete=models.PROTECT, null=True, blank=True, related_name='payments')
    vendor = models.ForeignKey(Vendor, on_delete=models.PROTECT, null=True, blank=True, related_name='payments')
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    allocated_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    unallocated_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    payment_method = models.CharField(max_length=20, choices=PAYMENT_METHODS, default='CASH')
    account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name='payments')
    reference = models.CharField(max_length=100, blank=True, default='')
    notes = models.TextField(blank=True, default='')
    is_advance = models.BooleanField(default=False)

    class Meta:
        ordering = ['-payment_date', '-id']

    def __str__(self):
        return f"{self.payment_number} ({self.payment_type}) {self.amount}"


class PaymentAllocation(models.Model):
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name='allocations')
    invoice = models.ForeignKey(Invoice, on_delete=models.PROTECT, null=True, blank=True, related_name='payment_allocations')
    purchase = models.ForeignKey(Purchase, on_delete=models.PROTECT, null=True, blank=True, related_name='payment_allocations')
    allocated_amount = models.DecimalField(max_digits=14, decimal_places=2)
