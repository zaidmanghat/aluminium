from datetime import date
from decimal import Decimal
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.cash_accounts.models import Account
from apps.finance.models import Expense, Income
from apps.inventory.models import Material, MaterialCategory
from apps.inventory.services import update_material_stock
from apps.ledgers.services import get_party_balance

User = get_user_model()


class Phase3And4SalesProjectsFinanceTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            email='admin3@test.pk', full_name='Admin', password='StrongPassword123!', role='ADMIN'
        )
        res = self.client.post('/api/v1/auth/login/', {'email': 'admin3@test.pk', 'password': 'StrongPassword123!'})
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")

        self.account = self.client.post('/api/v1/accounts/', {
            'name': 'Main Bank', 'account_type': 'BANK', 'opening_balance': '200000.00'
        }).data['id']
        self.client_id = self.client.post('/api/v1/clients/', {
            'name': 'DHA Residence', 'phone': '03009998888', 'opening_balance': '0.00'
        }).data['id']

        cat = MaterialCategory.objects.create(name='Glass', category_type='GLASS')
        self.glass = Material.objects.create(
            name='8mm Tempered Clear Glass',
            category=cat,
            sku='GLS-8MM-CLR',
            unit='Sq Ft',
            default_purchase_price=Decimal('400.00'),
            selling_price=Decimal('650.00'),
            minimum_stock=Decimal('20.000'),
        )
        # Seed 100 Sq Ft stock @ 400
        update_material_stock(
            material=self.glass,
            quantity_change=Decimal('100.000'),
            movement_type='PURCHASE_IN',
            movement_date=date.today(),
            unit_cost=Decimal('400.00'),
            notes='Initial stock',
            user=self.admin,
        )

    def test_quotation_to_project_consumption_profitability_challan_invoice_and_payments(self):
        # 1. Create Quotation
        q = self.client.post('/api/v1/quotations/', {
            'client': self.client_id,
            'quotation_date': date.today().isoformat(),
            'items': [
                {'item_type': 'Sliding Window', 'width': '6', 'height': '5', 'quantity': '2', 'unit_rate': '50000.00'}
            ],
        }, format='json')
        self.assertEqual(q.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(str(q.data['total_amount'])), Decimal('100000.00'))

        # Modify Quotation (add second door/window item, then update back)
        q_upd = self.client.patch(f"/api/v1/quotations/{q.data['id']}/", {
            'items': [
                {'item_type': 'Sliding Window', 'width': '6', 'height': '5', 'quantity': '2', 'unit_rate': '50000.00'},
                {'item_type': 'Swing Door', 'width': '4', 'height': '8', 'quantity': '1', 'unit_rate': '25000.00'},
            ],
        }, format='json')
        self.assertEqual(q_upd.status_code, status.HTTP_200_OK)
        self.assertEqual(len(q_upd.data['items']), 2)
        self.assertEqual(Decimal(str(q_upd.data['total_amount'])), Decimal('125000.00'))

        # 2. Convert Quotation to Project -> Client balance MUST remain 0 (no duplicate financial entry)
        proj = self.client.post(f"/api/v1/quotations/{q.data['id']}/convert-to-project/")
        self.assertEqual(proj.status_code, status.HTTP_201_CREATED)
        project_id = proj.data['id']
        self.assertEqual(get_party_balance('CLIENT', self.client_id), Decimal('0.00'))

        # 3. Consume 30 Sq Ft of Glass on project -> stock drops to 70, material cost = 12,000
        cons = self.client.post(f'/api/v1/projects/{project_id}/consumptions/', {
            'material': self.glass.id,
            'consumption_date': date.today().isoformat(),
            'quantity': '30.000',
            'notes': 'Window glazing',
        }, format='json')
        self.assertEqual(cons.status_code, status.HTTP_201_CREATED)
        self.glass.refresh_from_db()
        self.assertEqual(self.glass.current_stock, Decimal('70.000'))

        # Update labour/transport cost on project
        self.client.patch(f'/api/v1/projects/{project_id}/', {'labour_cost': '15000.00', 'transport_cost': '3000.00'}, format='json')

        # 4. Delivery Challan: dispatch 20 Sq Ft -> stock drops to 50
        dc = self.client.post('/api/v1/challans/', {
            'challan_date': date.today().isoformat(),
            'client': self.client_id,
            'project': project_id,
            'auto_dispatch': True,
            'items': [
                {'material': self.glass.id, 'description': '8mm Tempered Glass Panels', 'quantity': '20.000', 'unit': 'Sq Ft', 'unit_price': '650.00'}
            ],
        }, format='json')
        self.assertEqual(dc.status_code, status.HTTP_201_CREATED)
        self.assertEqual(dc.data['status'], 'DISPATCHED')
        self.glass.refresh_from_db()
        self.assertEqual(self.glass.current_stock, Decimal('50.000'))

        # Editing dispatched challan MUST be blocked
        edit_dc = self.client.patch(f"/api/v1/challans/{dc.data['id']}/", {'notes': 'Hack'}, format='json')
        self.assertEqual(edit_dc.status_code, status.HTTP_400_BAD_REQUEST)

        # Partial return of 5 Sq Ft -> stock returns to 55
        ret = self.client.post(f"/api/v1/challans/{dc.data['id']}/return-item/", {
            'challan_item': dc.data['items'][0]['id'],
            'quantity': '5.000',
            'reason': 'Extra panel returned',
        }, format='json')
        self.assertEqual(ret.status_code, status.HTTP_201_CREATED)
        self.glass.refresh_from_db()
        self.assertEqual(self.glass.current_stock, Decimal('55.000'))

        # 5. Create & finalize Invoice for 100,000 linked to project & challan
        inv = self.client.post('/api/v1/invoices/', {
            'invoice_date': date.today().isoformat(),
            'client': self.client_id,
            'project': project_id,
            'challan_ids': [dc.data['id']],
            'auto_finalize': True,
            'items': [{'description': 'Complete Sliding Windows Supply & Install', 'quantity': '2', 'unit': 'Unit', 'rate': '50000.00'}],
        }, format='json')
        self.assertEqual(inv.status_code, status.HTTP_201_CREATED)
        self.assertEqual(inv.data['status'], 'UNPAID')
        self.assertEqual(get_party_balance('CLIENT', self.client_id), Decimal('100000.00'))

        # Finalized invoice cannot be directly edited
        self.assertEqual(
            self.client.patch(f"/api/v1/invoices/{inv.data['id']}/", {'notes': 'Edit'}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # 6. Partial payment of 60,000 allocated to invoice + 10,000 unallocated advance = 70,000 total receipt
        pay = self.client.post('/api/v1/payments/', {
            'payment_type': 'CUSTOMER_RECEIPT',
            'payment_date': date.today().isoformat(),
            'client': self.client_id,
            'amount': '70000.00',
            'payment_method': 'BANK',
            'account': self.account,
            'allocations': [{'invoice': inv.data['id'], 'allocated_amount': '60000.00'}],
        }, format='json')
        self.assertEqual(pay.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(str(pay.data['unallocated_amount'])), Decimal('10000.00'))

        # Client balance = 100,000 - 70,000 = 30,000
        self.assertEqual(get_party_balance('CLIENT', self.client_id), Decimal('30000.00'))
        # Bank account = 200,000 + 70,000 = 270,000
        self.assertEqual(Account.objects.get(pk=self.account).current_balance, Decimal('270000.00'))
        # Auto-linked Income created exactly once
        self.assertEqual(Income.objects.filter(source_type='CUSTOMER_PAYMENT', source_id=str(pay.data['id'])).count(), 1)

        # 7. Project Profitability: Revenue 100,000 - (Material 12,000 + Labour 15,000 + Transport 3,000) = 70,000
        prof = self.client.get(f'/api/v1/projects/{project_id}/profitability/')
        self.assertEqual(prof.status_code, status.HTTP_200_OK)
        self.assertEqual(Decimal(str(prof.data['total_project_cost'])), Decimal('30000.00'))
        self.assertEqual(Decimal(str(prof.data['project_profit'])), Decimal('70000.00'))

        # 8. Customer Expense vs Company Expense
        cat_res = self.client.get('/api/v1/settings/expense-categories/?scope=CUSTOMER')
        self.assertEqual(cat_res.status_code, status.HTTP_200_OK)
        cat_names = {c['name'] for c in cat_res.data['results']}
        self.assertTrue({'Transportation', 'Raw Material', 'Hardware', 'Glass'}.issubset(cat_names))

        # Add a custom Customer Expense category
        new_cat = self.client.post('/api/v1/settings/expense-categories/', {'name': 'Crane Hire', 'scope': 'CUSTOMER'})
        self.assertEqual(new_cat.status_code, status.HTTP_201_CREATED)

        # Record Customer Expense of 5,000 -> Bank drops from 270,000 to 265,000, Client balance rises from 30,000 to 35,000
        cust_exp = self.client.post('/api/v1/finance/expenses/', {
            'expense_date': date.today().isoformat(),
            'expense_scope': 'CUSTOMER',
            'client': self.client_id,
            'category': new_cat.data['id'],
            'amount': '5000.00',
            'payment_method': 'BANK',
            'account': self.account,
            'notes': 'Site crane rental',
        })
        self.assertEqual(cust_exp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Account.objects.get(pk=self.account).current_balance, Decimal('265000.00'))
        self.assertEqual(get_party_balance('CLIENT', self.client_id), Decimal('35000.00'))
