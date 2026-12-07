from decimal import Decimal
from django.db import models
from common.models import BaseModel
from apps.clients.models import Client
from apps.projects.models import Project
from apps.inventory.models import Material


class DeliveryChallan(BaseModel):
    STATUS_CHOICES = [
        ('DRAFT', 'Draft'),
        ('DISPATCHED', 'Dispatched'),
        ('DELIVERED', 'Delivered'),
        ('RETURNED', 'Returned'),
    ]

    challan_number = models.CharField(max_length=50, unique=True, db_index=True)
    challan_date = models.DateField(db_index=True)
    client = models.ForeignKey(Client, on_delete=models.PROTECT, related_name='challans')
    project = models.ForeignKey(Project, on_delete=models.SET_NULL, null=True, blank=True, related_name='challans')
    delivery_address = models.TextField(blank=True, default='')
    vehicle_number = models.CharField(max_length=50, blank=True, default='')
    driver_name = models.CharField(max_length=120, blank=True, default='')
    driver_phone = models.CharField(max_length=30, blank=True, default='')
    receiver_name = models.CharField(max_length=120, blank=True, default='')
    show_prices = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='DRAFT', db_index=True)
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-challan_date', '-id']

    def __str__(self):
        return f"{self.challan_number} - {self.client.name}"


class ChallanItem(models.Model):
    challan = models.ForeignKey(DeliveryChallan, on_delete=models.CASCADE, related_name='items')
    material = models.ForeignKey(Material, on_delete=models.PROTECT, null=True, blank=True, related_name='challan_items')
    description = models.CharField(max_length=255)
    quantity = models.DecimalField(max_digits=14, decimal_places=3)
    returned_quantity = models.DecimalField(max_digits=14, decimal_places=3, default=Decimal('0.000'))
    unit = models.CharField(max_length=30, default='Piece')
    unit_price = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))

    @property
    def net_quantity(self):
        return self.quantity - self.returned_quantity


class ChallanReturn(BaseModel):
    challan = models.ForeignKey(DeliveryChallan, on_delete=models.PROTECT, related_name='returns')
    challan_item = models.ForeignKey(ChallanItem, on_delete=models.PROTECT, related_name='returns')
    return_date = models.DateField(db_index=True)
    quantity = models.DecimalField(max_digits=14, decimal_places=3)
    reason = models.TextField()

    class Meta:
        ordering = ['-return_date', '-id']
