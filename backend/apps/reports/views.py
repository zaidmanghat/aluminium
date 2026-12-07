from datetime import date, timedelta
from decimal import Decimal
from django.db.models import F, Sum
from django.db.models.functions import TruncMonth
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.cash_accounts.models import AccountTransaction
from apps.cash_accounts.services import get_cash_book
from apps.challans.models import DeliveryChallan
from apps.clients.models import Client
from apps.finance.models import Expense, Income
from apps.inventory.models import Material
from apps.invoices.models import Invoice, InvoiceItem
from apps.ledgers.services import get_party_balance
from apps.projects.models import Project, ProjectMaterialConsumption
from apps.projects.services import get_project_profitability
from apps.purchases.models import Purchase
from apps.vendors.models import Vendor
from apps.workers.models import SalarySheet
from common.permissions import has_role_permission
from common.utilities import quantize_money


def _parse_dates(request, default_days=30):
    today = date.today()
    period = request.query_params.get('period')
    if period == 'today':
        return today, today
    if period == 'week':
        return today - timedelta(days=today.weekday()), today
    if period == 'month':
        return today.replace(day=1), today
    if period == 'year':
        return today.replace(month=1, day=1), today

    s = request.query_params.get('start_date')
    e = request.query_params.get('end_date')
    start_date = date.fromisoformat(s) if s else today.replace(day=1)
    end_date = date.fromisoformat(e) if e else today
    return start_date, end_date


