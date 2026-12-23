import calendar
from datetime import date
from decimal import Decimal
from django.db import DatabaseError
from django.db.models import Sum
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.cash_accounts.models import Account
from apps.ledgers.models import LedgerEntry
from apps.ledgers.serializers import LedgerEntrySerializer
from apps.ledgers.services import get_party_balance
from common.permissions import has_role_permission
from common.utilities import log_audit, quantize_money
from .models import Attendance, SalarySheet, Worker, WorkerAdvance
from .serializers import (
    AttendanceSerializer,
    SalarySheetSerializer,
    WorkerAdvanceSerializer,
    WorkerSerializer,
)
from .services import generate_salary_sheet, give_worker_advance, pay_salary_sheet, recalculate_salary_sheet


class WorkerViewSet(viewsets.ModelViewSet):
    queryset = Worker.objects.all()
    serializer_class = WorkerSerializer
    permission_classes = [has_role_permission('workers')]
    filterset_fields = ['role', 'salary_type', 'status']
    search_fields = ['name', 'phone', 'cnic']

    def perform_create(self, serializer):
        obj = serializer.save(created_by=self.request.user)
        log_audit(self.request.user, 'CREATE', 'Worker', obj.id, after_data={'name': obj.name, 'status': obj.status})

    def perform_update(self, serializer):
        instance = self.get_object()
        before = {'status': instance.status, 'role': instance.role, 'salary_rate': str(instance.salary_rate)}
        obj = serializer.save()
        after = {'status': obj.status, 'role': obj.role, 'salary_rate': str(obj.salary_rate)}
        action_name = 'STATUS_CHANGE' if before['status'] != after['status'] else 'UPDATE'
        log_audit(
            self.request.user,
            action_name,
            'Worker',
            obj.id,
            before_data=before,
            after_data=after,
            description=f"Worker {obj.name} status changed from {before['status']} to {after['status']}"
            if before['status'] != after['status']
            else f"Worker {obj.name} profile updated",
        )

    def destroy(self, request, *args, **kwargs):
        obj = self.get_object()
        obj.soft_delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['get'])
    def ledger(self, request, pk=None):
        worker = self.get_object()
        entries = LedgerEntry.objects.filter(party_type='WORKER', party_id=worker.id).order_by('entry_date', 'id')
        return Response(LedgerEntrySerializer(entries, many=True).data)

    @action(detail=True, methods=['get'])
    def records(self, request, pk=None):
        worker = self.get_object()
        salary_sheets = SalarySheet.objects.select_related('worker', 'account').filter(worker=worker).order_by('-year', '-month', '-id')
        advances = WorkerAdvance.objects.select_related('worker', 'account').filter(worker=worker).order_by('-advance_date', '-id')
        attendance = Attendance.objects.select_related('worker', 'project').filter(worker=worker).order_by('-attendance_date', '-id')
        ledger_entries = LedgerEntry.objects.filter(party_type='WORKER', party_id=worker.id).order_by('-entry_date', '-id')

        total_salaries_paid = quantize_money(
            salary_sheets.filter(status='PAID').aggregate(s=Sum('net_payable'))['s'] or Decimal('0.00')
        )
        total_advances_given = quantize_money(
            advances.aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
        )
        total_advances_recovered = quantize_money(
            advances.aggregate(s=Sum('recovered_amount'))['s'] or Decimal('0.00')
        )
        outstanding_advance = quantize_money(max(Decimal('0.00'), total_advances_given - total_advances_recovered))
        total_overtime_hours = attendance.aggregate(s=Sum('overtime_hours'))['s'] or Decimal('0.00')
        present_days = attendance.filter(status='PRESENT').count()
        half_days = attendance.filter(status='HALF_DAY').count()
        absent_days = attendance.filter(status='ABSENT').count()
        leave_days = attendance.filter(status='LEAVE').count()

        return Response({
            'worker': WorkerSerializer(worker).data,
            'summary': {
                'total_salaries_paid': total_salaries_paid,
                'salary_sheets_count': salary_sheets.count(),
                'total_advances_given': total_advances_given,
                'total_advances_recovered': total_advances_recovered,
                'outstanding_advance': outstanding_advance,
                'present_days': present_days,
                'half_days': half_days,
                'absent_days': absent_days,
                'leave_days': leave_days,
                'total_overtime_hours': total_overtime_hours,
                'ledger_balance': get_party_balance('WORKER', worker.id),
            },
            'salary_sheets': SalarySheetSerializer(salary_sheets, many=True).data,
            'advances': WorkerAdvanceSerializer(advances, many=True).data,
            'attendance': AttendanceSerializer(attendance, many=True).data,
            'ledger': LedgerEntrySerializer(ledger_entries, many=True).data,
        })


