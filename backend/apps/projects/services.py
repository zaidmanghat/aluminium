from datetime import date
from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Sum

from apps.inventory.services import update_material_stock
from apps.settings_app.models import DocumentSequence
from common.utilities import log_audit, quantize_money, quantize_qty
from .models import Project, ProjectItem, ProjectMaterialConsumption, Quotation, QuotationItem


@transaction.atomic
def create_quotation(*, validated_data, items_data, user) -> Quotation:
    if not items_data:
        raise ValidationError('At least one quotation item is required.')
    q_date = validated_data['quotation_date']
    q_num = DocumentSequence.next_number('QUOTATION', doc_date=q_date)

    subtotal = Decimal('0.00')
    prepared = []
    for item in items_data:
        qty = quantize_money(item.get('quantity', 1))
        rate = quantize_money(item.get('unit_rate', 0))
        amt = quantize_money(qty * rate)
        subtotal += amt
        prepared.append({
            'item_type': item['item_type'],
            'width': quantize_money(item.get('width', 0)),
            'height': quantize_money(item.get('height', 0)),
            'quantity': qty,
            'colour': item.get('colour', ''),
            'glass_type': item.get('glass_type', ''),
            'unit_rate': rate,
            'total_amount': amt,
        })

    discount = quantize_money(validated_data.get('discount', Decimal('0.00')))
    total = quantize_money(max(Decimal('0.00'), subtotal - discount))

    quotation = Quotation.objects.create(
        quotation_number=q_num,
        subtotal=quantize_money(subtotal),
        discount=discount,
        total_amount=total,
        created_by=user,
        **{k: v for k, v in validated_data.items() if k not in ('discount',)},
    )
    for row in prepared:
        QuotationItem.objects.create(quotation=quotation, **row)

    log_audit(user, 'CREATE', 'Quotation', quotation.id, after_data={'quotation_number': q_num, 'total': str(total)})
    return quotation


@transaction.atomic
def update_quotation(*, quotation: Quotation, validated_data, items_data=None, user=None) -> Quotation:
    locked = Quotation.objects.select_for_update().get(pk=quotation.pk)
    if locked.status == 'CONVERTED':
        raise ValidationError('Converted quotations cannot be modified.')

    for field in ('client', 'quotation_date', 'valid_until', 'project_type', 'site_address', 'terms', 'notes', 'status'):
        if field in validated_data:
            setattr(locked, field, validated_data[field])

    if items_data is not None:
        if not items_data:
            raise ValidationError('At least one quotation item is required.')
        locked.items.all().delete()
        subtotal = Decimal('0.00')
        for item in items_data:
            qty = quantize_money(item.get('quantity', 1))
            rate = quantize_money(item.get('unit_rate', 0))
            amt = quantize_money(qty * rate)
            subtotal += amt
            QuotationItem.objects.create(
                quotation=locked,
                item_type=item['item_type'],
                width=quantize_money(item.get('width', 0)),
                height=quantize_money(item.get('height', 0)),
                quantity=qty,
                colour=item.get('colour', ''),
                glass_type=item.get('glass_type', ''),
                unit_rate=rate,
                total_amount=amt,
            )
        locked.subtotal = quantize_money(subtotal)

    discount = quantize_money(validated_data.get('discount', locked.discount))
    locked.discount = discount
    locked.total_amount = quantize_money(max(Decimal('0.00'), locked.subtotal - discount))
    locked.save()

    log_audit(user, 'UPDATE', 'Quotation', locked.id, after_data={'quotation_number': locked.quotation_number, 'total': str(locked.total_amount)})
    return locked


@transaction.atomic
def convert_quotation_to_project(*, quotation: Quotation, user) -> Project:
    locked = Quotation.objects.select_for_update().get(pk=quotation.pk)
    if locked.status == 'CONVERTED' or hasattr(locked, 'project') and Project.objects.filter(quotation=locked).exists():
        raise ValidationError('This quotation has already been converted into a project.')

    job_num = DocumentSequence.next_number('PROJECT', doc_date=date.today())
    project = Project.objects.create(
        job_number=job_num,
        client=locked.client,
        quotation=locked,
        title=f"Job from {locked.quotation_number}",
        project_type=locked.project_type if locked.project_type in ('NEW_INSTALLATION', 'REPAIR', 'REPLACEMENT') else 'NEW_INSTALLATION',
        site_address=locked.site_address or locked.client.address,
        start_date=date.today(),
        status='APPROVED',
        estimated_revenue=locked.total_amount,
        notes=locked.notes,
        created_by=user,
    )
    for qi in locked.items.all():
        ProjectItem.objects.create(
            project=project,
            item_type=qi.item_type,
            width=qi.width,
            height=qi.height,
            quantity=qi.quantity,
            colour=qi.colour,
            glass_type=qi.glass_type,
            rate=qi.unit_rate,
            total_amount=qi.total_amount,
        )

    locked.status = 'CONVERTED'
    locked.save(update_fields=['status', 'updated_at'])

    # Note: Converting a quotation creates NO financial transactions (no ledger/invoice duplication).
    log_audit(user, 'CONVERT_TO_PROJECT', 'Quotation', locked.id, after_data={'project_job': job_num})
    return project