class DashboardView(APIView):
    permission_classes = [has_role_permission('dashboard')]

    def get(self, request):
        today = date.today()
        start_date, end_date = _parse_dates(request)

        # Today KPIs
        today_income = Income.objects.filter(income_date=today).aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
        today_expenses = Expense.objects.filter(expense_date=today, affects_pnl=True).aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
        today_profit = quantize_money(today_income - today_expenses)

        # Period / Monthly KPIs
        period_income = Income.objects.filter(income_date__gte=start_date, income_date__lte=end_date).aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
        period_expenses = Expense.objects.filter(expense_date__gte=start_date, expense_date__lte=end_date, affects_pnl=True).aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
        period_profit = quantize_money(period_income - period_expenses)

        # Receivables & Payables
        total_receivables = Decimal('0.00')
        top_customers = []
        for c in Client.objects.all():
            bal = get_party_balance('CLIENT', c.id)
            if bal > 0:
                total_receivables += bal
            billed = Invoice.objects.filter(client=c, status__in=['UNPAID', 'PARTIALLY_PAID', 'PAID']).aggregate(s=Sum('grand_total'))['s'] or Decimal('0.00')
            if billed > 0:
                top_customers.append({'name': c.name, 'total_sales': quantize_money(billed), 'balance': bal})
        top_customers.sort(key=lambda x: x['total_sales'], reverse=True)

        total_payables = Decimal('0.00')
        for v in Vendor.objects.all():
            bal = get_party_balance('VENDOR', v.id)
            if bal > 0:
                total_payables += bal

        # Stock Value & Low Stock
        active_mats = list(Material.objects.select_related('category').filter(status='ACTIVE'))
        total_stock_value = quantize_money(sum((m.stock_value for m in active_mats), Decimal('0.00')))
        low_stock_alerts = [
            {'id': m.id, 'name': m.name, 'sku': m.sku, 'current_stock': m.current_stock, 'minimum_stock': m.minimum_stock, 'unit': m.unit}
            for m in active_mats if m.current_stock <= m.minimum_stock
        ][:8]

        pending_deliveries = DeliveryChallan.objects.filter(status__in=['DRAFT', 'DISPATCHED']).count()
        unpaid_invoices_qs = Invoice.objects.select_related('client').filter(status__in=['UNPAID', 'PARTIALLY_PAID'])
        unpaid_invoices_count = unpaid_invoices_qs.count()

        # Monthly Income vs Expenses & Profit Trend (last 6 months)
        six_months_ago = (today.replace(day=1) - timedelta(days=150)).replace(day=1)
        inc_by_m = {
            row['m'].strftime('%Y-%m'): quantize_money(row['total'] or 0)
            for row in Income.objects.filter(income_date__gte=six_months_ago)
            .annotate(m=TruncMonth('income_date')).values('m').annotate(total=Sum('amount'))
        }
        exp_by_m = {
            row['m'].strftime('%Y-%m'): quantize_money(row['total'] or 0)
            for row in Expense.objects.filter(expense_date__gte=six_months_ago, affects_pnl=True)
            .annotate(m=TruncMonth('expense_date')).values('m').annotate(total=Sum('amount'))
        }
        sales_by_m = {
            row['m'].strftime('%Y-%m'): quantize_money(row['total'] or 0)
            for row in Invoice.objects.filter(invoice_date__gte=six_months_ago, status__in=['UNPAID', 'PARTIALLY_PAID', 'PAID'])
            .annotate(m=TruncMonth('invoice_date')).values('m').annotate(total=Sum('grand_total'))
        }
        all_months = sorted(set(list(inc_by_m.keys()) + list(exp_by_m.keys()) + list(sales_by_m.keys())))
        monthly_trend = []
        for ym in all_months:
            inc = inc_by_m.get(ym, Decimal('0.00'))
            exp = exp_by_m.get(ym, Decimal('0.00'))
            monthly_trend.append({
                'month': ym,
                'income': inc,
                'expenses': exp,
                'profit': quantize_money(inc - exp),
                'sales': sales_by_m.get(ym, Decimal('0.00')),
            })

        # Expenses by Category
        exp_cats = list(
            Expense.objects.filter(expense_date__gte=start_date, expense_date__lte=end_date, affects_pnl=True)
            .values('category__name')
            .annotate(total=Sum('amount'))
            .order_by('-total')[:8]
        )
        expenses_by_category = [{'name': e['category__name'], 'value': quantize_money(e['total'])} for e in exp_cats]

        # Widgets
        recent_transactions = [
            {
                'id': t.id, 'date': t.transaction_date, 'account': t.account.name,
                'type': t.transaction_type, 'amount': t.amount, 'description': t.description,
            }
            for t in AccountTransaction.objects.select_related('account').all()[:6]
        ]
        recent_purchases = [
            {'id': p.id, 'number': p.purchase_number, 'vendor': p.vendor.name, 'date': p.purchase_date, 'total': p.grand_total, 'status': p.status}
            for p in Purchase.objects.select_related('vendor').all()[:5]
        ]
        pending_invoices = [
            {'id': i.id, 'number': i.invoice_number, 'client': i.client.name, 'due_date': i.due_date, 'remaining': i.remaining_amount, 'status': i.status}
            for i in unpaid_invoices_qs[:6]
        ]
        overdue_payments = [
            {'id': i.id, 'number': i.invoice_number, 'client': i.client.name, 'due_date': i.due_date, 'remaining': i.remaining_amount}
            for i in unpaid_invoices_qs.filter(due_date__lt=today)[:5]
        ]
        upcoming_deliveries = [
            {'id': d.id, 'number': d.challan_number, 'client': d.client.name, 'date': d.challan_date, 'status': d.status}
            for d in DeliveryChallan.objects.select_related('client').filter(status__in=['DRAFT', 'DISPATCHED'])[:5]
        ]
        recent_projects = [
            {'id': p.id, 'job_number': p.job_number, 'title': p.title, 'client': p.client.name, 'status': p.status, 'estimated_revenue': p.estimated_revenue}
            for p in Project.objects.select_related('client').all()[:5]
        ]

        return Response({
            'kpis': {
                'today_income': quantize_money(today_income),
                'today_expenses': quantize_money(today_expenses),
                'today_net_profit': today_profit,
                'monthly_income': quantize_money(period_income),
                'monthly_expenses': quantize_money(period_expenses),
                'monthly_net_profit': period_profit,
                'total_receivables': quantize_money(total_receivables),
                'total_payables': quantize_money(total_payables),
                'total_stock_value': total_stock_value,
                'pending_deliveries': pending_deliveries,
                'unpaid_invoices': unpaid_invoices_count,
            },
            'charts': {
                'monthly_trend': monthly_trend,
                'top_customers': top_customers[:6],
                'expenses_by_category': expenses_by_category,
            },
            'widgets': {
                'low_stock_alerts': low_stock_alerts,
                'recent_transactions': recent_transactions,
                'recent_purchases': recent_purchases,
                'pending_invoices': pending_invoices,
                'overdue_payments': overdue_payments,
                'upcoming_deliveries': upcoming_deliveries,
                'recent_projects': recent_projects,
            },
        })


