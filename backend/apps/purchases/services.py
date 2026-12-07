from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import transaction

from apps.cash_accounts.services import record_account_transaction
from apps.inventory.services import update_material_stock
from apps.ledgers.services import post_ledger_entry
from apps.settings_app.models import DocumentSequence
from common.utilities import log_audit, quantize_money, quantize_qty
from .models import Purchase, PurchaseItem, PurchaseReturn, PurchaseReturnItem


@transaction.atomic
def create_purchase(*, validated_data, items_data, user, auto_confirm=False) -> Purchase:
    if not items_data:
        raise ValidationError('At least one material item is required.')

    purchase_date = validated_data['purchase_date']
    purchase_number = DocumentSequence.next_number('PURCHASE', doc_date=purchase_date)

    subtotal = Decimal('0.00')
    prepared_items = []
    for item in items_data:
        qty = quantize_qty(item['quantity'])
        rate = quantize_money(item['rate'])
        if qty <= 0 or rate < 0:
            raise ValidationError('Quantity must be > 0 and rate must be >= 0.')
        amt = quantize_money(qty * rate)
        subtotal += amt
        prepared_items.append({
            'material': item['material'],
            'quantity': qty,
            'unit': item.get('unit') or item['material'].unit,
            'rate': rate,
            'amount': amt,
        })

    discount = quantize_money(validated_data.get('discount', Decimal('0.00')))
    freight = quantize_money(validated_data.get('freight', Decimal('0.00')))
    grand_total = quantize_money(subtotal - discount + freight)
    if grand_total < Decimal('0.00'):
        raise ValidationError('Grand total cannot be negative.')

    paid_amount = quantize_money(validated_data.get('paid_amount', Decimal('0.00')))
    if paid_amount > grand_total:
        raise ValidationError('Paid amount cannot exceed grand total.')
    if paid_amount > Decimal('0.00') and not validated_data.get('account'):
        raise ValidationError('Cash/Bank account is required when paid amount is greater than 0.')

    remaining_amount = quantize_money(grand_total - paid_amount)

    purchase = Purchase.objects.create(
        purchase_number=purchase_number,
        vendor=validated_data['vendor'],
        purchase_date=purchase_date,
        bill_number=validated_data.get('bill_number', ''),
        subtotal=quantize_money(subtotal),
        discount=discount,
        freight=freight,
        grand_total=grand_total,
        paid_amount=paid_amount,
        remaining_amount=remaining_amount,
        payment_method=validated_data.get('payment_method', 'CASH'),
        account=validated_data.get('account'),
        notes=validated_data.get('notes', ''),
        status='DRAFT',
        created_by=user,
    )

    for pi in prepared_items:
        PurchaseItem.objects.create(purchase=purchase, **pi)

    if auto_confirm:
        purchase = confirm_purchase(purchase=purchase, user=user)

    return purchase


@transaction.atomic
def confirm_purchase(*, purchase: Purchase, user) -> Purchase:
    locked = Purchase.objects.select_for_update(of=('self',)).select_related('vendor', 'account').get(pk=purchase.pk)
    if locked.status != 'DRAFT':
        raise ValidationError(f"Purchase {locked.purchase_number} is already {locked.status}.")

    items = list(locked.items.select_related('material'))
    if not items:
        raise ValidationError('Cannot confirm a purchase with no items.')

    # 1. Increase stock & create StockMovements
    for item in items:
        update_material_stock(
            material=item.material,
            quantity_change=item.quantity,
            movement_type='PURCHASE_IN',
            movement_date=locked.purchase_date,
            unit_cost=item.rate,
            reference_type='PURCHASE',
            reference_id=str(locked.id),
            reference_number=locked.purchase_number,
            notes=f"Purchased from {locked.vendor.name}",
            user=user,
        )

    # 2. Credit Vendor Ledger (increases payable to vendor)
    post_ledger_entry(
        party_type='VENDOR',
        party_id=locked.vendor_id,
        entry_date=locked.purchase_date,
        reference_type='PURCHASE',
        reference_id=str(locked.id),
        reference_number=locked.purchase_number,
        description=f"Purchase {locked.purchase_number} (Bill: {locked.bill_number or 'N/A'})",
        credit=locked.grand_total,
        debit=Decimal('0.00'),
        user=user,
    )

    # 3. If paid upfront, record Vendor Ledger debit + Account OUT transaction
    if locked.paid_amount > Decimal('0.00'):
        if not locked.account:
            raise ValidationError('Cash/Bank account is required for paid amount.')
        post_ledger_entry(
            party_type='VENDOR',
            party_id=locked.vendor_id,
            entry_date=locked.purchase_date,
            reference_type='PURCHASE_PAYMENT',
            reference_id=str(locked.id),
            reference_number=locked.purchase_number,
            description=f"Payment on Purchase {locked.purchase_number} ({locked.payment_method})",
            debit=locked.paid_amount,
            credit=Decimal('0.00'),
            user=user,
        )
        record_account_transaction(
            account=locked.account,
            transaction_type='OUT',
            amount=locked.paid_amount,
            transaction_date=locked.purchase_date,
            reference_type='PURCHASE_PAYMENT',
            reference_id=str(locked.id),
            reference_number=locked.purchase_number,
            description=f"Supplier payment to {locked.vendor.name} for {locked.purchase_number}",
            user=user,
        )

    locked.status = 'CONFIRMED'
    locked.save(update_fields=['status', 'updated_at'])

    log_audit(
        user,
        'CONFIRM',
        'Purchase',
        locked.id,
        after_data={'purchase_number': locked.purchase_number, 'grand_total': str(locked.grand_total)},
    )
    return locked


