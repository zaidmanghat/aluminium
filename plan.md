# AluWorks Manager — Master Architecture & Implementation Plan

## 1. Project Overview & Architecture

**AluWorks Manager** is a full-stack ERP management system built for an Aluminium & Glass Works company specializing in design, manufacturing, installation, repair, and replacement of aluminium doors and windows.

- **Frontend**: React.js (JavaScript, Vite), Material UI (MUI v6), Redux Toolkit + RTK Query (standard `fetchBaseQuery`, no Axios), React Router DOM v6, React Hook Form + Yup v1, Recharts, Lucide React, Day.js, jsPDF + jspdf-autotable, SheetJS (`xlsx`), `file-saver`. No Tailwind CSS.
- **Backend**: Python 3.13, Django 5.x, Django REST Framework, PostgreSQL, SimpleJWT, `django-filter`, `drf-spectacular` (Swagger/OpenAPI), Pillow, ReportLab, OpenPyXL, `django-cors-headers`.
- **Database**: PostgreSQL with `DecimalField(max_digits=14, decimal_places=2)` for monetary amounts and `DecimalField(max_digits=14, decimal_places=3)` for quantities, proper foreign keys, database indexes, constraints, soft deletion (`is_deleted`), immutable ledger entries, and `transaction.atomic()` for all multi-table financial and inventory mutations.
- **Currency**: PKR (default), 2 decimal places, with amount-to-words conversion.

### Brand Design System
- **Regal Navy**: `#134074` (Primary buttons, key accents)
- **Oxford Navy**: `#13315C` (Collapsible sidebar)
- **Prussian Blue**: `#0B2545` (Deep accents, dark headers)
- **Powder Blue**: `#8DA9C4` (Secondary accents, charts, subtle borders)
- **Mint Cream**: `#EEF4ED` (Selected row/nav tint, soft highlights)
- **Page Background**: `#F5F7FA`, **Surface**: `#FFFFFF`, **Border**: `#E4EAF0`
- **Text Primary**: `#172B45`, **Text Secondary**: `#64748B`

---

## 2. Backend Structure

```text
backend/
├── config/
│   ├── settings.py          # Environment-driven settings (PostgreSQL, DRF, JWT, CORS, Spectacular)
│   ├── urls.py              # Root URL router + Swagger/ReDoc + media serving
│   ├── wsgi.py
│   └── asgi.py
├── common/
│   ├── models.py            # BaseModel (created_at, updated_at, created_by, is_deleted, soft-delete manager)
│   ├── permissions.py       # Role-based DRF permissions (ADMIN, ACCOUNTANT, STORE_MANAGER, STAFF)
│   ├── pagination.py        # StandardPageNumberPagination (server-side pagination)
│   ├── exceptions.py        # Consistent API error envelope
│   └── utilities.py         # PKR amount-to-words, safe document numbering, audit helper, PDF/Excel helpers
├── apps/
│   ├── accounts_auth/       # Custom User model, Role, Permission, JWT Login/Logout/Profile/ChangePassword, User CRUD
│   ├── settings_app/        # CompanySetting, NumberingSequence, IncomeCategory, ExpenseCategory, Unit
│   ├── audit/               # AuditLog model & read-only viewer API
│   ├── cash_accounts/       # Account (Cash/Bank/Wallet), AccountTransaction, AccountTransfer, Daily Cash Book
│   ├── clients/             # Client CRUD, Client Ledger, Client Summary, PDF/Excel Statement
│   ├── vendors/             # Vendor CRUD, Vendor Ledger, Vendor Summary, PDF/Excel Statement
│   ├── inventory/           # MaterialCategory, Material, StockMovement, StockAdjustment, Low Stock & Valuation
│   ├── purchases/           # Purchase, PurchaseItem, PurchaseReturn, PurchaseReturnItem (transactional stock + ledger)
│   ├── projects/            # Quotation, QuotationItem, Project, ProjectItem, ProjectMaterialConsumption, Profitability
│   ├── challans/            # DeliveryChallan, ChallanItem, ChallanReturn (stock deduction on dispatch, PDF)
│   ├── invoices/            # Invoice, InvoiceItem, InvoiceChallan (immutability on finalize, ledger debit, PDF)
│   ├── payments/            # Payment (Client Receipt / Vendor Payment), PaymentAllocation (partial/advance/multi-invoice)
│   ├── ledgers/             # Immutable LedgerEntry (CLIENT / VENDOR / WORKER) + running balance service
│   ├── finance/             # Income, Expense, RecurringExpense (auto-linked, zero double-counting)
│   ├── workers/             # Worker, Attendance, WorkerAdvance, SalarySheet, Payslip PDF
│   └── reports/             # Dashboard KPIs & Charts + all 14 Financial/Inventory/Project/Party Reports + PDF/Excel
├── management/              # Seed demo data command (`python manage.py seed_demo_data`)
├── manage.py
├── requirements.txt
└── .env.example
```

