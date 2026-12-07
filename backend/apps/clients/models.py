from decimal import Decimal
from django.db import models
from common.models import BaseModel


class Client(BaseModel):
    STATUS_CHOICES = [
        ('ACTIVE', 'Active'),
        ('INACTIVE', 'Inactive'),
    ]

    name = models.CharField(max_length=150, db_index=True)
    company_name = models.CharField(max_length=200, blank=True, default='')
    phone = models.CharField(max_length=30, db_index=True)
    whatsapp_number = models.CharField(max_length=30, blank=True, default='')
    address = models.TextField(blank=True, default='')
    city = models.CharField(max_length=100, blank=True, default='', db_index=True)
    cnic_ntn = models.CharField(max_length=50, blank=True, default='')
    opening_balance = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    notes = models.TextField(blank=True, default='')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='ACTIVE', db_index=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.company_name})" if self.company_name else self.name
