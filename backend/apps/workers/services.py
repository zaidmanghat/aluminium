import calendar
from datetime import date
from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import DatabaseError, transaction

from apps.cash_accounts.services import record_account_transaction
from apps.finance.models import Expense
from apps.ledgers.services import post_ledger_entry
from apps.settings_app.models import ExpenseCategory
from common.utilities import log_audit, quantize_money
from .models import Attendance, SalarySheet, Worker, WorkerAdvance


def get_worker_outstanding_advance(worker: Worker) -> Decimal:
    total = Decimal('0.00')
    for adv in WorkerAdvance.objects.filter(worker=worker):
        rem = adv.amount - adv.recovered_amount
        if rem > Decimal('0.00'):
            total += rem
    return quantize_money(total)


@transaction.atomic
def give_worker_advance(*, worker: Worker, advance_date: date, amount, account, installment_amount=Decimal('0.00'), notes='', user=None) -> WorkerAdvance:
    if worker.status != 'ACTIVE':
        raise ValidationError(f"Cannot issue a new advance to inactive worker '{worker.name}'.")
    amt = quantize_money(amount)
    if amt <= Decimal('0.00'):
        raise ValidationError('Advance amount must be greater than zero.')

    adv = WorkerAdvance.objects.create(
        worker=worker,
        advance_date=advance_date,
        amount=amt,
        installment_amount=quantize_money(installment_amount),
        account=account,
        notes=notes,
        created_by=user,
    )

    record_account_transaction(
        account=account,
        transaction_type='OUT',
        amount=amt,
        transaction_date=advance_date,
        reference_type='WORKER_ADVANCE',
        reference_id=str(adv.id),
        reference_number=f"ADV-{adv.id}",
        description=f"Advance / Loan to worker {worker.name}. {notes}".strip(),
        user=user,
    )

    post_ledger_entry(
        party_type='WORKER',
        party_id=worker.id,
        entry_date=advance_date,
        reference_type='WORKER_ADVANCE',
        reference_id=str(adv.id),
        reference_number=f"ADV-{adv.id}",
        description=f"Advance / Loan paid to {worker.name}",
        debit=amt,
        credit=Decimal('0.00'),
        user=user,
    )

    log_audit(user, 'WORKER_ADVANCE', 'Worker', worker.id, after_data={'amount': str(amt)})

    # If a DRAFT salary sheet already exists for this advance's month/year, recalculate it so the advance is reflected
    try:
        draft_sheet = (
            SalarySheet.objects.only('id')
            .filter(
                worker=worker,
                month=advance_date.month,
                year=advance_date.year,
                status='DRAFT',
            )
            .first()
        )
        if draft_sheet:
            recalculate_salary_sheet(sheet=draft_sheet)
    except DatabaseError:
        pass

    return adv


