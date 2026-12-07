from datetime import date
from decimal import Decimal
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.cash_accounts.models import Account
from apps.ledgers.models import LedgerEntry
from apps.ledgers.serializers import LedgerEntrySerializer
from common.permissions import has_role_permission
from .models import Attendance, SalarySheet, Worker, WorkerAdvance
from .serializers import (
    AttendanceSerializer,
    SalarySheetSerializer,
    WorkerAdvanceSerializer,
    WorkerSerializer,
)
from .services import generate_salary_sheet, give_worker_advance, pay_salary_sheet


class WorkerViewSet(viewsets.ModelViewSet):
    queryset = Worker.objects.all()
    serializer_class = WorkerSerializer
    permission_classes = [has_role_permission('workers')]
    filterset_fields = ['role', 'salary_type', 'status']
    search_fields = ['name', 'phone', 'cnic']

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def destroy(self, request, *args, **kwargs):
        obj = self.get_object()
        obj.soft_delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['get'])
    def ledger(self, request, pk=None):
        worker = self.get_object()
        entries = LedgerEntry.objects.filter(party_type='WORKER', party_id=worker.id).order_by('entry_date', 'id')
        return Response(LedgerEntrySerializer(entries, many=True).data)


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
        # Upsert attendance for (worker, attendance_date)
        obj, created = Attendance.objects.update_or_create(
            worker_id=request.data['worker'],
            attendance_date=request.data['attendance_date'],
            defaults={
                'status': request.data.get('status', 'PRESENT'),
                'overtime_hours': request.data.get('overtime_hours', Decimal('0.00')),
                'project_id': request.data.get('project') or None,
                'notes': request.data.get('notes', ''),
                'created_by': request.user,
            },
        )
        return Response(AttendanceSerializer(obj).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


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
        workers = Worker.objects.filter(pk=worker_id) if worker_id else Worker.objects.filter(status='ACTIVE')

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