---

## 3. Frontend Structure

```text
frontend/
├── src/
│   ├── app/
│   │   ├── store.js         # Redux store (authSlice, uiSlice, api reducer/middleware)
│   │   └── router.jsx       # Lazy-loaded routes with RoleProtectedRoute
│   ├── theme/
│   │   └── theme.js         # MUI theme matching exact AluWorks colour tokens & typography
│   ├── services/
│   │   └── api.js           # RTK Query baseApi with JWT auth header + automatic token refresh
│   ├── layouts/
│   │   └── MainLayout.jsx   # Collapsible Oxford Navy sidebar, topbar, breadcrumbs, global search, notifications, profile
│   ├── components/
│   │   ├── common/          # PageHeader, DataTable, StatusBadge, KpiCard, ConfirmDialog, EmptyState, LoadingSkeleton, FilterBar
│   │   ├── forms/           # Reusable Formik/RHF MUI form wrappers
│   │   └── pdf/             # Reusable A4 PDF print/download & Excel export utilities
│   ├── features/
│   │   ├── auth/            # Login, Profile, Change Password, authSlice
│   │   ├── dashboard/       # 11 KPI cards, 5 Recharts charts, widgets, date filters
│   │   ├── clients/         # Client List/Form/Detail (Overview, Ledger, Invoices, Payments, Projects, Statement)
│   │   ├── vendors/         # Vendor List/Form/Detail (Overview, Ledger, Purchases, Payments, Statement)
│   │   ├── inventory/       # Categories, Material Master, Stock Overview, Movements, Adjustments, Low Stock
│   │   ├── purchases/       # Purchases List/Create/Detail, Purchase Returns
│   │   ├── quotations/      # Quotations List/Create/Detail/Convert to Project/PDF
│   │   ├── projects/        # Projects List/Create/Detail (Items, Material Consumption, Expenses, Labour, Challans, Invoices, Profitability)
│   │   ├── challans/        # Delivery Challans List/Create/Detail/Dispatch/Return/Convert to Invoice/PDF
│   │   ├── invoices/        # Invoices List/Create/Detail/Finalize/Cancel/PDF/WhatsApp
│   │   ├── payments/        # Receive Customer Payments, Make Vendor Payments, Allocations
│   │   ├── finance/         # Income, Expenses, Cash & Bank Accounts, Account Transfers, Cash Book
│   │   ├── workers/         # Workers, Attendance Calendar, Advances, Salary Sheets, Payslips
│   │   ├── reports/         # 14 Reports Centre with Date Filters, Print, PDF & Excel Export
│   │   └── settings/        # Company Profile, Numbering, Categories, Users, Roles & Permissions, Audit Logs
│   ├── utils/
│   │   ├── formatters.js    # PKR currency formatting, dates, amount-to-words, WhatsApp link builder
│   │   └── exportUtils.js   # XLSX + jsPDF A4 branded document generators
│   ├── App.jsx
│   └── main.jsx
├── package.json
├── vite.config.js
└── .env.example
```

---

## 4. Database Design & Key Models