@transaction.atomic
def create_project(*, validated_data, items_data, user) -> Project:
    job_num = DocumentSequence.next_number('PROJECT', doc_date=validated_data.get('start_date') or date.today())
    est_rev = Decimal('0.00')
    prepared = []
    for item in items_data or []:
        qty = quantize_money(item.get('quantity', 1))
        rate = quantize_money(item.get('rate', 0))
        amt = quantize_money(qty * rate)
        est_rev += amt
        prepared.append({
            'item_type': item['item_type'],
            'width': quantize_money(item.get('width', 0)),
            'height': quantize_money(item.get('height', 0)),
            'quantity': qty,
            'colour': item.get('colour', ''),
            'glass_type': item.get('glass_type', ''),
            'rate': rate,
            'total_amount': amt,
        })

    if not validated_data.get('estimated_revenue'):
        validated_data['estimated_revenue'] = quantize_money(est_rev)

    project = Project.objects.create(job_number=job_num, created_by=user, **validated_data)
    for row in prepared:
        ProjectItem.objects.create(project=project, **row)

    log_audit(user, 'CREATE', 'Project', project.id, after_data={'job_number': job_num})
    return project


@transaction.atomic
def consume_project_material(*, project: Project, material, quantity, consumption_date: date, is_wastage=False, notes='', user=None) -> ProjectMaterialConsumption:
    qty = quantize_qty(quantity)
    if qty <= Decimal('0.000'):
        raise ValidationError('Consumption quantity must be greater than zero.')

    unit_cost = material.average_cost if material.average_cost > 0 else material.default_purchase_price
    total_cost = quantize_money(qty * unit_cost)

    movement_type = 'WASTAGE' if is_wastage else 'PROJECT_CONSUMPTION'
    update_material_stock(
        material=material,
        quantity_change=-qty,
        movement_type=movement_type,
        movement_date=consumption_date,
        unit_cost=unit_cost,
        reference_type='PROJECT',
        reference_id=str(project.id),
        reference_number=project.job_number,
        notes=f"Project {project.job_number}: {notes}".strip(),
        user=user,
    )

    consumption = ProjectMaterialConsumption.objects.create(
        project=project,
        material=material,
        consumption_date=consumption_date,
        quantity=qty,
        unit_cost=unit_cost,
        total_cost=total_cost,
        is_wastage=is_wastage,
        notes=notes,
        created_by=user,
    )

    if is_wastage:
        project.wastage_cost = quantize_money(project.wastage_cost + total_cost)
        project.save(update_fields=['wastage_cost', 'updated_at'])

    return consumption


def get_project_profitability(project: Project) -> dict:
    from apps.invoices.models import Invoice
    from apps.finance.models import Expense

    material_cost = (
        project.material_consumptions.aggregate(s=Sum('total_cost'))['s'] or Decimal('0.00')
    )
    linked_expenses = (
        Expense.objects.filter(project=project, affects_pnl=True).aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
    )
    invoiced_revenue = (
        Invoice.objects.filter(project=project, status__in=['UNPAID', 'PARTIALLY_PAID', 'PAID'])
        .aggregate(s=Sum('grand_total'))['s'] or Decimal('0.00')
    )
    revenue = invoiced_revenue if invoiced_revenue > 0 else project.estimated_revenue

    total_cost = quantize_money(
        material_cost
        + project.labour_cost
        + project.transport_cost
        + project.installation_cost
        + project.other_cost
        + linked_expenses
    )
    profit = quantize_money(revenue - total_cost)
    margin_pct = quantize_money((profit / revenue) * Decimal('100')) if revenue > 0 else Decimal('0.00')

    return {
        'project_id': project.id,
        'job_number': project.job_number,
        'invoiced_revenue': quantize_money(invoiced_revenue),
        'estimated_revenue': quantize_money(project.estimated_revenue),
        'effective_revenue': quantize_money(revenue),
        'material_cost': quantize_money(material_cost),
        'labour_cost': quantize_money(project.labour_cost),
        'transport_cost': quantize_money(project.transport_cost),
        'installation_cost': quantize_money(project.installation_cost),
        'other_cost': quantize_money(project.other_cost),
        'linked_expenses': quantize_money(linked_expenses),
        'wastage_cost': quantize_money(project.wastage_cost),
        'total_project_cost': total_cost,
        'project_profit': profit,
        'profit_margin_pct': margin_pct,
    }