@transaction.atomic
def create_purchase_return(*, validated_data, items_data, user) -> PurchaseReturn:
    purchase = validated_data['purchase']
    if purchase.status != 'CONFIRMED':
        raise ValidationError('Purchase returns can only be created for CONFIRMED purchases.')
    if not items_data:
        raise ValidationError('At least one returned item is required.')

    settlement_type = validated_data.get('settlement_type', 'VENDOR_ADJUSTMENT')
    account = validated_data.get('account')
    if settlement_type == 'CASH_REFUND' and not account:
        raise ValidationError('Cash/Bank account is required for cash refund.')

    return_date = validated_data['return_date']
    return_number = DocumentSequence.next_number('PURCHASE_RETURN', doc_date=return_date)

    # Validate return quantities against original purchase items
    orig_map = {}
    for pi in purchase.items.all():
        orig_map[pi.material_id] = orig_map.get(pi.material_id, Decimal('0.000')) + pi.quantity

    total_amount = Decimal('0.00')
    prepared = []
    for item in items_data:
        mat = item['material']
        qty = quantize_qty(item['quantity'])
        rate = quantize_money(item['rate'])
        if qty <= 0:
            raise ValidationError('Return quantity must be greater than zero.')
        if mat.id not in orig_map or qty > orig_map[mat.id]:
            raise ValidationError(f"Return quantity for {mat.name} exceeds purchased quantity.")
        amt = quantize_money(qty * rate)
        total_amount += amt
        prepared.append({'material': mat, 'quantity': qty, 'rate': rate, 'amount': amt})

    pr = PurchaseReturn.objects.create(
        return_number=return_number,
        purchase=purchase,
        vendor=purchase.vendor,
        return_date=return_date,
        total_amount=quantize_money(total_amount),
        settlement_type=settlement_type,
        account=account,
        reason=validated_data['reason'],
        created_by=user,
    )

    for row in prepared:
        PurchaseReturnItem.objects.create(purchase_return=pr, **row)
        # Deduct stock (blocks negative stock automatically)
        update_material_stock(
            material=row['material'],
            quantity_change=-row['quantity'],
            movement_type='PURCHASE_RETURN',
            movement_date=return_date,
            unit_cost=row['rate'],
            reference_type='PURCHASE_RETURN',
            reference_id=str(pr.id),
            reference_number=return_number,
            notes=f"Returned to {purchase.vendor.name}: {pr.reason}",
            user=user,
        )

    # Debit vendor ledger to reduce payable
    post_ledger_entry(
        party_type='VENDOR',
        party_id=purchase.vendor_id,
        entry_date=return_date,
        reference_type='PURCHASE_RETURN',
        reference_id=str(pr.id),
        reference_number=return_number,
        description=f"Purchase Return {return_number} against {purchase.purchase_number}",
        debit=pr.total_amount,
        credit=Decimal('0.00'),
        user=user,
    )

    # If refunded directly into cash/bank, record Account IN and offset vendor ledger credit
    if settlement_type == 'CASH_REFUND' and account:
        record_account_transaction(
            account=account,
            transaction_type='IN',
            amount=pr.total_amount,
            transaction_date=return_date,
            reference_type='PURCHASE_RETURN_REFUND',
            reference_id=str(pr.id),
            reference_number=return_number,
            description=f"Refund from {purchase.vendor.name} for {return_number}",
            user=user,
        )
        post_ledger_entry(
            party_type='VENDOR',
            party_id=purchase.vendor_id,
            entry_date=return_date,
            reference_type='PURCHASE_RETURN_REFUND',
            reference_id=str(pr.id),
            reference_number=return_number,
            description=f"Cash refund received for {return_number}",
            debit=Decimal('0.00'),
            credit=pr.total_amount,
            user=user,
        )

    log_audit(user, 'PURCHASE_RETURN', 'PurchaseReturn', pr.id, after_data={'return_number': return_number, 'total': str(pr.total_amount)})
    return pr
