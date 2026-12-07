from datetime import date
from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import transaction

from apps.challans.models import DeliveryChallan
from apps.ledgers.services import post_ledger_entry
from apps.settings_app.models import DocumentSequence
from common.utilities import log_audit, quantize_money, quantize_qty
from .models import Invoice, InvoiceChallan, InvoiceItem


@transaction.atomic
def create_invoice(*, validated_data, items_data, challan_ids=None, user=None, auto_finalize=False) -> Invoice:
    challan_ids = challan_ids or []
    challans = list(DeliveryChallan.objects.prefetch_related('items').filter(id__in=challan_ids))

    # If challans are provided and no manual items, pull items from challans
    if not items_data and challans:
        items_data = []
        for ch in challans:
            for ci in ch.items.all():
                net_qty = ci.quantity - ci.returned_quantity
                if net_qty > 0:
                    items_data.append({
                        'description': f"{ci.description} ({ch.challan_number})",
                        'quantity': net_qty,
                        'unit': ci.unit,
                        'rate': ci.unit_price,
                    })

    if not items_data:
        raise ValidationError('At least one invoice line item is required.')

    inv_date = validated_data['invoice_date']
    inv_num = DocumentSequence.next_number('INVOICE', doc_date=inv_date)

    subtotal = Decimal('0.00')
    prepared = []
    for item in items_data:
        qty = quantize_qty(item['quantity'])
        rate = quantize_money(item['rate'])
        if qty <= 0 or rate < 0:
            raise ValidationError('Quantity must be > 0 and rate >= 0.')
        amt = quantize_money(qty * rate)
        subtotal += amt
        prepared.append({
            'description': item['description'],
            'quantity': qty,
            'unit': item.get('unit', 'Piece'),
            'rate': rate,
            'amount': amt,
        })

    discount = quantize_money(validated_data.get('discount', Decimal('0.00')))
    tax_rate = quantize_money(validated_data.get('tax_rate', Decimal('0.00')))
    transport = quantize_money(validated_data.get('transport_charges', Decimal('0.00')))
    installation = quantize_money(validated_data.get('installation_charges', Decimal('0.00')))

    taxable = max(Decimal('0.00'), subtotal - discount)
    tax_amount = quantize_money(taxable * tax_rate / Decimal('100'))
    grand_total = quantize_money(taxable + tax_amount + transport + installation)

    invoice = Invoice.objects.create(
        invoice_number=inv_num,
        client=validated_data['client'],
        project=validated_data.get('project'),
        invoice_date=inv_date,
        due_date=validated_data.get('due_date'),
        subtotal=quantize_money(subtotal),
        discount=discount,
        tax_rate=tax_rate,
        tax_amount=tax_amount,
        transport_charges=transport,
        installation_charges=installation,
        grand_total=grand_total,
        paid_amount=Decimal('0.00'),
        remaining_amount=grand_total,
        status='DRAFT',
        notes=validated_data.get('notes', ''),
        terms=validated_data.get('terms', ''),
        created_by=user,
    )

    for row in prepared:
        InvoiceItem.objects.create(invoice=invoice, **row)
    for ch in challans:
        InvoiceChallan.objects.create(invoice=invoice, challan=ch)

    if auto_finalize:
        invoice = finalize_invoice(invoice=invoice, user=user)

    log_audit(user, 'CREATE', 'Invoice', invoice.id, after_data={'invoice_number': inv_num, 'grand_total': str(grand_total)})
    return invoice


@transaction.atomic
def finalize_invoice(*, invoice: Invoice, user) -> Invoice:
    locked = Invoice.objects.select_for_update(of=('self',)).select_related('client').get(pk=invoice.pk)
    if locked.status != 'DRAFT':
        raise ValidationError(f"Invoice {locked.invoice_number} is already {locked.status}.")

    post_ledger_entry(
        party_type='CLIENT',
        party_id=locked.client_id,
        entry_date=locked.invoice_date,
        reference_type='INVOICE',
        reference_id=str(locked.id),
        reference_number=locked.invoice_number,
        description=f"Invoice {locked.invoice_number}",
        debit=locked.grand_total,
        credit=Decimal('0.00'),
        user=user,
    )

    locked.status = 'UNPAID' if locked.grand_total > 0 else 'PAID'
    locked.save(update_fields=['status', 'updated_at'])
    log_audit(user, 'FINALIZE', 'Invoice', locked.id, after_data={'status': locked.status, 'grand_total': str(locked.grand_total)})
    return locked


@transaction.atomic
def cancel_invoice(*, invoice: Invoice, reason: str = '', user=None) -> Invoice:
    locked = Invoice.objects.select_for_update(of=('self',)).select_related('client').get(pk=invoice.pk)
    if locked.status == 'CANCELLED':
        raise ValidationError('Invoice is already cancelled.')
    if locked.paid_amount > Decimal('0.00'):
        raise ValidationError('Cannot cancel an invoice that already has payments allocated.')

    if locked.status in ('UNPAID', 'PARTIALLY_PAID', 'PAID'):
        # Create immutable reversing credit entry in client ledger
        post_ledger_entry(
            party_type='CLIENT',
            party_id=locked.client_id,
            entry_date=date.today(),
            reference_type='INVOICE_CANCEL',
            reference_id=str(locked.id),
            reference_number=locked.invoice_number,
            description=f"Reversal: Cancelled Invoice {locked.invoice_number}. {reason}".strip(),
            debit=Decimal('0.00'),
            credit=locked.grand_total,
            is_reversal=True,
            user=user,
        )

    locked.status = 'CANCELLED'
    locked.remaining_amount = Decimal('0.00')
    locked.save(update_fields=['status', 'remaining_amount', 'updated_at'])
    log_audit(user, 'CANCEL', 'Invoice', locked.id, description=reason)
    return locked
