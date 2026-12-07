from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import transaction

from apps.cash_accounts.services import record_account_transaction
from apps.finance.models import Expense, Income
from apps.invoices.models import Invoice
from apps.ledgers.services import post_ledger_entry
from apps.purchases.models import Purchase
from apps.settings_app.models import DocumentSequence, ExpenseCategory, IncomeCategory
from common.utilities import log_audit, quantize_money
from .models import Payment, PaymentAllocation


@transaction.atomic
def record_payment(*, validated_data, allocations_data=None, user=None) -> Payment:
    allocations_data = allocations_data or []
    payment_type = validated_data['payment_type']
    payment_date = validated_data['payment_date']
    amount = quantize_money(validated_data['amount'])
    account = validated_data['account']

    if amount <= Decimal('0.00'):
        raise ValidationError('Payment amount must be greater than zero.')

    client = validated_data.get('client')
    vendor = validated_data.get('vendor')

    if payment_type == 'CUSTOMER_RECEIPT' and not client:
        raise ValidationError('Client is required for customer payment.')
    if payment_type == 'VENDOR_PAYMENT' and not vendor:
        raise ValidationError('Vendor is required for supplier payment.')

    total_alloc = sum((quantize_money(a['allocated_amount']) for a in allocations_data), Decimal('0.00'))
    if total_alloc > amount:
        raise ValidationError('Total allocated amount cannot exceed payment amount.')

    unallocated = quantize_money(amount - total_alloc)
    pay_num = DocumentSequence.next_number('PAYMENT', doc_date=payment_date)

    payment = Payment.objects.create(
        payment_number=pay_num,
        payment_type=payment_type,
        payment_date=payment_date,
        client=client if payment_type == 'CUSTOMER_RECEIPT' else None,
        vendor=vendor if payment_type == 'VENDOR_PAYMENT' else None,
        amount=amount,
        allocated_amount=quantize_money(total_alloc),
        unallocated_amount=unallocated,
        payment_method=validated_data.get('payment_method', 'CASH'),
        account=account,
        reference=validated_data.get('reference', ''),
        notes=validated_data.get('notes', ''),
        is_advance=unallocated > Decimal('0.00') and total_alloc == Decimal('0.00'),
        created_by=user,
    )

    if payment_type == 'CUSTOMER_RECEIPT':
        # 1. Process invoice allocations
        for alloc in allocations_data:
            inv = Invoice.objects.select_for_update().get(pk=alloc['invoice'].pk)
            if inv.client_id != client.id:
                raise ValidationError(f"Invoice {inv.invoice_number} does not belong to this client.")
            if inv.status not in ('UNPAID', 'PARTIALLY_PAID'):
                raise ValidationError(f"Invoice {inv.invoice_number} is {inv.status} and cannot accept payment.")
            alloc_amt = quantize_money(alloc['allocated_amount'])
            if alloc_amt <= Decimal('0.00') or alloc_amt > inv.remaining_amount:
                raise ValidationError(f"Allocation for {inv.invoice_number} exceeds remaining amount {inv.remaining_amount}.")

            PaymentAllocation.objects.create(payment=payment, invoice=inv, allocated_amount=alloc_amt)
            inv.paid_amount = quantize_money(inv.paid_amount + alloc_amt)
            inv.remaining_amount = quantize_money(inv.grand_total - inv.paid_amount)
            inv.status = 'PAID' if inv.remaining_amount <= Decimal('0.00') else 'PARTIALLY_PAID'
            inv.save(update_fields=['paid_amount', 'remaining_amount', 'status', 'updated_at'])

        # 2. Client Ledger Credit
        post_ledger_entry(
            party_type='CLIENT',
            party_id=client.id,
            entry_date=payment_date,
            reference_type='CUSTOMER_PAYMENT',
            reference_id=str(payment.id),
            reference_number=pay_num,
            description=f"Payment received ({payment.payment_method}) {payment.reference}".strip(),
            debit=Decimal('0.00'),
            credit=amount,
            user=user,
        )

        # 3. Account IN transaction
        record_account_transaction(
            account=account,
            transaction_type='IN',
            amount=amount,
            transaction_date=payment_date,
            reference_type='CUSTOMER_PAYMENT',
            reference_id=str(payment.id),
            reference_number=pay_num,
            description=f"Receipt from {client.name} ({pay_num})",
            user=user,
        )

        # 4. Auto-linked Income record (guaranteed non-duplicate via source_type/source_id)
        inc_cat, _ = IncomeCategory.objects.get_or_create(
            name='Customer Payments', defaults={'is_system': True, 'description': 'Automatically linked customer receipts'}
        )
        Income.objects.create(
            income_date=payment_date,
            category=inc_cat,
            amount=amount,
            payment_method=payment.payment_method,
            account=account,
            client=client,
            reference=pay_num,
            notes=payment.notes or f"Customer payment from {client.name}",
            source_type='CUSTOMER_PAYMENT',
            source_id=str(payment.id),
            created_by=user,
        )

    else:  # VENDOR_PAYMENT
        for alloc in allocations_data:
            pur = Purchase.objects.select_for_update().get(pk=alloc['purchase'].pk)
            if pur.vendor_id != vendor.id:
                raise ValidationError(f"Purchase {pur.purchase_number} does not belong to this vendor.")
            alloc_amt = quantize_money(alloc['allocated_amount'])
            if alloc_amt <= Decimal('0.00') or alloc_amt > pur.remaining_amount:
                raise ValidationError(f"Allocation for {pur.purchase_number} exceeds remaining amount {pur.remaining_amount}.")

            PaymentAllocation.objects.create(payment=payment, purchase=pur, allocated_amount=alloc_amt)
            pur.paid_amount = quantize_money(pur.paid_amount + alloc_amt)
            pur.remaining_amount = quantize_money(pur.grand_total - pur.paid_amount)
            pur.save(update_fields=['paid_amount', 'remaining_amount', 'updated_at'])

        # Vendor Ledger Debit (reduces payable)
        post_ledger_entry(
            party_type='VENDOR',
            party_id=vendor.id,
            entry_date=payment_date,
            reference_type='VENDOR_PAYMENT',
            reference_id=str(payment.id),
            reference_number=pay_num,
            description=f"Payment to supplier ({payment.payment_method}) {payment.reference}".strip(),
            debit=amount,
            credit=Decimal('0.00'),
            user=user,
        )

        # Account OUT transaction
        record_account_transaction(
            account=account,
            transaction_type='OUT',
            amount=amount,
            transaction_date=payment_date,
            reference_type='VENDOR_PAYMENT',
            reference_id=str(payment.id),
            reference_number=pay_num,
            description=f"Supplier payment to {vendor.name} ({pay_num})",
            user=user,
        )

        # Auto-linked Expense record with affects_pnl=False so P&L never double-counts inventory purchases
        exp_cat, _ = ExpenseCategory.objects.get_or_create(
            name='Raw Material Purchase', defaults={'is_system': True, 'description': 'Supplier settlements for inventory'}
        )
        Expense.objects.create(
            expense_date=payment_date,
            category=exp_cat,
            amount=amount,
            paid_to=vendor.name,
            payment_method=payment.payment_method,
            account=account,
            reference=pay_num,
            notes=payment.notes or f"Supplier payment to {vendor.name}",
            affects_pnl=False,
            source_type='VENDOR_PAYMENT',
            source_id=str(payment.id),
            created_by=user,
        )

    log_audit(user, 'CREATE', 'Payment', payment.id, after_data={'payment_number': pay_num, 'type': payment_type, 'amount': str(amount)})
    return payment
