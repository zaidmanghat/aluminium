from datetime import date
from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import transaction

from common.utilities import log_audit, quantize_money, quantize_qty
from .models import Material, StockAdjustment, StockMovement


@transaction.atomic
def update_material_stock(
    *,
    material,
    quantity_change,
    movement_type: str,
    movement_date: date,
    unit_cost=None,
    reference_type: str = '',
    reference_id: str = '',
    reference_number: str = '',
    notes: str = '',
    user=None,
) -> StockMovement:
    qty_delta = quantize_qty(quantity_change)
    if qty_delta == Decimal('0.000'):
        raise ValidationError('Quantity change cannot be zero.')

    locked = Material.objects.select_for_update().get(
        pk=material.pk if isinstance(material, Material) else material
    )

    new_stock = quantize_qty(locked.current_stock + qty_delta)
    if new_stock < Decimal('0.000'):
        raise ValidationError(
            f"Insufficient stock for {locked.name} ({locked.sku}). "
            f"Available: {locked.current_stock} {locked.unit}, Requested deduction: {abs(qty_delta)} {locked.unit}."
        )

    cost = quantize_money(unit_cost) if unit_cost is not None else locked.average_cost

    # Weighted average cost update on stock inflows with positive cost
    if qty_delta > Decimal('0.000') and cost > Decimal('0.00'):
        if locked.current_stock <= Decimal('0.000'):
            locked.average_cost = cost
        else:
            total_val = (locked.current_stock * locked.average_cost) + (qty_delta * cost)
            locked.average_cost = quantize_money(total_val / new_stock)

    locked.current_stock = new_stock
    locked.save(update_fields=['current_stock', 'average_cost', 'updated_at'])

    return StockMovement.objects.create(
        material=locked,
        movement_date=movement_date,
        movement_type=movement_type,
        quantity_change=qty_delta,
        unit_cost=cost,
        balance_after=new_stock,
        reference_type=reference_type,
        reference_id=str(reference_id),
        reference_number=reference_number,
        notes=notes,
        created_by=user,
    )


@transaction.atomic
def create_stock_adjustment(*, validated_data, user) -> StockAdjustment:
    reason = (validated_data.get('reason') or '').strip()
    if not reason:
        raise ValidationError('A reason is required for every stock adjustment.')

    adj = StockAdjustment.objects.create(**validated_data, created_by=user)
    movement_type = 'WASTAGE' if adj.adjustment_type in ('DAMAGE', 'WASTAGE') else 'ADJUSTMENT'

    update_material_stock(
        material=adj.material,
        quantity_change=adj.quantity_change,
        movement_type=movement_type,
        movement_date=adj.adjustment_date,
        unit_cost=adj.unit_cost if adj.unit_cost > 0 else adj.material.average_cost or adj.material.default_purchase_price,
        reference_type='STOCK_ADJUSTMENT',
        reference_id=str(adj.id),
        reference_number=f"ADJ-{adj.id}",
        notes=f"[{adj.get_adjustment_type_display()}] {adj.reason}",
        user=user,
    )

    log_audit(
        user,
        'STOCK_ADJUSTMENT',
        'Material',
        adj.material_id,
        after_data={'quantity_change': str(adj.quantity_change), 'reason': adj.reason},
    )
    return adj
