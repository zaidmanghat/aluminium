from datetime import date
from decimal import Decimal
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.cash_accounts.models import Account

User = get_user_model()


class Phase1FoundationTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            email='admin@test.pk',
            full_name='Admin User',
            password='StrongPassword123!',
            role='ADMIN',
        )
        self.store_mgr = User.objects.create_user(
            email='store@test.pk',
            full_name='Store Mgr',
            password='StrongPassword123!',
            role='STORE_MANAGER',
        )

    def _auth(self, email, password='StrongPassword123!'):
        res = self.client.post('/api/v1/auth/login/', {'email': email, 'password': password})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return res.data

    def test_login_profile_and_role_enforcement(self):
        data = self._auth('store@test.pk')
        self.assertEqual(data['user']['role'], 'STORE_MANAGER')

        # Store Manager cannot access Admin-only settings update or Accounts
        res_acc = self.client.get('/api/v1/accounts/')
        self.assertEqual(res_acc.status_code, status.HTTP_403_FORBIDDEN)

        res_users = self.client.get('/api/v1/auth/users/')
        self.assertEqual(res_users.status_code, status.HTTP_403_FORBIDDEN)

        # Admin has full access
        self._auth('admin@test.pk')
        self.assertEqual(self.client.get('/api/v1/auth/users/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get('/api/v1/accounts/').status_code, status.HTTP_200_OK)

    def test_account_balances_and_transfers_no_fake_income(self):
        self._auth('admin@test.pk')
        res1 = self.client.post('/api/v1/accounts/', {
            'name': 'Main Cash',
            'account_type': 'CASH',
            'opening_balance': '50000.00',
        })
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)
        acc1_id = res1.data['id']

        res2 = self.client.post('/api/v1/accounts/', {
            'name': 'Meezan Bank',
            'account_type': 'BANK',
            'opening_balance': '100000.00',
        })
        self.assertEqual(res2.status_code, status.HTTP_201_CREATED)
        acc2_id = res2.data['id']

        # Transfer 20,000 from Cash to Bank
        trf = self.client.post('/api/v1/accounts/transfers/', {
            'from_account': acc1_id,
            'to_account': acc2_id,
            'transfer_date': date.today().isoformat(),
            'amount': '20000.00',
            'reference': 'DEP-001',
        })
        self.assertEqual(trf.status_code, status.HTTP_201_CREATED)

        acc1 = Account.objects.get(pk=acc1_id)
        acc2 = Account.objects.get(pk=acc2_id)
        self.assertEqual(acc1.current_balance, Decimal('30000.00'))
        self.assertEqual(acc2.current_balance, Decimal('120000.00'))

        # Verify Cash Book
        cb = self.client.get(f'/api/v1/accounts/cash-book/?account={acc1_id}')
        self.assertEqual(cb.status_code, status.HTTP_200_OK)
        self.assertEqual(Decimal(str(cb.data['closing_balance'])), Decimal('30000.00'))

        # Verify Audit Logs recorded
        audit = self.client.get('/api/v1/audit-logs/')
        self.assertEqual(audit.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(audit.data['count'], 3)
