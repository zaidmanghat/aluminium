from decimal import Decimal
from django.db import models
from common.models import BaseModel


class Account(BaseModel):
    ACCOUNT_TYPES = [
        ('CASH', 'Cash in Hand'),
        ('BANK', 'Bank Account'),
        ('EASYPAISA', 'Easypaisa'),
        ('JAZZCASH', 'JazzCash'),
        ('WALLET', 'Other Wallet'),
    ]

    name = models.CharField(max_length=150, unique=True)
    account_type = models.CharField(max_length=20, choices=ACCOUNT_TYPES, default='CASH', db_index=True)
    bank_name = models.CharField(max_length=150, blank=True, default='')
    account_number = models.CharField(max_length=100, blank=True, default='')
    opening_balance = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    current_balance = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    is_active = models.BooleanField(default=True, db_index=True)
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.get_account_type_display()})"


class AccountTransaction(models.Model):
    TRANSACTION_TYPES = [
        ('IN', 'Money In'),
        ('OUT', 'Money Out'),
    ]

    account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name='transactions')
    transaction_date = models.DateField(db_index=True)
    transaction_type = models.CharField(max_length=10, choices=TRANSACTION_TYPES, db_index=True)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    running_balance = models.DecimalField(max_digits=14, decimal_places=2)
    reference_type = models.CharField(max_length=50, db_index=True)
    reference_id = models.CharField(max_length=100, blank=True, default='')
    reference_number = models.CharField(max_length=100, blank=True, default='')
    description = models.TextField(blank=True, default='')
    created_by = models.ForeignKey(
        'accounts_auth.User', on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-transaction_date', '-id']
        indexes = [
            models.Index(fields=['account', 'transaction_date']),
            models.Index(fields=['reference_type', 'reference_id']),
        ]

    def __str__(self):
        return f"{self.account.name} {self.transaction_type} {self.amount}"


class AccountTransfer(BaseModel):
    from_account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name='outgoing_transfers')
    to_account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name='incoming_transfers')
    transfer_date = models.DateField(db_index=True)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    reference = models.CharField(max_length=100, blank=True, default='')
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-transfer_date', '-id']

    def __str__(self):
        return f"Transfer {self.amount} from {self.from_account.name} to {self.to_account.name}"