All core entities inherit `BaseModel` (`created_at`, `updated_at`, `created_by`, `is_deleted`).
- **Auth & RBAC**: `User` (email login, `role` in `ADMIN`, `ACCOUNTANT`, `STORE_MANAGER`, `STAFF`, `custom_permissions` JSON), `AuditLog` (user, action, entity_type, entity_id, before_data, after_data, timestamp).
- **Settings**: `CompanySetting` (singleton company profile, logo, bank details, tax rate, prefixes, terms), `DocumentSequence` (atomic `select_for_update` year-based sequence counter for `INV-YYYY-0001`, `DC-YYYY-0001`, `QT-YYYY-0001`, `JOB-YYYY-0001`, `PUR-YYYY-0001`, `PAY-YYYY-0001`), `IncomeCategory`, `ExpenseCategory`.
- **Accounts**: `Account` (name, account_type, opening_balance, current_balance), `AccountTransaction` (immutable IN/OUT ledger per account), `AccountTransfer` (atomic debit source + credit destination, no income/expense).
- **Parties**: `Client` (opening_balance, balance derived from ledger), `Vendor` (vendor_type, opening_balance, balance derived from ledger).
- **Immutable Ledger**: `LedgerEntry` (party_type `CLIENT`/`VENDOR`/`WORKER`, party_id, entry_date, reference_type, reference_id, reference_number, description, debit, credit, running_balance, is_reversal).
- **Inventory**: `MaterialCategory`, `Material` (sku, unit, spec, size, colour, thickness, purchase_price, selling_price, min_stock, current_stock, average_cost), `StockMovement` (PURCHASE_IN, DELIVERY_OUT, PROJECT_CONSUMPTION, PURCHASE_RETURN, CUSTOMER_RETURN, WASTAGE, ADJUSTMENT), `StockAdjustment`.
- **Purchases**: `Purchase`, `PurchaseItem`, `PurchaseReturn`, `PurchaseReturnItem`.
- **Projects & Quotations**: `Quotation`, `QuotationItem`, `Project`, `ProjectItem`, `ProjectMaterialConsumption`.
- **Challans & Invoices**: `DeliveryChallan`, `ChallanItem`, `ChallanReturn`, `Invoice`, `InvoiceItem`, `InvoiceChallan`.
- **Payments & Finance**: `Payment` (CUSTOMER_RECEIPT / VENDOR_PAYMENT), `PaymentAllocation` (invoice or purchase allocation), `Income`, `Expense` (optional project link, optional recurring flag).
- **Workers**: `Worker` (role, salary_type, salary_rate), `Attendance` (unique per worker+date, status, overtime_hours), `WorkerAdvance` (advance/loan + recovered_amount), `SalarySheet` (unique per worker+month+year, earned, overtime, bonus, absent_deduction, other_deduction, advance_recovery, net_payable, status).

---

## 5. Core Business Logic & Accounting Rules

1. **Client Balance** = `Opening Balance + Total Finalized Invoices - Total Payments Received` (+ positive = customer owes company).
2. **Vendor Balance** = `Opening Balance + Total Confirmed Purchases - Total Purchase Returns - Total Payments Made` (+ positive = company owes vendor).
3. **Zero Double-Counting in P&L**:
   - Inventory purchases increase Asset (Stock) and Vendor Payable. They are NOT immediately booked as operating expense in P&L when paid; instead, **Cost of Goods Sold (COGS)** / Project Material Consumption or Purchase Cost is cleanly separated from Supplier Cash Payments. Supplier payments reduce Vendor Payable and Cash/Bank Account (recorded in Cash Flow / Expense Cash Outflow log with `affects_pnl=False` for supplier settlements so P&L never double-counts).
   - Customer Payments create Client Ledger Credit + Account Deposit + Income record (for Cash Basis / Receipts tracking), while P&L Revenue is accurately computed from Finalized Invoices + Other/Scrap Income, avoiding double-counting.
4. **Stock Integrity**:
   - Negative stock is strictly blocked (`ValidationError` inside `transaction.atomic()` with `select_for_update()`).
   - Purchase confirmation increases stock & updates weighted average cost (`(old_qty*old_avg + new_qty*new_rate) / (old_qty + new_qty)`).
   - Purchase return decreases stock (validating available stock) and credits vendor ledger.
   - Challan dispatch & Project Material Consumption decrease stock (validating available stock).
5. **Document Immutability**:
   - Finalized Invoices and Dispatched/Delivered Challans cannot be edited directly. Corrections require Cancellation (which creates reversing ledger/stock entries) or Returns.