def _compute_salary_components(
    *,
    worker: Worker,
    month: int,
    year: int,
    bonus=Decimal('0.00'),
    other_deduction=Decimal('0.00'),
    manual_advance_recovery=None,
    piece_or_project_earned=None,
) -> dict:
    total_working_days = calendar.monthrange(year, month)[1]
    atts = list(Attendance.objects.filter(worker=worker, attendance_date__month=month, attendance_date__year=year))
    present_days = Decimal('0.0')
    absent_days = Decimal('0.0')
    leave_days = Decimal('0.0')
    overtime_hours = Decimal('0.00')

    for a in atts:
        if a.status == 'PRESENT':
            present_days += Decimal('1.0')
        elif a.status == 'HALF_DAY':
            present_days += Decimal('0.5')
            absent_days += Decimal('0.5')
        elif a.status == 'ABSENT':
            absent_days += Decimal('1.0')
        elif a.status == 'LEAVE':
            leave_days += Decimal('1.0')
        overtime_hours += a.overtime_hours

    basic_salary = quantize_money(worker.salary_rate)
    absent_deduction = Decimal('0.00')

    if worker.salary_type == 'MONTHLY':
        daily_rate = basic_salary / Decimal('30')
        absent_deduction = quantize_money(absent_days * daily_rate)
        earned_salary = quantize_money(max(Decimal('0.00'), basic_salary - absent_deduction))
    elif worker.salary_type == 'DAILY':
        earned_salary = quantize_money(present_days * basic_salary)
    else:
        earned_salary = quantize_money(piece_or_project_earned if piece_or_project_earned is not None else basic_salary)

    ot_rate = worker.overtime_hourly_rate if worker.overtime_hourly_rate > 0 else quantize_money(basic_salary / Decimal('240'))
    overtime_amount = quantize_money(overtime_hours * ot_rate)
    bonus_val = quantize_money(bonus)
    other_ded_val = quantize_money(other_deduction)

    gross_salary = quantize_money(earned_salary + overtime_amount + bonus_val)
    payable_before_advance = quantize_money(max(Decimal('0.00'), gross_salary - other_ded_val))

    # Automatic advance recovery capped by outstanding advance & payable amount
    outstanding_adv = get_worker_outstanding_advance(worker)
    if manual_advance_recovery is not None:
        adv_recovery = min(quantize_money(manual_advance_recovery), outstanding_adv, payable_before_advance)
    else:
        installment_sum = sum(
            (adv.installment_amount if adv.installment_amount > 0 else adv.outstanding_amount)
            for adv in WorkerAdvance.objects.filter(worker=worker)
            if adv.outstanding_amount > 0
        )
        adv_recovery = min(quantize_money(installment_sum), outstanding_adv, payable_before_advance)

    adv_recovery = quantize_money(adv_recovery)
    net_payable = quantize_money(max(Decimal('0.00'), payable_before_advance - adv_recovery))

    return {
        'total_working_days': total_working_days,
        'present_days': present_days,
        'absent_days': absent_days,
        'leave_days': leave_days,
        'overtime_hours': overtime_hours,
        'basic_salary': basic_salary,
        'earned_salary': earned_salary,
        'overtime_amount': overtime_amount,
        'bonus': bonus_val,
        'gross_salary': gross_salary,
        'absent_deduction': absent_deduction,
        'other_deduction': other_ded_val,
        'total_advance': outstanding_adv,
        'advance_recovery': adv_recovery,
        'net_payable': net_payable,
    }


@transaction.atomic
def recalculate_salary_sheet(*, sheet: SalarySheet, bonus=None, other_deduction=None, manual_advance_recovery=None) -> SalarySheet:
    locked = SalarySheet.objects.select_for_update(of=('self',)).select_related('worker').get(pk=sheet.pk)
    if locked.status != 'DRAFT':
        raise ValidationError('Only DRAFT salary sheets can be recalculated.')

    comps = _compute_salary_components(
        worker=locked.worker,
        month=locked.month,
        year=locked.year,
        bonus=locked.bonus if bonus is None else bonus,
        other_deduction=locked.other_deduction if other_deduction is None else other_deduction,
        manual_advance_recovery=manual_advance_recovery,
    )
    for field, value in comps.items():
        setattr(locked, field, value)
    locked.save()
    return locked


@transaction.atomic
def generate_salary_sheet(
    *,
    worker: Worker,
    month: int,
    year: int,
    bonus=Decimal('0.00'),
    other_deduction=Decimal('0.00'),
    manual_advance_recovery=None,
    piece_or_project_earned=None,
    user=None,
) -> SalarySheet:
    if worker.status != 'ACTIVE':
        raise ValidationError(f"Cannot generate salary sheet for inactive worker '{worker.name}'.")
    if SalarySheet.objects.filter(worker=worker, month=month, year=year).exists():
        raise ValidationError(f"Salary sheet for {worker.name} ({month:02d}/{year}) already exists.")

    comps = _compute_salary_components(
        worker=worker,
        month=month,
        year=year,
        bonus=bonus,
        other_deduction=other_deduction,
        manual_advance_recovery=manual_advance_recovery,
        piece_or_project_earned=piece_or_project_earned,
    )

    sheet = SalarySheet.objects.create(
        worker=worker,
        month=month,
        year=year,
        status='DRAFT',
        created_by=user,
        **comps,
    )
    return sheet


