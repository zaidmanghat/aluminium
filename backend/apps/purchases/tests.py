from datetime import date
from decimal import Decimal
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.cash_accounts.models import Account
from apps.inventory.models import Material, MaterialCategory
from apps.ledgers.services import get_party_balance

User = get_user_model()


class Phase2PartiesInventoryPurchasesTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            email='admin2@test.pk', full_name='Admin', password='StrongPassword123!', role='ADMIN'
        )
        res = self.client.post('/api/v1/auth/login/', {'email': 'admin2@test.pk', 'password': 'StrongPassword123!'})
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")

        self.account = self.client.post('/api/v1/accounts/', {
            'name': 'Main Cash', 'account_type': 'CASH', 'opening_balance': '500000.00'
        }).data['id']

        self.cat = MaterialCategory.objects.create(name='Aluminium Sections', category_type='ALUMINIUM')
        self.mat = Material.objects.create(
            name='D-10 Sliding Section 1.2mm',
            category=self.cat,
            sku='ALU-D10-12',
            unit='Length',
            default_purchase_price=Decimal('2500.00'),
            selling_price=Decimal('3200.00'),
            minimum_stock=Decimal('10.000'),
        )

    def test_client_and_vendor_opening_balances(self):
        c = self.client.post('/api/v1/clients/', {
            'name': 'Tariq Builders', 'phone': '03001234567', 'opening_balance': '25000.00'
        })
        self.assertEqual(c.status_code, status.HTTP_201_CREATED)
        self.assertEqual(get_party_balance('CLIENT', c.data['id']), Decimal('25000.00'))

        v = self.client.post('/api/v1/vendors/', {
            'name': 'Chawla Aluminium', 'phone': '03211234567', 'vendor_type': 'ALUMINIUM', 'opening_balance': '40000.00'
        })
        self.assertEqual(v.status_code, status.HTTP_201_CREATED)
        self.assertEqual(get_party_balance('VENDOR', v.data['id']), Decimal('40000.00'))

    def test_purchase_confirm_stock_weighted_avg_return_and_negative_stock_block(self):
        vendor_id = self.client.post('/api/v1/vendors/', {
            'name': 'Prime Aluminium', 'phone': '03111111111', 'vendor_type': 'ALUMINIUM', 'opening_balance': '10000.00'
        }).data['id']

        # Purchase 20 lengths @ 2500 = 50,000, freight 2000, grand total 52,000, paid 20,000
        pur = self.client.post('/api/v1/purchases/', {
            'vendor': vendor_id,
            'purchase_date': date.today().isoformat(),
            'bill_number': 'SUP-101',
            'freight': '2000.00',
            'paid_amount': '20000.00',
            'payment_method': 'CASH',
            'account': self.account,
            'auto_confirm': True,
            'items': [
                {'material': self.mat.id, 'quantity': '20.000', 'unit': 'Length', 'rate': '2500.00'}
            ],
        }, format='json')
        self.assertEqual(pur.status_code, status.HTTP_201_CREATED)
        self.assertEqual(pur.data['status'], 'CONFIRMED')
        self.assertEqual(Decimal(str(pur.data['grand_total'])), Decimal('52000.00'))

        self.mat.refresh_from_db()
        self.assertEqual(self.mat.current_stock, Decimal('20.000'))
        self.assertEqual(self.mat.average_cost, Decimal('2500.00'))

        # Vendor balance = 10,000 (OB) + 52,000 (Purchase) - 20,000 (Paid) = 42,000
        self.assertEqual(get_party_balance('VENDOR', vendor_id), Decimal('42000.00'))
        # Cash account = 500,000 - 20,000 = 480,000
        self.assertEqual(Account.objects.get(pk=self.account).current_balance, Decimal('480000.00'))

        # Purchase Return of 4 lengths @ 2500 = 10,000
        pr = self.client.post('/api/v1/purchases/returns/', {
            'purchase': pur.data['id'],
            'return_date': date.today().isoformat(),
            'settlement_type': 'VENDOR_ADJUSTMENT',
            'reason': 'Scratched finish',
            'items': [{'material': self.mat.id, 'quantity': '4.000', 'rate': '2500.00'}],
        }, format='json')
        self.assertEqual(pr.status_code, status.HTTP_201_CREATED)
        self.mat.refresh_from_db()
        self.assertEqual(self.mat.current_stock, Decimal('16.000'))
        self.assertEqual(get_party_balance('VENDOR', vendor_id), Decimal('32000.00'))

        # Attempt negative stock adjustment (-20 when only 16 available) -> MUST FAIL
        bad_adj = self.client.post('/api/v1/inventory/adjustments/', {
            'material': self.mat.id,
            'adjustment_date': date.today().isoformat(),
            'adjustment_type': 'WASTAGE',
            'quantity_change': '-20.000',
            'reason': 'Testing negative stock block',
        }, format='json')
        self.assertEqual(bad_adj.status_code, status.HTTP_400_BAD_REQUEST)
        self.mat.refresh_from_db()
        self.assertEqual(self.mat.current_stock, Decimal('16.000'))