6. **Worker Payroll**:
   - Monthly / Daily / Per-Piece / Per-Project salary calculation with attendance deductions, overtime, bonus, and automatic advance recovery (capped at outstanding advance and payable amount).
   - Salary payment atomically creates Expense, AccountTransaction (OUT), Worker Ledger entry, updates Advance recovered amount, and marks SalarySheet as PAID.

---

## 6. API Architecture

Base path: `/api/v1/`
- `/auth/` — `login/`, `refresh/`, `logout/`, `me/`, `change-password/`
- `/users/` — User CRUD & role/permission management
- `/settings/` — `company/`, `income-categories/`, `expense-categories/`
- `/audit-logs/` — Read-only filterable audit trail
- `/accounts/` — Accounts CRUD, `transactions/`, `transfers/`, `cash-book/`
- `/clients/` — Client CRUD, `{id}/ledger/`, `{id}/summary/`, `{id}/statement/`
- `/vendors/` — Vendor CRUD, `{id}/ledger/`, `{id}/summary/`, `{id}/statement/`
- `/inventory/` — `categories/`, `materials/`, `movements/`, `adjustments/`, `low-stock/`, `valuation/`
- `/purchases/` — Purchases CRUD + `{id}/confirm/`, `returns/`
- `/quotations/` — Quotations CRUD + `{id}/convert-to-project/`
- `/projects/` — Projects CRUD + `{id}/consumptions/`, `{id}/profitability/`
- `/challans/` — Challans CRUD + `{id}/dispatch/`, `{id}/deliver/`, `{id}/return/`, `{id}/convert-to-invoice/`
- `/invoices/` — Invoices CRUD + `{id}/finalize/`, `{id}/cancel/`
- `/payments/` — Customer Receipts & Vendor Payments with multi-document allocation
- `/finance/` — `income/`, `expenses/`
- `/workers/` — Workers CRUD, `attendance/`, `attendance/bulk/`, `advances/`, `salaries/`, `salaries/generate/`, `salaries/{id}/approve/`, `salaries/{id}/pay/`
- `/reports/` — `dashboard/`, `profit-loss/`, `income-statement/`, `expense-summary/`, `client-receivables/`, `receivables-aging/`, `vendor-payables/`, `stock-report/`, `stock-valuation/`, `sales-by-customer/`, `sales-by-product/`, `worker-salary/`, `project-profitability/`, `cash-book/`, `bank-book/`
- `/docs/` — Swagger UI (`drf-spectacular`) and `/schema/` OpenAPI JSON.

---

## 7. Implementation Order (Phased)

- **Phase 1: Foundation** — Project initialization, PostgreSQL setup, `accounts_auth`, `settings_app`, `audit`, `cash_accounts`, MUI theme, MainLayout, Auth flow, Settings & Accounts UI.
- **Phase 2: Parties & Inventory** — `ledgers`, `clients`, `vendors`, `inventory`, `purchases` (including returns, stock movements, adjustments) + full React pages & detail tabs.
- **Phase 3: Sales & Projects** — `projects` (quotations, projects, costing, consumption), `challans`, `invoices`, `payments` + full React pages, A4 PDF templates & WhatsApp share.
- **Phase 4: Financial Management** — `finance` (income, expenses, recurring expenses), cash/bank books, account transfers + full React pages.
- **Phase 5: Workers** — `workers` (profiles, attendance calendar, advances, salary sheets, payslips) + full React pages.
- **Phase 6: Reports, Dashboard & Finalization** — `reports` (live Dashboard with 11 KPIs + 5 charts + widgets, 14 reports with PDF/Excel), demo seed command, comprehensive backend & frontend tests, README & deployment docs, full end-to-end verification.

---

## 8. Testing Strategy

- **Backend (Django `APITestCase`)**: Unit & integration tests covering authentication, role permissions, client/vendor ledger balances, purchase confirmation & weighted average cost, purchase returns, negative stock prevention, challan dispatch & returns, project consumption & profitability, invoice finalization & immutability, partial/advance/multi-invoice payments, account balances & transfers, salary calculation & advance recovery, and audit log creation.
- **Frontend (Vitest + React Testing Library + Production Build)**: Component and form validation tests, utility/formatter tests, and clean `vite build` verification.
- **End-to-End Verification**: Run PostgreSQL migrations, execute `seed_demo_data`, start Django and Vite servers, verify live API endpoints, Swagger docs, and UI rendering.
