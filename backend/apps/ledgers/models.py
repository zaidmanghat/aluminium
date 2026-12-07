from decimal import Decimal
from django.db import models


class LedgerEntry(models.Model):
    PARTY_TYPES = [
        ('CLIENT', 'Client'),
        ('VENDOR', 'Vendor'),
        ('WORKER', 'Worker'),
    ]

    party_type = models.CharField(max_length=15, choices=PARTY_TYPES, db_index=True)
    party_id = models.PositiveBigIntegerField(db_index=True)
    entry_date = models.DateField(db_index=True)
    reference_type = models.CharField(max_length=50, db_index=True)
    reference_id = models.CharField(max_length=100, blank=True, default='')
    reference_number = models.CharField(max_length=100, blank=True, default='')
    description = models.TextField()
    debit = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    credit = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    running_balance = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    is_reversal = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        'accounts_auth.User', on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['entry_date', 'id']
        indexes = [
            models.Index(fields=['party_type', 'party_id', 'entry_date']),
            models.Index(fields=['reference_type', 'reference_id']),
        ]

    def save(self, *args, **kwargs):
        if self.pk is not None:
            raise ValueError('LedgerEntry records are immutable and cannot be modified. Create a reversing entry instead.')
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValueError('LedgerEntry records are immutable and cannot be deleted.')

    def __str__(self):
        return f"{self.party_type}#{self.party_id} D:{self.debit} C:{self.credit} Bal:{self.running_balance}"
