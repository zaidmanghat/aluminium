from datetime import date
from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import transaction

from apps.inventory.services import update_material_stock
from apps.settings_app.models import DocumentSequence
from common.utilities import log_audit, quantize_money, quantize_qty
from .models import ChallanItem, ChallanReturn, DeliveryChallan


@transaction.atomic
def create_challan(*, validated_data, items_data, user, auto_dispatch=False) -> DeliveryChallan:
    if not items_data:
        raise ValidationError('At least one challan item is required.')

    challan_date = validated_data['challan_date']
    challan_number = DocumentSequence.next_number('CHALLAN', doc_date=challan_date)

    challan = DeliveryChallan.objects.create(
        challan_number=challan_number,
        status='DRAFT',
        created_by=user,
        **validated_data,
    )

    for item in items_data:
        qty = quantize_qty(item['quantity'])
        if qty <= Decimal('0.000'):
            raise ValidationError('Item quantity must be greater than zero.')
        mat = item.get('material')
        ChallanItem.objects.create(
            challan=challan,
            material=mat,
            description=item.get('description') or (mat.name if mat else 'Item'),
            quantity=qty,
            unit=item.get('unit') or (mat.unit if mat else 'Piece'),
            unit_price=quantize_money(item.get('unit_price', mat.selling_price if mat else Decimal('0.00'))),
        )

    if auto_dispatch:
        challan = dispatch_challan(challan=challan, user=user)

    log_audit(user, 'CREATE', 'DeliveryChallan', challan.id, after_data={'challan_number': challan_number})
    return challan


@transaction.atomic
def dispatch_challan(*, challan: DeliveryChallan, user) -> DeliveryChallan:
    locked = DeliveryChallan.objects.select_for_update(of=('self',)).select_related('client').get(pk=challan.pk)
    if locked.status != 'DRAFT':
        raise ValidationError(f"Challan {locked.challan_number} is already {locked.status} and cannot be dispatched again.")

    for item in locked.items.select_related('material').all():
        if item.material:
            update_material_stock(
                material=item.material,
                quantity_change=-item.quantity,
                movement_type='DELIVERY_OUT',
                movement_date=locked.challan_date,
                unit_cost=item.material.average_cost,
                reference_type='DELIVERY_CHALLAN',
                reference_id=str(locked.id),
                reference_number=locked.challan_number,
                notes=f"Dispatched to {locked.client.name}",
                user=user,
            )

    locked.status = 'DISPATCHED'
    locked.save(update_fields=['status', 'updated_at'])
    log_audit(user, 'DISPATCH', 'DeliveryChallan', locked.id, after_data={'status': 'DISPATCHED'})
    return locked


@transaction.atomic
def mark_challan_delivered(*, challan: DeliveryChallan, receiver_name='', user=None) -> DeliveryChallan:
    locked = DeliveryChallan.objects.select_for_update().get(pk=challan.pk)
    if locked.status not in ('DISPATCHED',):
        raise ValidationError('Only dispatched challans can be marked as delivered.')
    locked.status = 'DELIVERED'
    if receiver_name:
        locked.receiver_name = receiver_name
    locked.save(update_fields=['status', 'receiver_name', 'updated_at'])
    log_audit(user, 'DELIVER', 'DeliveryChallan', locked.id, after_data={'status': 'DELIVERED'})
    return locked


@transaction.atomic
def return_challan_item(*, challan: DeliveryChallan, challan_item: ChallanItem, quantity, return_date: date, reason: str, user=None) -> ChallanReturn:
    locked = DeliveryChallan.objects.select_for_update().get(pk=challan.pk)
    if locked.status not in ('DISPATCHED', 'DELIVERED'):
        raise ValidationError('Returns are only allowed on Dispatched or Delivered challans.')

    qty = quantize_qty(quantity)
    if qty <= Decimal('0.000'):
        raise ValidationError('Return quantity must be greater than zero.')

    item = ChallanItem.objects.select_for_update().get(pk=challan_item.pk, challan=locked)
    if qty > (item.quantity - item.returned_quantity):
        raise ValidationError('Return quantity exceeds remaining dispatched quantity.')

    ret = ChallanReturn.objects.create(
        challan=locked,
        challan_item=item,
        return_date=return_date,
        quantity=qty,
        reason=reason,
        created_by=user,
    )

    item.returned_quantity = quantize_qty(item.returned_quantity + qty)
    item.save(update_fields=['returned_quantity'])

    if item.material:
        update_material_stock(
            material=item.material,
            quantity_change=qty,
            movement_type='CUSTOMER_RETURN',
            movement_date=return_date,
            unit_cost=item.material.average_cost,
            reference_type='CHALLAN_RETURN',
            reference_id=str(ret.id),
            reference_number=locked.challan_number,
            notes=f"Partial return: {reason}",
            user=user,
        )

    # If all items fully returned, update challan status to RETURNED
    all_returned = all(i.returned_quantity >= i.quantity for i in locked.items.all())
    if all_returned:
        locked.status = 'RETURNED'
        locked.save(update_fields=['status', 'updated_at'])

    log_audit(user, 'RETURN', 'DeliveryChallan', locked.id, after_data={'returned_qty': str(qty), 'reason': reason})
    return ret
