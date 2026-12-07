# AluWorks Manager — Aluminium & Glass Works ERP

Complete production-ready ERP management system built for companies that design, manufacture, install, repair, and replace aluminium doors and windows.

## Tech Stack
- **Frontend**: React.js (JavaScript, Vite), Material UI (MUI v6), Redux Toolkit + RTK Query (fetch-based), React Router DOM, React Hook Form + Yup v1, Recharts, Lucide React, Day.js, jsPDF + jspdf-autotable, SheetJS (`xlsx`), File Saver.
- **Backend**: Python 3.13, Django 5.1, Django REST Framework, PostgreSQL, SimpleJWT, django-filter, drf-spectacular (OpenAPI/Swagger), Pillow, ReportLab, OpenPyXL.

## Modules Included (All 13 Modules)
1. **Executive Dashboard** — 11 real-time KPI cards, 5 Recharts visualizations, low-stock alerts, pending invoices, recent projects, date filters.
2. **Clients & Client Ledger** — CRUD, immutable ledger, running balances, PDF/Excel statements, WhatsApp sharing.
3. **Vendors & Vendor Ledger** — Aluminium/Glass/Hardware suppliers, payable ledgers, PDF/Excel statements.
4. **Raw Material & Inventory** — Categories, SKU master, weighted average costing, stock movements, adjustments, negative stock prevention, low-stock & valuation reports.
5. **Purchases & Purchase Returns** — Multi-line supplier bills, transactional stock + ledger updates, supplier adjustments & cash refunds.
6. **Quotations & Projects / Costing** — Door/window specifications, one-click conversion to projects (zero duplicate financial entries), material consumption, project profitability.
7. **Delivery Challans** — Stock deduction on dispatch, immutability, partial returns, A4 PDF challans.
8. **Invoices** — Finalization with Client Ledger debit, immutability, cancellation reversals, A4 PDF with PKR amount-in-words & bank details, WhatsApp share.
9. **Payments & Allocations** — Customer receipts (partial, advance, invoice-allocated) & Vendor payments.
10. **Income & Expenses** — Auto-linked customer receipts & salary expenses, recurring expenses, zero P&L double-counting.
11. **Cash & Bank Accounts** — Cash, Bank, Easypaisa, JazzCash wallets, account transfers, Daily Cash Book.
12. **Workers, Attendance & Payroll** — Profiles, daily attendance, advances/loans with automatic FIFO recovery, monthly salary sheets, A4 PDF payslips.
13. **Reports Centre & System Settings** — All 14 financial/party/inventory/payroll/project reports with PDF & Excel export, company branding, numbering prefixes, user management, RBAC matrix, and Audit Logs.

## Quick Start
See [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md) for full setup and deployment instructions.
