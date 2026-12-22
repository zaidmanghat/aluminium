from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import transaction

from apps.cash_accounts.services import record_account_transaction
from apps.ledgers.services import post_ledger_entry
from common.utilities import log_audit, quantize_money
from .models import Expense, Income


@transaction.atomic
def create_manual_income(*, validated_data, user) -> Income:
    amt = quantize_money(validated_data['amount'])
    if amt <= Decimal('0.00'):
        raise ValidationError('Income amount must be greater than zero.')

    category = validated_data['category']
    client = validated_data.get('client')
    is_customer_payment_cat = (category.name or '').strip().lower() == 'customer payments'

    if is_customer_payment_cat and not client:
        raise ValidationError('Customer is required when recording Customer Payments income.')

    inc = Income.objects.create(
        **validated_data,
        source_type='CUSTOMER_PAYMENT' if (is_customer_payment_cat and client) else 'MANUAL',
        created_by=user,
    )
    record_account_transaction(
        account=inc.account,
        transaction_type='IN',
        amount=amt,
        transaction_date=inc.income_date,
        reference_type='CUSTOMER_PAYMENT' if (is_customer_payment_cat and client) else 'INCOME',
        reference_id=str(inc.id),
        reference_number=inc.reference or f"INC-{inc.id}",
        description=f"Income ({inc.category.name}): {inc.notes}".strip(),
        user=user,
    )
    if client:
        post_ledger_entry(
            party_type='CLIENT',
            party_id=client.id,
            entry_date=inc.income_date,
            reference_type='CUSTOMER_PAYMENT',
            reference_id=str(inc.id),
            reference_number=inc.reference or f"INC-{inc.id}",
            description=f"Payment received ({inc.payment_method}) {inc.notes}".strip(),
            debit=Decimal('0.00'),
            credit=amt,
            user=user,
        )
    log_audit(user, 'CREATE', 'Income', inc.id, after_data={'amount': str(amt), 'category': inc.category.name, 'client_id': client.id if client else None})
    return inc


@transaction.atomic
def create_manual_expense(*, validated_data, user) -> Expense:
    amt = quantize_money(validated_data['amount'])
    if amt <= Decimal('0.00'):
        raise ValidationError('Expense amount must be greater than zero.')

    expense_scope = validated_data.get('expense_scope', 'COMPANY')
    client = validated_data.get('client')
    if expense_scope == 'CUSTOMER':
        if not client:
            raise ValidationError('An active customer is required for a Customer Expense.')
        if client.status != 'ACTIVE':
            raise ValidationError(f"Customer '{client.name}' is not active.")
        if not (validated_data.get('paid_to') or '').strip():
            validated_data['paid_to'] = client.name
    else:
        validated_data['client'] = None

    exp = Expense.objects.create(
        **validated_data,
        source_type='CUSTOMER_EXPENSE' if expense_scope == 'CUSTOMER' else 'MANUAL',
        affects_pnl=True,
        created_by=user,
    )
    record_account_transaction(
        account=exp.account,
        transaction_type='OUT',
        amount=amt,
        transaction_date=exp.expense_date,
        reference_type='CUSTOMER_EXPENSE' if expense_scope == 'CUSTOMER' else 'EXPENSE',
        reference_id=str(exp.id),
        reference_number=exp.reference or f"EXP-{exp.id}",
        description=f"Expense ({exp.category.name}) to {exp.paid_to}: {exp.notes}".strip(),
        user=user,
    )
    if expense_scope == 'CUSTOMER' and client:
        post_ledger_entry(
            party_type='CLIENT',
            party_id=client.id,
            entry_date=exp.expense_date,
            reference_type='CUSTOMER_EXPENSE',
            reference_id=str(exp.id),
            reference_number=exp.reference or f"EXP-{exp.id}",
            description=f"Customer Expense ({exp.category.name}) {exp.notes}".strip(),
            debit=amt,
            credit=Decimal('0.00'),
            user=user,
        )
    log_audit(
        user,
        'CREATE',
        'Expense',
        exp.id,
        after_data={
            'amount': str(amt),
            'category': exp.category.name,
            'expense_scope': expense_scope,
            'client_id': client.id if client else None,
        },
    )
    return exp
