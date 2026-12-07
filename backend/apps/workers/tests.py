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
        self.assertEqual(Decimal(str(sheet['earned_salary'])), Decimal('58000.00'))
        self.assertEqual(Decimal(str(sheet['overtime_amount'])), Decimal('2000.00'))
        self.assertEqual(Decimal(str(sheet['advance_recovery'])), Decimal('5000.00'))
        self.assertEqual(Decimal(str(sheet['net_payable'])), Decimal('55000.00'))

        # 5. Pay Salary Sheet
        pay = self.client.post(f"/api/v1/workers/salaries/{sheet['id']}/pay/", {
            'account': self.account, 'paid_date': '2026-11-30'
        })
        self.assertEqual(pay.status_code, status.HTTP_200_OK)
        self.assertEqual(pay.data['status'], 'PAID')

        # Cash account = 290,000 - 55,000 = 235,000
        self.assertEqual(Account.objects.get(pk=self.account).current_balance, Decimal('235000.00'))
        # Advance recovered = 5,000 (5,000 remaining)
        adv_obj = WorkerAdvance.objects.get(pk=adv.data['id'])
        self.assertEqual(adv_obj.recovered_amount, Decimal('5000.00'))
        # Salary expense created
        self.assertEqual(Expense.objects.filter(source_type='SALARY_PAYMENT', source_id=str(sheet['id'])).count(), 1)
