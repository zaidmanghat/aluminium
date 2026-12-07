from decimal import Decimal
from django.db import models
from common.models import BaseModel


class Vendor(BaseModel):
    VENDOR_TYPES = [
        ('ALUMINIUM', 'Aluminium'),
        ('GLASS', 'Glass'),
        ('HARDWARE', 'Hardware'),
        ('OTHER', 'Other'),
    ]
    STATUS_CHOICES = [
        ('ACTIVE', 'Active'),
        ('INACTIVE', 'Inactive'),
    ]

    name = models.CharField(max_length=150, db_index=True)
    phone = models.CharField(max_length=30, db_index=True)
    address = models.TextField(blank=True, default='')
    vendor_type = models.CharField(max_length=20, choices=VENDOR_TYPES, default='ALUMINIUM', db_index=True)
    opening_balance = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    notes = models.TextField(blank=True, default='')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='ACTIVE', db_index=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.get_vendor_type_display()})"