class AttendanceViewSet(viewsets.ModelViewSet):
    queryset = Attendance.objects.select_related('worker', 'project').all()
    serializer_class = AttendanceSerializer
    permission_classes = [has_role_permission('workers')]
    filterset_fields = ['worker', 'status', 'attendance_date']

    def get_queryset(self):
        qs = super().get_queryset()
        month = self.request.query_params.get('month')
        year = self.request.query_params.get('year')
        if month:
            qs = qs.filter(attendance_date__month=int(month))
        if year:
            qs = qs.filter(attendance_date__year=int(year))
        return qs

    def create(self, request, *args, **kwargs):
        worker = Worker.objects.filter(pk=request.data.get('worker')).first()
        if not worker:
            return Response({'detail': 'Worker not found.'}, status=status.HTTP_404_NOT_FOUND)
        if worker.status != 'ACTIVE':
            return Response(
                {'detail': f"Cannot mark attendance for inactive worker '{worker.name}'."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        raw_date = request.data.get('attendance_date')
        if not raw_date:
            return Response({'detail': 'attendance_date is required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            att_date = raw_date if isinstance(raw_date, date) else date.fromisoformat(str(raw_date))
        except ValueError:
            return Response({'detail': 'Invalid attendance_date format. Use YYYY-MM-DD.'}, status=status.HTTP_400_BAD_REQUEST)

        # Upsert attendance for (worker, attendance_date)
        obj, created = Attendance.objects.update_or_create(
            worker_id=worker.id,
            attendance_date=att_date,
            defaults={
                'status': request.data.get('status', 'PRESENT'),
                'overtime_hours': request.data.get('overtime_hours') or Decimal('0.00'),
                'project_id': request.data.get('project') or None,
                'notes': request.data.get('notes', ''),
                'created_by': request.user,
            },
        )
        try:
            draft_sheet = (
                SalarySheet.objects.only('id')
                .filter(
                    worker=worker,
                    month=att_date.month,
                    year=att_date.year,
                    status='DRAFT',
                )
                .first()
            )
            if draft_sheet:
                recalculate_salary_sheet(sheet=draft_sheet)
        except DatabaseError:
            # Do not block attendance marking if SalarySheet migrations are still pending in an environment
            pass
        return Response(AttendanceSerializer(obj).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='monthly')
    def monthly(self, request):
        today = date.today()
        try:
            month = int(request.query_params.get('month', today.month))
            year = int(request.query_params.get('year', today.year))
            if not (1 <= month <= 12) or not (1900 <= year <= 2200):
                raise ValueError
        except (TypeError, ValueError):
            return Response({'detail': 'Invalid month or year.'}, status=status.HTTP_400_BAD_REQUEST)

        worker_id = request.query_params.get('worker')
        status_filter = request.query_params.get('status')
        days_in_month = calendar.monthrange(year, month)[1]

        att_qs = Attendance.objects.filter(
            attendance_date__month=month,
            attendance_date__year=year,
        )
        if worker_id:
            att_qs = att_qs.filter(worker_id=worker_id)

        att_by_worker = {}
        for rec in att_qs:
            date_key = rec.attendance_date.isoformat()
            att_by_worker.setdefault(rec.worker_id, {})[date_key] = {
                'id': rec.id,
                'status': rec.status,
                'overtime_hours': rec.overtime_hours,
                'notes': rec.notes,
            }

        workers_qs = Worker.objects.all().order_by('name')
        if worker_id:
            workers_qs = workers_qs.filter(pk=worker_id)
        if status_filter in ('ACTIVE', 'INACTIVE'):
            workers_qs = workers_qs.filter(status=status_filter)

        worker_rows = []
        total_present = 0
        total_half = 0
        total_absent = 0
        total_leave = 0
        total_overtime = Decimal('0.00')

        for w in workers_qs:
            day_map = att_by_worker.get(w.id, {})
            # For INACTIVE workers, only show them if explicitly filtered or if they have records in this month
            if w.status == 'INACTIVE' and not worker_id and status_filter != 'INACTIVE' and not day_map:
                continue

            present = 0
            half = 0
            absent = 0
            leave = 0
            ot = Decimal('0.00')
            for info in day_map.values():
                st = info['status']
                if st == 'PRESENT':
                    present += 1
                elif st == 'HALF_DAY':
                    half += 1
                elif st == 'ABSENT':
                    absent += 1
                elif st == 'LEAVE':
                    leave += 1
                ot += info['overtime_hours'] or Decimal('0.00')

            total_present += present
            total_half += half
            total_absent += absent
            total_leave += leave
            total_overtime += ot

            worker_rows.append({
                'worker_id': w.id,
                'worker_name': w.name,
                'worker_role': w.get_role_display(),
                'worker_status': w.status,
                'days': day_map,
                'summary': {
                    'present_days': present,
                    'half_days': half,
                    'absent_days': absent,
                    'leave_days': leave,
                    'unmarked_days': max(0, days_in_month - len(day_map)),
                    'total_overtime_hours': ot,
                },
            })

        return Response({
            'month': month,
            'year': year,
            'days_in_month': days_in_month,
            'workers': worker_rows,
            'totals': {
                'present_days': total_present,
                'half_days': total_half,
                'absent_days': total_absent,
                'leave_days': total_leave,
                'total_overtime_hours': total_overtime,
            },
        })


class WorkerAdvanceViewSet(viewsets.ModelViewSet):
    queryset = WorkerAdvance.objects.select_related('worker', 'account').all()
    serializer_class = WorkerAdvanceSerializer
    permission_classes = [has_role_permission('workers')]
    filterset_fields = ['worker']
    http_method_names = ['get', 'post', 'head', 'options']

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        adv = give_worker_advance(
            worker=serializer.validated_data['worker'],
            advance_date=serializer.validated_data['advance_date'],
            amount=serializer.validated_data['amount'],
            account=serializer.validated_data['account'],
            installment_amount=serializer.validated_data.get('installment_amount', Decimal('0.00')),
            notes=serializer.validated_data.get('notes', ''),
            user=request.user,
        )
        return Response(self.get_serializer(adv).data, status=status.HTTP_201_CREATED)


class SalarySheetViewSet(viewsets.ModelViewSet):
    queryset = SalarySheet.objects.select_related('worker', 'account').all()
    serializer_class = SalarySheetSerializer
    permission_classes = [has_role_permission('workers')]
    filterset_fields = ['worker', 'month', 'year', 'status']
    http_method_names = ['get', 'post', 'head', 'options']

    @action(detail=False, methods=['post'])
    def generate(self, request):
        month = int(request.data['month'])
        year = int(request.data['year'])
        worker_id = request.data.get('worker')
        if worker_id:
            target = Worker.objects.filter(pk=worker_id).first()
            if not target:
                return Response({'detail': 'Worker not found.'}, status=status.HTTP_404_NOT_FOUND)
            if target.status != 'ACTIVE':
                return Response(
                    {'detail': f"Cannot generate salary sheet for inactive worker '{target.name}'."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            workers = [target]
        else:
            workers = Worker.objects.filter(status='ACTIVE')

        created_sheets = []
        for w in workers:
            if SalarySheet.objects.filter(worker=w, month=month, year=year).exists():
                continue
            sheet = generate_salary_sheet(
                worker=w,
                month=month,
                year=year,
                bonus=request.data.get('bonus', Decimal('0.00')),
                other_deduction=request.data.get('other_deduction', Decimal('0.00')),
                manual_advance_recovery=request.data.get('advance_recovery'),
                user=request.user,
            )
            created_sheets.append(sheet)
        return Response(SalarySheetSerializer(created_sheets, many=True).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def recalculate(self, request, pk=None):
        sheet = recalculate_salary_sheet(sheet=self.get_object())
        return Response(SalarySheetSerializer(sheet).data)

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        sheet = self.get_object()
        if sheet.status != 'DRAFT':
            return Response({'detail': 'Only DRAFT sheets can be approved.'}, status=status.HTTP_400_BAD_REQUEST)
        sheet.status = 'APPROVED'
        sheet.save(update_fields=['status', 'updated_at'])
        return Response(SalarySheetSerializer(sheet).data)

    @action(detail=True, methods=['post'])
    def pay(self, request, pk=None):
        sheet = self.get_object()
        account = Account.objects.get(pk=request.data['account'])
        p_date = date.fromisoformat(request.data['paid_date']) if request.data.get('paid_date') else date.today()
        sheet = pay_salary_sheet(sheet=sheet, account=account, paid_date=p_date, user=request.user)
        return Response(SalarySheetSerializer(sheet).data)
