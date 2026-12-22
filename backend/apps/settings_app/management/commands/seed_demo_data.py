import os
from datetime import date, timedelta
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.cash_accounts.models import Account
from apps.cash_accounts.services import create_account
from apps.challans.services import create_challan
from apps.clients.models import Client
from apps.finance.services import create_manual_expense, create_manual_income
from apps.inventory.models import Material, MaterialCategory
from apps.invoices.services import create_invoice
from apps.ledgers.services import post_ledger_entry
from apps.payments.services import record_payment
from apps.projects.services import consume_project_material, convert_quotation_to_project, create_quotation
from apps.purchases.services import create_purchase
from apps.settings_app.models import CompanySetting, ExpenseCategory, IncomeCategory
from apps.vendors.models import Vendor
from apps.workers.models import Attendance, Worker
from apps.workers.services import generate_salary_sheet, give_worker_advance, pay_salary_sheet

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed realistic AluWorks Manager ERP demo data using environment-based credentials.'

    @transaction.atomic
    def handle(self, *args, **options):
        today = date.today()

        # 1. Users from environment variables
        admin_email = os.getenv('SEED_ADMIN_EMAIL', 'admin@aluworks.pk')
        admin_pwd = os.getenv('SEED_ADMIN_PASSWORD', 'ChangeMeAdmin123!')
        acc_email = os.getenv('SEED_ACCOUNTANT_EMAIL', 'accountant@aluworks.pk')
        acc_pwd = os.getenv('SEED_ACCOUNTANT_PASSWORD', 'ChangeMeAcc123!')
        store_email = os.getenv('SEED_STORE_EMAIL', 'store@aluworks.pk')
        store_pwd = os.getenv('SEED_STORE_PASSWORD', 'ChangeMeStore123!')

        admin, created = User.objects.get_or_create(
            email=admin_email,
            defaults={'full_name': 'Haji Tariq Mehmood', 'phone': '+92-300-8410001', 'role': 'ADMIN', 'is_staff': True, 'is_superuser': True},
        )
        if created:
            admin.set_password(admin_pwd)
            admin.save()

        for email, pwd, name, role in [
            (acc_email, acc_pwd, 'Sana Ullah (Accountant)', 'ACCOUNTANT'),
            (store_email, store_pwd, 'Bilal Ahmed (Store Mgr)', 'STORE_MANAGER'),
        ]:
            u, c = User.objects.get_or_create(email=email, defaults={'full_name': name, 'role': role})
            if c:
                u.set_password(pwd)
                u.save()

        # 2. Company Setting & Default Categories
        comp = CompanySetting.get_solo()
        comp.company_name = 'AluWorks Aluminium & Glass Works'
        comp.address = 'Plot 42-B, Quaid-e-Azam Industrial Estate, Kot Lakhpat, Lahore'
        comp.phone = '+92-42-35112233'
        comp.email = 'sales@aluworks.pk'
        comp.ntn = '42101-8899001-3'
        comp.bank_details = 'Meezan Bank Ltd — A/C Title: AluWorks Industries | IBAN: PK12MEZN0002110104556677'
        comp.save()

        for name in ['Customer Payments', 'Scrap Sales', 'Miscellaneous Income', 'Other Income']:
            IncomeCategory.objects.get_or_create(name=name, defaults={'is_system': name == 'Customer Payments'})

        for name in [
            'Raw Material Purchase', 'Salaries', 'Transport/Fuel', 'Electricity', 'Gas', 'Water',
            'Rent', 'Tools and Machinery', 'Repair and Maintenance', 'Site Expenses',
            'Food/Tea', 'Marketing', 'Miscellaneous',
        ]:
            ExpenseCategory.objects.get_or_create(name=name, defaults={'scope': 'COMPANY', 'is_system': name in ('Raw Material Purchase', 'Salaries')})

        for name in ['Transportation', 'Raw Material', 'Hardware', 'Glass']:
            ExpenseCategory.objects.get_or_create(name=name, defaults={'scope': 'CUSTOMER', 'is_system': False})

        if Account.objects.exists():
            self.stdout.write(self.style.WARNING('Demo data already seeded. Skipping transactional records.'))
            return

        # 3. Accounts
        cash_acc = create_account(
            validated_data={'name': 'Main Cash Counter', 'account_type': 'CASH', 'opening_balance': Decimal('450000.00')},
            user=admin,
        )
        bank_acc = create_account(
            validated_data={'name': 'Meezan Bank Business', 'account_type': 'BANK', 'bank_name': 'Meezan Bank', 'account_number': '0211-0104556677', 'opening_balance': Decimal('1850000.00')},
            user=admin,
        )
        create_account(
            validated_data={'name': 'JazzCash Workshop Wallet', 'account_type': 'JAZZCASH', 'opening_balance': Decimal('85000.00')},
            user=admin,
        )

        # 4. Clients
        c1 = Client.objects.create(name='Zafar Iqbal', company_name='DHA Phase 6 Builders', phone='03004455661', whatsapp_number='03004455661', city='Lahore', address='Sector H, DHA Phase 6, Lahore', created_by=admin)
        c2 = Client.objects.create(name='Kamran Siddiqui', company_name='Bahria Town Heights', phone='03214455662', whatsapp_number='03214455662', city='Lahore', address='Sector C, Bahria Town, Lahore', opening_balance=Decimal('75000.00'), created_by=admin)
        post_ledger_entry(party_type='CLIENT', party_id=c2.id, entry_date=today - timedelta(days=45), reference_type='OPENING_BALANCE', reference_id=str(c2.id), reference_number=f'OB-C{c2.id}', description='Opening Receivable Balance', debit=Decimal('75000.00'), user=admin)
        c3 = Client.objects.create(name='Dr. Faisal Mehmood', company_name='Gulberg Medical Plaza', phone='03334455663', whatsapp_number='03334455663', city='Lahore', address='Main Blvd Gulberg III, Lahore', created_by=admin)

        # 5. Vendors
        v_alu = Vendor.objects.create(name='Chawla Aluminium Extrusions', phone='03009911221', vendor_type='ALUMINIUM', address='Brandreth Road, Lahore', created_by=admin)
        v_gls = Vendor.objects.create(name='Ghani Glass Distributors', phone='03009911222', vendor_type='GLASS', address='Ferozepur Road, Lahore', created_by=admin)
        v_hrd = Vendor.objects.create(name='Al-Madina Hardware & Locks', phone='03009911223', vendor_type='HARDWARE', address='Shah Alam Market, Lahore', created_by=admin)

        # 6. Material Categories & Materials
        cat_alu = MaterialCategory.objects.create(name='Aluminium Sections', category_type='ALUMINIUM', created_by=admin)
        cat_gls = MaterialCategory.objects.create(name='Architectural Glass', category_type='GLASS', created_by=admin)
        cat_hrd = MaterialCategory.objects.create(name='Hardware & Accessories', category_type='HARDWARE', created_by=admin)

        m_d10 = Material.objects.create(name='D-10 Sliding Window Section 1.2mm', category=cat_alu, sku='ALU-D10-12', unit='Length', size='12 ft', colour_finish='Champagne', thickness='1.2mm', default_purchase_price=Decimal('2650.00'), selling_price=Decimal('3400.00'), minimum_stock=Decimal('15'), created_by=admin)
        m_d48 = Material.objects.create(name='D-48 Heavy Door Frame 1.6mm', category=cat_alu, sku='ALU-D48-16', unit='Length', size='12 ft', colour_finish='Matte Black', thickness='1.6mm', default_purchase_price=Decimal('4200.00'), selling_price=Decimal('5300.00'), minimum_stock=Decimal('10'), created_by=admin)
        m_g8 = Material.objects.create(name='8mm Tempered Clear Glass', category=cat_gls, sku='GLS-8MM-TMP', unit='Sq Ft', thickness='8mm', glass_type='Tempered Clear', default_purchase_price=Decimal('420.00'), selling_price=Decimal('650.00'), minimum_stock=Decimal('100'), created_by=admin)
        m_g6 = Material.objects.create(name='6mm Reflective Tinted Glass', category=cat_gls, sku='GLS-6MM-REF', unit='Sq Ft', thickness='6mm', glass_type='Reflective', default_purchase_price=Decimal('340.00'), selling_price=Decimal('520.00'), minimum_stock=Decimal('80'), created_by=admin)
        m_lock = Material.objects.create(name='Heavy Duty Sliding Lock & Handle', category=cat_hrd, sku='HRD-LCK-01', unit='Piece', default_purchase_price=Decimal('850.00'), selling_price=Decimal('1350.00'), minimum_stock=Decimal('25'), created_by=admin)
        m_sil = Material.objects.create(name='Neutral Weatherproof Silicone', category=cat_hrd, sku='HRD-SIL-01', unit='Tube', default_purchase_price=Decimal('450.00'), selling_price=Decimal('700.00'), minimum_stock=Decimal('30'), created_by=admin)

        # 7. Purchases (auto-confirmed -> increases stock + vendor ledger + bank account)
        create_purchase(
            validated_data={'vendor': v_alu, 'purchase_date': today - timedelta(days=20), 'bill_number': 'CHW-8821', 'freight': Decimal('4500.00'), 'paid_amount': Decimal('150000.00'), 'payment_method': 'BANK', 'account': bank_acc},
            items_data=[
                {'material': m_d10, 'quantity': Decimal('60'), 'unit': 'Length', 'rate': Decimal('2650.00')},
                {'material': m_d48, 'quantity': Decimal('30'), 'unit': 'Length', 'rate': Decimal('4200.00')},
            ],
            user=admin,
            auto_confirm=True,
        )
        create_purchase(
            validated_data={'vendor': v_gls, 'purchase_date': today - timedelta(days=15), 'bill_number': 'GHN-4412', 'freight': Decimal('3000.00'), 'paid_amount': Decimal('100000.00'), 'payment_method': 'BANK', 'account': bank_acc},
            items_data=[
                {'material': m_g8, 'quantity': Decimal('350'), 'unit': 'Sq Ft', 'rate': Decimal('420.00')},
                {'material': m_g6, 'quantity': Decimal('120'), 'unit': 'Sq Ft', 'rate': Decimal('340.00')},
            ],
            user=admin,
            auto_confirm=True,
        )
        create_purchase(
            validated_data={'vendor': v_hrd, 'purchase_date': today - timedelta(days=12), 'bill_number': 'MDN-910', 'paid_amount': Decimal('35000.00'), 'payment_method': 'CASH', 'account': cash_acc},
            items_data=[
                {'material': m_lock, 'quantity': Decimal('40'), 'unit': 'Piece', 'rate': Decimal('850.00')},
                {'material': m_sil, 'quantity': Decimal('20'), 'unit': 'Tube', 'rate': Decimal('450.00')},  # Intentionally below min_stock (30) for low stock alert!
            ],
            user=admin,
            auto_confirm=True,
        )

        # 8. Quotations & Projects
        q1 = create_quotation(
            validated_data={'client': c1, 'quotation_date': today - timedelta(days=14), 'valid_until': today + timedelta(days=15), 'project_type': 'NEW_INSTALLATION', 'site_address': 'House 114-H, DHA Phase 6, Lahore'},
            items_data=[
                {'item_type': '3-Track Sliding Window', 'width': Decimal('8'), 'height': Decimal('6'), 'quantity': Decimal('6'), 'colour': 'Champagne', 'glass_type': '8mm Tempered Clear', 'unit_rate': Decimal('48000.00')},
                {'item_type': 'Heavy Swing Main Door', 'width': Decimal('4'), 'height': Decimal('8'), 'quantity': Decimal('2'), 'colour': 'Matte Black', 'glass_type': '8mm Tempered Clear', 'unit_rate': Decimal('65000.00')},
            ],
            user=admin,
        )
        proj1 = convert_quotation_to_project(quotation=q1, user=admin)
        proj1.status = 'IN_PROGRESS'
        proj1.labour_cost = Decimal('42000.00')
        proj1.transport_cost = Decimal('8500.00')
        proj1.installation_cost = Decimal('18000.00')
        proj1.save()

        # Project Material Consumption
        consume_project_material(project=proj1, material=m_d10, quantity=Decimal('22'), consumption_date=today - timedelta(days=8), notes='Window frames', user=admin)
        consume_project_material(project=proj1, material=m_g8, quantity=Decimal('180'), consumption_date=today - timedelta(days=7), notes='Tempered glazing', user=admin)
        consume_project_material(project=proj1, material=m_lock, quantity=Decimal('10'), consumption_date=today - timedelta(days=7), notes='Handles & locks', user=admin)

        # 9. Delivery Challan
        dc1 = create_challan(
            validated_data={'challan_date': today - timedelta(days=5), 'client': c1, 'project': proj1, 'delivery_address': 'House 114-H, DHA Phase 6, Lahore', 'vehicle_number': 'LEC-4589', 'driver_name': 'Rashid Ali', 'driver_phone': '03025556677'},
            items_data=[
                {'material': m_sil, 'description': 'Weatherproof Silicone Tubes', 'quantity': Decimal('6'), 'unit': 'Tube', 'unit_price': Decimal('700.00')},
            ],
            user=admin,
            auto_dispatch=True,
        )

        # 10. Invoices & Payments
        inv1 = create_invoice(
            validated_data={'invoice_date': today - timedelta(days=4), 'due_date': today + timedelta(days=11), 'client': c1, 'project': proj1, 'installation_charges': Decimal('15000.00')},
            items_data=[
                {'description': '3-Track Sliding Windows (Champagne 1.2mm + 8mm Tempered)', 'quantity': Decimal('6'), 'unit': 'Window', 'rate': Decimal('48000.00')},
                {'description': 'Heavy Swing Main Doors (Matte Black 1.6mm)', 'quantity': Decimal('2'), 'unit': 'Door', 'rate': Decimal('65000.00')},
            ],
            challan_ids=[dc1.id],
            user=admin,
            auto_finalize=True,
        )
        inv2 = create_invoice(
            validated_data={'invoice_date': today - timedelta(days=35), 'due_date': today - timedelta(days=15), 'client': c3, 'discount': Decimal('5000.00')},
            items_data=[
                {'description': 'Office Glass Partition (8mm Clear Tempered)', 'quantity': Decimal('140'), 'unit': 'Sq Ft', 'rate': Decimal('1250.00')},
            ],
            user=admin,
            auto_finalize=True,
        )

        # Customer payment against inv1 (partial)
        record_payment(
            validated_data={'payment_type': 'CUSTOMER_RECEIPT', 'payment_date': today - timedelta(days=2), 'client': c1, 'amount': Decimal('250000.00'), 'payment_method': 'BANK', 'account': bank_acc, 'reference': 'IBFT-99881'},
            allocations_data=[{'invoice': inv1, 'allocated_amount': Decimal('250000.00')}],
            user=admin,
        )
        # Scrap income
        scrap_cat = IncomeCategory.objects.get(name='Scrap Sales')
        create_manual_income(
            validated_data={'income_date': today, 'category': scrap_cat, 'amount': Decimal('18500.00'), 'payment_method': 'CASH', 'account': cash_acc, 'reference': 'SCRAP-01', 'notes': 'Aluminium offcuts sold'},
            user=admin,
        )
        # Operating expenses
        elec_cat = ExpenseCategory.objects.get(name='Electricity')
        rent_cat = ExpenseCategory.objects.get(name='Rent')
        create_manual_expense(
            validated_data={'expense_date': today - timedelta(days=3), 'category': elec_cat, 'amount': Decimal('28400.00'), 'paid_to': 'LESCO Industrial', 'payment_method': 'BANK', 'account': bank_acc, 'reference': 'LESCO-NOV'},
            user=admin,
        )
        create_manual_expense(
            validated_data={'expense_date': today, 'category': rent_cat, 'amount': Decimal('65000.00'), 'paid_to': 'Workshop Landlord', 'payment_method': 'BANK', 'account': bank_acc, 'is_recurring': True, 'recurrence_day': 5},
            user=admin,
        )

        # 11. Workers, Attendance, Advance & Salary
        w1 = Worker.objects.create(name='Ustad Muhammad Akram', phone='03017788991', cnic='35202-1122334-1', role='FABRICATOR', joining_date=date(2023, 3, 1), salary_type='MONTHLY', salary_rate=Decimal('65000.00'), overtime_hourly_rate=Decimal('450.00'), created_by=admin)
        w2 = Worker.objects.create(name='Imran Khan', phone='03017788992', cnic='35202-2233445-3', role='FITTER', joining_date=date(2024, 1, 15), salary_type='MONTHLY', salary_rate=Decimal('52000.00'), overtime_hourly_rate=Decimal('350.00'), created_by=admin)
        w3 = Worker.objects.create(name='Waqas Ahmed', phone='03017788993', role='GLASS_WORKER', joining_date=date(2024, 6, 1), salary_type='DAILY', salary_rate=Decimal('2200.00'), created_by=admin)

        for d_off in range(1, 10):
            att_d = today - timedelta(days=d_off)
            Attendance.objects.get_or_create(worker=w1, attendance_date=att_d, defaults={'status': 'PRESENT', 'overtime_hours': Decimal('2.00') if d_off % 3 == 0 else Decimal('0.00'), 'created_by': admin})
            Attendance.objects.get_or_create(worker=w2, attendance_date=att_d, defaults={'status': 'PRESENT', 'created_by': admin})
            Attendance.objects.get_or_create(worker=w3, attendance_date=att_d, defaults={'status': 'PRESENT', 'created_by': admin})

        give_worker_advance(worker=w1, advance_date=today - timedelta(days=10), amount=Decimal('15000.00'), installment_amount=Decimal('5000.00'), account=cash_acc, notes='Family medical advance', user=admin)
        prev_month = today.month - 1 if today.month > 1 else 12
        prev_year = today.year if today.month > 1 else today.year - 1
        s1 = generate_salary_sheet(worker=w1, month=prev_month, year=prev_year, user=admin)
        pay_salary_sheet(sheet=s1, account=cash_acc, paid_date=today - timedelta(days=1), user=admin)

        self.stdout.write(self.style.SUCCESS(f'AluWorks demo data seeded successfully! Admin login: {admin_email}'))
