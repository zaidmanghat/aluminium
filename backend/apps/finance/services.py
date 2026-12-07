from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import transaction

from apps.cash_accounts.services import record_account_transaction
from common.utilities import log_audit, quantize_money
from .models import Expense, Income


@transaction.atomic
def create_manual_income(*, validated_data, user) -> Income:
    amt = quantize_money(validated_data['amount'])
    if amt <= Decimal('0.00'):
        raise ValidationError('Income amount must be greater than zero.')

    inc = Income.objects.create(
        **validated_data,
        source_type='MANUAL',
        created_by=user,
    )
    record_account_transaction(
        account=inc.account,
        transaction_type='IN',
        amount=amt,
        transaction_date=inc.income_date,
        reference_type='INCOME',
        reference_id=str(inc.id),
        reference_number=inc.reference or f"INC-{inc.id}",
        description=f"Income ({inc.category.name}): {inc.notes}".strip(),
        user=user,
    )
    log_audit(user, 'CREATE', 'Income', inc.id, after_data={'amount': str(amt), 'category': inc.category.name})
    return inc


@transaction.atomic
def create_manual_expense(*, validated_data, user) -> Expense:
    amt = quantize_money(validated_data['amount'])
    if amt <= Decimal('0.00'):
        raise ValidationError('Expense amount must be greater than zero.')

    exp = Expense.objects.create(
        **validated_data,
        source_type='MANUAL',
        affects_pnl=True,
        created_by=user,
    )
    record_account_transaction(
        account=exp.account,
        transaction_type='OUT',
        amount=amt,
        transaction_date=exp.expense_date,
        reference_type='EXPENSE',
        reference_id=str(exp.id),
        reference_number=exp.reference or f"EXP-{exp.id}",
        description=f"Expense ({exp.category.name}) to {exp.paid_to}: {exp.notes}".strip(),
        user=user,
    )
    log_audit(user, 'CREATE', 'Expense', exp.id, after_data={'amount': str(amt), 'category': exp.category.name})
    return exp