class ReportCentreView(APIView):
    permission_classes = [has_role_permission('reports')]

    def get(self, request, report_type):
        start_date, end_date = _parse_dates(request)
        today = date.today()

        if report_type == 'profit-loss':
            invoiced_rev = Invoice.objects.filter(
                invoice_date__gte=start_date, invoice_date__lte=end_date, status__in=['UNPAID', 'PARTIALLY_PAID', 'PAID']
            ).aggregate(s=Sum('grand_total'))['s'] or Decimal('0.00')
            other_inc = Income.objects.filter(
                income_date__gte=start_date, income_date__lte=end_date, source_type='MANUAL'
            ).aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
            total_revenue = quantize_money(invoiced_rev + other_inc)

            cogs = ProjectMaterialConsumption.objects.filter(
                consumption_date__gte=start_date, consumption_date__lte=end_date
            ).aggregate(s=Sum('total_cost'))['s'] or Decimal('0.00')

            op_exp_rows = list(
                Expense.objects.filter(expense_date__gte=start_date, expense_date__lte=end_date, affects_pnl=True)
                .values('category__name').annotate(total=Sum('amount')).order_by('-total')
            )
            total_op_exp = quantize_money(sum((r['total'] or Decimal('0.00') for r in op_exp_rows), Decimal('0.00')))
            gross_profit = quantize_money(total_revenue - cogs)
            net_profit = quantize_money(gross_profit - total_op_exp)

            rows = [
                {'item': 'Sales Revenue (Finalized Invoices)', 'type': 'REVENUE', 'amount': quantize_money(invoiced_rev)},
                {'item': 'Other / Scrap Income', 'type': 'REVENUE', 'amount': quantize_money(other_inc)},
                {'item': 'Material Cost / COGS', 'type': 'COGS', 'amount': quantize_money(cogs)},
            ] + [{'item': f"Expense: {r['category__name']}", 'type': 'EXPENSE', 'amount': quantize_money(r['total'])} for r in op_exp_rows]

            return Response({
                'report': 'Profit & Loss Statement',
                'summary': {
                    'total_revenue': total_revenue,
                    'cogs': quantize_money(cogs),
                    'gross_profit': gross_profit,
                    'operating_expenses': total_op_exp,
                    'net_profit': net_profit,
                },
                'rows': rows,
            })

        if report_type == 'income-statement':
            qs = Income.objects.select_related('category', 'account', 'client').filter(income_date__gte=start_date, income_date__lte=end_date)
            rows = [
                {'date': i.income_date, 'category': i.category.name, 'source': i.client.name if i.client else i.notes, 'account': i.account.name, 'amount': i.amount}
                for i in qs
            ]
            total = quantize_money(qs.aggregate(s=Sum('amount'))['s'] or 0)
            return Response({'report': 'Income Statement', 'summary': {'total_income': total}, 'rows': rows})

        if report_type == 'expense-summary':
            qs = Expense.objects.select_related('category', 'account').filter(expense_date__gte=start_date, expense_date__lte=end_date)
            rows = [
                {'date': e.expense_date, 'category': e.category.name, 'paid_to': e.paid_to, 'account': e.account.name, 'affects_pnl': e.affects_pnl, 'amount': e.amount}
                for e in qs
            ]
            total = quantize_money(qs.aggregate(s=Sum('amount'))['s'] or 0)
            return Response({'report': 'Expense Summary', 'summary': {'total_expenses': total}, 'rows': rows})

        if report_type == 'client-receivables':
            rows = []
            total = Decimal('0.00')
            for c in Client.objects.all():
                bal = get_party_balance('CLIENT', c.id)
                if bal != 0:
                    total += bal
                    rows.append({'client': c.name, 'company': c.company_name, 'phone': c.phone, 'city': c.city, 'balance': bal})
            rows.sort(key=lambda x: x['balance'], reverse=True)
            return Response({'report': 'Client Receivables', 'summary': {'total_receivables': quantize_money(total)}, 'rows': rows})

        if report_type == 'receivables-aging':
            rows = []
            totals = {'0_30': Decimal('0.00'), '31_60': Decimal('0.00'), '60_plus': Decimal('0.00'), 'total': Decimal('0.00')}
            for inv in Invoice.objects.select_related('client').filter(status__in=['UNPAID', 'PARTIALLY_PAID']):
                age = (today - (inv.due_date or inv.invoice_date)).days
                b0 = inv.remaining_amount if age <= 30 else Decimal('0.00')
                b31 = inv.remaining_amount if 31 <= age <= 60 else Decimal('0.00')
                b60 = inv.remaining_amount if age > 60 else Decimal('0.00')
                totals['0_30'] += b0
                totals['31_60'] += b31
                totals['60_plus'] += b60
                totals['total'] += inv.remaining_amount
                rows.append({
                    'invoice_number': inv.invoice_number, 'client': inv.client.name,
                    'invoice_date': inv.invoice_date, 'age_days': max(0, age),
                    'days_0_30': b0, 'days_31_60': b31, 'days_60_plus': b60, 'remaining': inv.remaining_amount,
                })
            return Response({'report': 'Receivables Aging', 'summary': {k: quantize_money(v) for k, v in totals.items()}, 'rows': rows})

        if report_type == 'vendor-payables':
            rows = []
            total = Decimal('0.00')
            for v in Vendor.objects.all():
                bal = get_party_balance('VENDOR', v.id)
                if bal != 0:
                    total += bal
                    rows.append({'vendor': v.name, 'type': v.get_vendor_type_display(), 'phone': v.phone, 'payable': bal})
            rows.sort(key=lambda x: x['payable'], reverse=True)
            return Response({'report': 'Vendor Payables', 'summary': {'total_payables': quantize_money(total)}, 'rows': rows})

        if report_type in ('stock-report', 'stock-valuation'):
            mats = Material.objects.select_related('category').filter(status='ACTIVE')
            rows = [
                {
                    'sku': m.sku, 'name': m.name, 'category': m.category.name, 'unit': m.unit,
                    'current_stock': m.current_stock, 'minimum_stock': m.minimum_stock,
                    'average_cost': m.average_cost, 'stock_value': m.stock_value, 'status': m.stock_status,
                }
                for m in mats
            ]
            total_val = quantize_money(sum((r['stock_value'] for r in rows), Decimal('0.00')))
            return Response({'report': 'Stock Valuation Report', 'summary': {'total_stock_value': total_val, 'items': len(rows)}, 'rows': rows})

        if report_type == 'sales-by-customer':
            qs = (
                Invoice.objects.filter(invoice_date__gte=start_date, invoice_date__lte=end_date, status__in=['UNPAID', 'PARTIALLY_PAID', 'PAID'])
                .values('client__name').annotate(total_sales=Sum('grand_total'), paid=Sum('paid_amount'), due=Sum('remaining_amount'))
                .order_by('-total_sales')
            )
            rows = [{'client': r['client__name'], 'total_sales': quantize_money(r['total_sales']), 'paid': quantize_money(r['paid']), 'due': quantize_money(r['due'])} for r in qs]
            return Response({'report': 'Sales by Customer', 'summary': {'total_sales': quantize_money(sum((r['total_sales'] for r in rows), Decimal('0.00')))}, 'rows': rows})

        if report_type == 'sales-by-product':
            qs = (
                InvoiceItem.objects.filter(invoice__invoice_date__gte=start_date, invoice__invoice_date__lte=end_date, invoice__status__in=['UNPAID', 'PARTIALLY_PAID', 'PAID'])
                .values('description', 'unit').annotate(total_qty=Sum('quantity'), total_amount=Sum('amount'))
                .order_by('-total_amount')
            )
            rows = [{'product': r['description'], 'unit': r['unit'], 'quantity': r['total_qty'], 'total_amount': quantize_money(r['total_amount'])} for r in qs]
            return Response({'report': 'Sales by Product / Item', 'summary': {'total_sales': quantize_money(sum((r['total_amount'] for r in rows), Decimal('0.00')))}, 'rows': rows})

        if report_type == 'worker-salary':
            qs = SalarySheet.objects.select_related('worker').all()
            rows = [
                {
                    'worker': s.worker.name, 'role': s.worker.get_role_display(), 'period': f"{s.month:02d}/{s.year}",
                    'earned_salary': s.earned_salary, 'overtime': s.overtime_amount, 'advance_recovery': s.advance_recovery,
                    'net_payable': s.net_payable, 'status': s.status,
                }
                for s in qs
            ]
            total = quantize_money(sum((s.net_payable for s in qs), Decimal('0.00')))
            return Response({'report': 'Worker Salary Report', 'summary': {'total_payroll': total}, 'rows': rows})

        if report_type == 'project-profitability':
            rows = [get_project_profitability(p) for p in Project.objects.select_related('client').all()]
            total_profit = quantize_money(sum((r['project_profit'] for r in rows), Decimal('0.00')))
            return Response({'report': 'Project-Wise Profitability', 'summary': {'total_profit': total_profit}, 'rows': rows})

        if report_type in ('cash-book', 'bank-book'):
            acc_type = 'CASH' if report_type == 'cash-book' else 'BANK'
            cb = get_cash_book(start_date=start_date, end_date=end_date, account_type=acc_type)
            rows = [
                {
                    'date': t.transaction_date, 'account': t.account.name, 'reference': t.reference_number,
                    'description': t.description, 'received': t.amount if t.transaction_type == 'IN' else Decimal('0.00'),
                    'paid': t.amount if t.transaction_type == 'OUT' else Decimal('0.00'), 'balance': t.running_balance,
                }
                for t in cb['transactions']
            ]
            return Response({
                'report': 'Daily Cash Book' if acc_type == 'CASH' else 'Bank Book',
                'summary': {
                    'opening_balance': cb['opening_balance'],
                    'total_received': cb['total_received'],
                    'total_paid': cb['total_paid'],
                    'closing_balance': cb['closing_balance'],
                },
                'rows': rows,
            })

        return Response({'detail': 'Unknown report type.'}, status=400)
