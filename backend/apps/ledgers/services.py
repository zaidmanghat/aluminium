from datetime import date
from decimal import Decimal
from django.db import transaction
from django.db.models import Sum
from common.utilities import quantize_money
from .models import LedgerEntry


def get_party_balance(party_type: str, party_id: int) -> Decimal:
    """
    Convention:
    - CLIENT: Positive balance = Customer owes company (Debit increases, Credit decreases).
      Balance = Opening + Invoices (Debit) - Payments Received (Credit).
    - VENDOR: Positive balance = Company owes vendor (Credit increases, Debit decreases).
      Balance = Opening + Purchases (Credit) - Returns (Debit) - Payments Made (Debit).
    - WORKER: Positive balance = Company owes worker (Credit increases, Debit decreases).
    """
    agg = LedgerEntry.objects.filter(party_type=party_type, party_id=party_id).aggregate(
        total_debit=Sum('debit'),
        total_credit=Sum('credit'),
    )
    total_debit = agg['total_debit'] or Decimal('0.00')
    total_credit = agg['total_credit'] or Decimal('0.00')
    if party_type == 'CLIENT':
        return quantize_money(total_debit - total_credit)
    return quantize_money(total_credit - total_debit)


@transaction.atomic
def post_ledger_entry(
    *,
    party_type: str,
    party_id: int,
    entry_date: date,
    reference_type: str,
    reference_id: str = '',
    reference_number: str = '',
    description: str = '',
    debit=Decimal('0.00'),
    credit=Decimal('0.00'),
    is_reversal: bool = False,
    user=None,
) -> LedgerEntry:
    d = quantize_money(debit)
    c = quantize_money(credit)

    # Lock latest entry for this party to guarantee consistent running balance
    last_entry = (
        LedgerEntry.objects.select_for_update()
        .filter(party_type=party_type, party_id=party_id)
        .order_by('-id')
        .first()
    )
    prev_balance = last_entry.running_balance if last_entry else Decimal('0.00')

    if party_type == 'CLIENT':
        new_balance = quantize_money(prev_balance + d - c)
    else:
        new_balance = quantize_money(prev_balance + c - d)

    return LedgerEntry.objects.create(
        party_type=party_type,
        party_id=party_id,
        entry_date=entry_date,
        reference_type=reference_type,
        reference_id=str(reference_id),
        reference_number=reference_number,
        description=description,
        debit=d,
        credit=c,
        running_balance=new_balance,
        is_reversal=is_reversal,
        created_by=user,
    )
