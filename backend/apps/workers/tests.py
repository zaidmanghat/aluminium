from datetime import date
from decimal import Decimal
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.cash_accounts.models import Account
from apps.finance.models import Expense
from apps.workers.models import WorkerAdvance

User = get_user_model()


class Phase5WorkersPayrollTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            email='admin5@test.pk', full_name='Admin', password='StrongPassword123!', role='ADMIN'
        )
        res = self.client.post('/api/v1/auth/login/', {'email': 'admin5@test.pk', 'password': 'StrongPassword123!'})
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        self.account = self.client.post('/api/v1/accounts/', {
            'name': 'Payroll Cash', 'account_type': 'CASH', 'opening_balance': '300000.00'
        }).data['id']

    def test_worker_attendance_advance_recovery_and_salary_payment(self):
        # 1. Create worker (Monthly salary 60,000 -> 2,000/day)
        w = self.client.post('/api/v1/workers/', {
            'name': 'Ustad Aslam',
            'phone': '03012223333',
            'role': 'FABRICATOR',
            'joining_date': '2025-01-01',
            'salary_type': 'MONTHLY',
            'salary_rate': '60000.00',
            'overtime_hourly_rate': '500.00',
        }).data

        # 2. Give advance of 10,000 with 5,000 installment
        adv = self.client.post('/api/v1/workers/advances/', {
            'worker': w['id'],
            'advance_date': '2026-11-05',
            'amount': '10000.00',
            'installment_amount': '5000.00',
            'account': self.account,
            'notes': 'Home emergency',
        })
        self.assertEqual(adv.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Account.objects.get(pk=self.account).current_balance, Decimal('290000.00'))

        # 3. Mark 1 Absent day + 4 overtime hours in Nov 2026
        self.client.post('/api/v1/workers/attendance/', {
            'worker': w['id'], 'attendance_date': '2026-11-10', 'status': 'ABSENT', 'overtime_hours': '0.00'
        })
        self.client.post('/api/v1/workers/attendance/', {
            'worker': w['id'], 'attendance_date': '2026-11-11', 'status': 'PRESENT', 'overtime_hours': '4.00'
        })

        # 4. Generate Salary Sheet for 11/2026
        # Basic 60,000 - 1 absent (2,000) = 58,000 earned + 4*500 (2,000 OT) = 60,000 gross
        # Advance recovery = 5,000 -> Net Payable = 55,000
        gen = self.client.post('/api/v1/workers/salaries/generate/', {'worker': w['id'], 'month': 11, 'year': 2026})
        self.assertEqual(gen.status_code, status.HTTP_201_CREATED)
        sheet = gen.data[0]
        self.assertEqual(sheet['total_working_days'], 30)
        self.assertEqual(Decimal(str(sheet['leave_days'])), Decimal('0.0'))
        self.assertEqual(Decimal(str(sheet['earned_salary'])), Decimal('58000.00'))
        self.assertEqual(Decimal(str(sheet['overtime_amount'])), Decimal('2000.00'))
        self.assertEqual(Decimal(str(sheet['gross_salary'])), Decimal('60000.00'))
        self.assertEqual(Decimal(str(sheet['total_advance'])), Decimal('10000.00'))
        self.assertEqual(Decimal(str(sheet['advance_recovery'])), Decimal('5000.00'))
        self.assertEqual(Decimal(str(sheet['remaining_advance'])), Decimal('5000.00'))
        self.assertEqual(Decimal(str(sheet['net_payable'])), Decimal('55000.00'))

        # If another advance (3,000, installment 3,000) is issued while sheet is DRAFT, sheet auto-recalculates
        adv2 = self.client.post('/api/v1/workers/advances/', {
            'worker': w['id'],
            'advance_date': '2026-11-20',
            'amount': '3000.00',
            'installment_amount': '3000.00',
            'account': self.account,
            'notes': 'Mid-month advance',
        })
        self.assertEqual(adv2.status_code, status.HTTP_201_CREATED)
        refreshed = self.client.get(f"/api/v1/workers/salaries/{sheet['id']}/").data
        self.assertEqual(Decimal(str(refreshed['total_advance'])), Decimal('13000.00'))
        self.assertEqual(Decimal(str(refreshed['advance_recovery'])), Decimal('8000.00'))
        self.assertEqual(Decimal(str(refreshed['remaining_advance'])), Decimal('5000.00'))
        self.assertEqual(Decimal(str(refreshed['net_payable'])), Decimal('52000.00'))

        # 5. Pay Salary Sheet
        pay = self.client.post(f"/api/v1/workers/salaries/{sheet['id']}/pay/", {
            'account': self.account, 'paid_date': '2026-11-30'
        })
        self.assertEqual(pay.status_code, status.HTTP_200_OK)
        self.assertEqual(pay.data['status'], 'PAID')

        # Cash account = 300,000 - 10,000 - 3,000 - 52,000 = 235,000
        self.assertEqual(Account.objects.get(pk=self.account).current_balance, Decimal('235000.00'))
        # First advance (10,000) had 8,000 recovered FIFO (2,000 remaining)
        adv_obj = WorkerAdvance.objects.get(pk=adv.data['id'])
        self.assertEqual(adv_obj.recovered_amount, Decimal('8000.00'))
        # Salary expense created
        self.assertEqual(Expense.objects.filter(source_type='SALARY_PAYMENT', source_id=str(sheet['id'])).count(), 1)

    def test_inactive_worker_stops_payroll_and_preserves_records(self):
        # 1. Create worker & record historical advance + attendance + paid salary
        w = self.client.post('/api/v1/workers/', {
            'name': 'Former Worker Ali',
            'phone': '03015556666',
            'role': 'FITTER',
            'joining_date': '2025-01-01',
            'salary_type': 'DAILY',
            'salary_rate': '2000.00',
        }).data

        adv = self.client.post('/api/v1/workers/advances/', {
            'worker': w['id'],
            'advance_date': '2026-10-05',
            'amount': '4000.00',
            'installment_amount': '2000.00',
            'account': self.account,
        })
        self.assertEqual(adv.status_code, status.HTTP_201_CREATED)

        self.client.post('/api/v1/workers/attendance/', {
            'worker': w['id'], 'attendance_date': '2026-10-10', 'status': 'PRESENT', 'overtime_hours': '0.00'
        })
        self.client.post('/api/v1/workers/attendance/', {
            'worker': w['id'], 'attendance_date': '2026-10-11', 'status': 'PRESENT', 'overtime_hours': '0.00'
        })
        gen = self.client.post('/api/v1/workers/salaries/generate/', {'worker': w['id'], 'month': 10, 'year': 2026})
        self.assertEqual(gen.status_code, status.HTTP_201_CREATED)
        sheet = gen.data[0]
        pay = self.client.post(f"/api/v1/workers/salaries/{sheet['id']}/pay/", {
            'account': self.account, 'paid_date': '2026-10-31'
        })
        self.assertEqual(pay.status_code, status.HTTP_200_OK)

        # 2. Mark worker as INACTIVE
        upd = self.client.patch(f"/api/v1/workers/{w['id']}/", {'status': 'INACTIVE'}, format='json')
        self.assertEqual(upd.status_code, status.HTTP_200_OK)
        self.assertEqual(upd.data['status'], 'INACTIVE')

        # 3. Attendance, new advance, and new salary generation must all be blocked
        att_blocked = self.client.post('/api/v1/workers/attendance/', {
            'worker': w['id'], 'attendance_date': '2026-11-01', 'status': 'PRESENT'
        })
        self.assertEqual(att_blocked.status_code, status.HTTP_400_BAD_REQUEST)

        adv_blocked = self.client.post('/api/v1/workers/advances/', {
            'worker': w['id'], 'advance_date': '2026-11-01', 'amount': '1000.00', 'account': self.account
        })
        self.assertEqual(adv_blocked.status_code, status.HTTP_400_BAD_REQUEST)

        sal_single_blocked = self.client.post('/api/v1/workers/salaries/generate/', {
            'worker': w['id'], 'month': 11, 'year': 2026
        })
        self.assertEqual(sal_single_blocked.status_code, status.HTTP_400_BAD_REQUEST)

        sal_bulk = self.client.post('/api/v1/workers/salaries/generate/', {'month': 11, 'year': 2026})
        self.assertEqual(sal_bulk.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(sal_bulk.data), 0)

        # 4. Complete historical records must still be preserved & accessible
        rec = self.client.get(f"/api/v1/workers/{w['id']}/records/")
        self.assertEqual(rec.status_code, status.HTTP_200_OK)
        self.assertEqual(rec.data['worker']['status'], 'INACTIVE')
        self.assertEqual(len(rec.data['salary_sheets']), 1)
        self.assertEqual(len(rec.data['advances']), 1)
        self.assertEqual(len(rec.data['attendance']), 2)
        self.assertGreaterEqual(len(rec.data['ledger']), 3)
        self.assertEqual(Decimal(str(rec.data['summary']['total_salaries_paid'])), Decimal('2000.00'))
        self.assertEqual(Decimal(str(rec.data['summary']['outstanding_advance'])), Decimal('2000.00'))

        # Filter workers list by status=INACTIVE
        inactive_list = self.client.get('/api/v1/workers/?status=INACTIVE')
        self.assertEqual(inactive_list.status_code, status.HTTP_200_OK)
        self.assertEqual(inactive_list.data['count'], 1)
        self.assertEqual(inactive_list.data['results'][0]['id'], w['id'])

    def test_monthly_attendance_sheet_and_individual_worker_totals(self):
        w1 = self.client.post('/api/v1/workers/', {
            'name': 'Monthly Worker One',
            'phone': '03018881111',
            'role': 'FABRICATOR',
            'joining_date': '2025-01-01',
            'salary_type': 'MONTHLY',
            'salary_rate': '45000.00',
        }).data
        w2 = self.client.post('/api/v1/workers/', {
            'name': 'Monthly Worker Two',
            'phone': '03018882222',
            'role': 'HELPER',
            'joining_date': '2025-01-01',
            'salary_type': 'DAILY',
            'salary_rate': '1500.00',
        }).data

        # Mark w1: 2 PRESENT, 1 ABSENT, 1 LEAVE, 1 HALF_DAY
        self.client.post('/api/v1/workers/attendance/', {'worker': w1['id'], 'attendance_date': '2026-12-01', 'status': 'PRESENT', 'overtime_hours': '2.00'})
        self.client.post('/api/v1/workers/attendance/', {'worker': w1['id'], 'attendance_date': '2026-12-02', 'status': 'PRESENT', 'overtime_hours': '1.50'})
        self.client.post('/api/v1/workers/attendance/', {'worker': w1['id'], 'attendance_date': '2026-12-03', 'status': 'ABSENT'})
        self.client.post('/api/v1/workers/attendance/', {'worker': w1['id'], 'attendance_date': '2026-12-04', 'status': 'LEAVE'})
        self.client.post('/api/v1/workers/attendance/', {'worker': w1['id'], 'attendance_date': '2026-12-05', 'status': 'HALF_DAY'})
        # Mark w2: 1 PRESENT
        self.client.post('/api/v1/workers/attendance/', {'worker': w2['id'], 'attendance_date': '2026-12-01', 'status': 'PRESENT'})

        res = self.client.get('/api/v1/workers/attendance/monthly/?month=12&year=2026')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['days_in_month'], 31)
        self.assertEqual(len(res.data['workers']), 2)
        self.assertEqual(res.data['totals']['present_days'], 3)
        self.assertEqual(res.data['totals']['absent_days'], 1)
        self.assertEqual(res.data['totals']['leave_days'], 1)
        self.assertEqual(res.data['totals']['half_days'], 1)

        # Individual worker filter
        single = self.client.get(f"/api/v1/workers/attendance/monthly/?month=12&year=2026&worker={w1['id']}")
        self.assertEqual(single.status_code, status.HTTP_200_OK)
        self.assertEqual(len(single.data['workers']), 1)
        w1_sum = single.data['workers'][0]['summary']
        self.assertEqual(w1_sum['present_days'], 2)
        self.assertEqual(w1_sum['absent_days'], 1)
        self.assertEqual(w1_sum['leave_days'], 1)
        self.assertEqual(w1_sum['half_days'], 1)
        self.assertEqual(Decimal(str(w1_sum['total_overtime_hours'])), Decimal('3.50'))
