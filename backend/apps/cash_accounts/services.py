from datetime import date
from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Sum

from common.utilities import log_audit, quantize_money
from .models import Account, AccountTransaction, AccountTransfer


@transaction.atomic
def create_account(*, validated_data, user):
    opening_balance = quantize_money(validated_data.get('opening_balance', Decimal('0.00')))
    account = Account.objects.create(
        **validated_data,
        current_balance=Decimal('0.00'),
        created_by=user,
    )
    if opening_balance != Decimal('0.00'):
        tx_type = 'IN' if opening_balance > 0 else 'OUT'
        record_account_transaction(
            account=account,
            transaction_type=tx_type,
            amount=abs(opening_balance),
            transaction_date=date.today(),
            reference_type='OPENING_BALANCE',
            reference_id=str(account.id),
            reference_number=f"OB-{account.id}",
            description='Opening balance',
            user=user,
        )
    log_audit(user, 'CREATE', 'Account', account.id, after_data={'name': account.name, 'opening_balance': str(opening_balance)})
    return account


@transaction.atomic
def record_account_transaction(
    *,
    account,
    transaction_type: str,
    amount,
    transaction_date: date,
    reference_type: str,
    reference_id: str = '',
    reference_number: str = '',
    description: str = '',
    user=None,
    allow_negative: bool = True,
):
    amt = quantize_money(amount)
    if amt <= Decimal('0.00'):
        raise ValidationError('Transaction amount must be greater than zero.')

    locked_account = Account.objects.select_for_update().get(pk=account.pk if isinstance(account, Account) else account)

    if transaction_type == 'IN':
        new_balance = quantize_money(locked_account.current_balance + amt)
    elif transaction_type == 'OUT':
        new_balance = quantize_money(locked_account.current_balance - amt)
        if not allow_negative and new_balance < Decimal('0.00'):
            raise ValidationError(f"Insufficient balance in {locked_account.name}.")
    else:
        raise ValidationError('Invalid transaction_type. Must be IN or OUT.')

    locked_account.current_balance = new_balance
    locked_account.save(update_fields=['current_balance', 'updated_at'])

    return AccountTransaction.objects.create(
        account=locked_account,
        transaction_date=transaction_date,
        transaction_type=transaction_type,
        amount=amt,
        running_balance=new_balance,
        reference_type=reference_type,
        reference_id=str(reference_id),
        reference_number=reference_number,
        description=description,
        created_by=user,
    )


@transaction.atomic
def transfer_between_accounts(*, from_account, to_account, amount, transfer_date: date, reference='', notes='', user=None):
    amt = quantize_money(amount)
    if amt <= Decimal('0.00'):
        raise ValidationError('Transfer amount must be greater than zero.')
    if from_account.id == to_account.id:
        raise ValidationError('Source and destination accounts must be different.')

    transfer = AccountTransfer.objects.create(
        from_account=from_account,
        to_account=to_account,
        transfer_date=transfer_date,
        amount=amt,
        reference=reference,
        notes=notes,
        created_by=user,
    )

    ref_num = reference or f"TRF-{transfer.id}"
    record_account_transaction(
        account=from_account,
        transaction_type='OUT',
        amount=amt,
        transaction_date=transfer_date,
        reference_type='TRANSFER',
        reference_id=str(transfer.id),
        reference_number=ref_num,
        description=f"Transfer to {to_account.name}. {notes}".strip(),
        user=user,
    )
    record_account_transaction(
        account=to_account,
        transaction_type='IN',
        amount=amt,
        transaction_date=transfer_date,
        reference_type='TRANSFER',
        reference_id=str(transfer.id),
        reference_number=ref_num,
        description=f"Transfer from {from_account.name}. {notes}".strip(),
        user=user,
    )

    log_audit(
        user,
        'TRANSFER',
        'AccountTransfer',
        transfer.id,
        after_data={
            'from_account': from_account.name,
            'to_account': to_account.name,
            'amount': str(amt),
        },
    )
    return transfer


def get_cash_book(*, start_date: date, end_date: date, account_id=None, account_type=None):
    qs = AccountTransaction.objects.select_related('account')
    if account_id:
        qs = qs.filter(account_id=account_id)
    if account_type:
        qs = qs.filter(account__account_type=account_type)

    prior_qs = qs.filter(transaction_date__lt=start_date)
    prior_in = prior_qs.filter(transaction_type='IN').aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
    prior_out = prior_qs.filter(transaction_type='OUT').aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
    opening_balance = quantize_money(prior_in - prior_out)

    period_qs = qs.filter(transaction_date__gte=start_date, transaction_date__lte=end_date).order_by('transaction_date', 'id')
    total_in = period_qs.filter(transaction_type='IN').aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
    total_out = period_qs.filter(transaction_type='OUT').aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
    closing_balance = quantize_money(opening_balance + total_in - total_out)

    return {
        'start_date': start_date,
        'end_date': end_date,
        'opening_balance': opening_balance,
        'total_received': quantize_money(total_in),
        'total_paid': quantize_money(total_out),
        'closing_balance': closing_balance,
        'transactions': period_qs,
    }