@transaction.atomic
def pay_salary_sheet(*, sheet: SalarySheet, account, paid_date: date = None, user=None) -> SalarySheet:
    locked = SalarySheet.objects.select_for_update(of=('self',)).select_related('worker').get(pk=sheet.pk)
    if locked.status == 'PAID':
        raise ValidationError('This salary sheet is already paid.')

    p_date = paid_date or date.today()
    ref_num = f"SAL-{locked.year}{locked.month:02d}-{locked.worker_id}"

    # 1. Credit Worker Ledger for earned gross salary
    gross_earned = quantize_money(locked.earned_salary + locked.overtime_amount + locked.bonus - locked.other_deduction)
    post_ledger_entry(
        party_type='WORKER',
        party_id=locked.worker_id,
        entry_date=p_date,
        reference_type='SALARY_ACCRUAL',
        reference_id=str(locked.id),
        reference_number=ref_num,
        description=f"Salary earned for {locked.month:02d}/{locked.year}",
        debit=Decimal('0.00'),
        credit=gross_earned,
        user=user,
    )

    # 2. Recover advance across open WorkerAdvance entries FIFO
    remaining_to_recover = locked.advance_recovery
    if remaining_to_recover > Decimal('0.00'):
        for adv in WorkerAdvance.objects.select_for_update().filter(worker=locked.worker).order_by('advance_date', 'id'):
            avail = adv.amount - adv.recovered_amount
            if avail <= Decimal('0.00'):
                continue
            take = min(avail, remaining_to_recover)
            adv.recovered_amount = quantize_money(adv.recovered_amount + take)
            adv.save(update_fields=['recovered_amount', 'updated_at'])
            remaining_to_recover = quantize_money(remaining_to_recover - take)
            if remaining_to_recover <= Decimal('0.00'):
                break

    # 3. Disburse net_payable cash/bank + Expense + Worker Ledger Debit
    if locked.net_payable > Decimal('0.00'):
        record_account_transaction(
            account=account,
            transaction_type='OUT',
            amount=locked.net_payable,
            transaction_date=p_date,
            reference_type='SALARY_PAYMENT',
            reference_id=str(locked.id),
            reference_number=ref_num,
            description=f"Salary paid to {locked.worker.name} ({locked.month:02d}/{locked.year})",
            user=user,
        )
        post_ledger_entry(
            party_type='WORKER',
            party_id=locked.worker_id,
            entry_date=p_date,
            reference_type='SALARY_PAYMENT',
            reference_id=str(locked.id),
            reference_number=ref_num,
            description=f"Net salary disbursed ({locked.month:02d}/{locked.year})",
            debit=locked.net_payable,
            credit=Decimal('0.00'),
            user=user,
        )

    # 4. Record Salary Expense (gross earned = true labour cost for P&L, even if partially offset by prior advance)
    sal_cat, _ = ExpenseCategory.objects.get_or_create(
        name='Salaries', defaults={'is_system': True, 'description': 'Worker & staff salaries'}
    )
    Expense.objects.create(
        expense_date=p_date,
        category=sal_cat,
        amount=gross_earned,
        paid_to=locked.worker.name,
        payment_method='CASH' if account.account_type == 'CASH' else 'BANK',
        account=account,
        reference=ref_num,
        notes=f"Salary {locked.month:02d}/{locked.year} (Net Paid: {locked.net_payable}, Advance Recovered: {locked.advance_recovery})",
        affects_pnl=True,
        source_type='SALARY_PAYMENT',
        source_id=str(locked.id),
        created_by=user,
    )

    locked.status = 'PAID'
    locked.paid_date = p_date
    locked.account = account
    locked.save(update_fields=['status', 'paid_date', 'account', 'updated_at'])

    log_audit(user, 'PAY_SALARY', 'SalarySheet', locked.id, after_data={'net_payable': str(locked.net_payable), 'advance_recovery': str(locked.advance_recovery)})
    return locked
