import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { Plus, FileSpreadsheet, Building2, UserCheck } from 'lucide-react';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import { useGetExpensesQuery, useCreateExpenseMutation, useGetProjectsQuery } from '../sales/salesApi';
import { useGetExpenseCategoriesQuery, useCreateExpenseCategoryMutation } from '../settings/settingsApi';
import { useGetClientsQuery } from '../clients/clientsApi';
import { useGetAccountsQuery } from './accountsApi';
import { formatDate, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { exportToExcel } from '../../utils/exportUtils';
import { showToast } from '../ui/uiSlice';

const EMPTY_FORM = {
  expense_date: todayISO(),
  expense_scope: 'COMPANY',
  category: '',
  client: '',
  amount: '',
  paid_to: '',
  payment_method: 'CASH',
  account: '',
  project: '',
  reference: '',
  notes: '',
  is_recurring: false,
};

export default function ExpensesPage() {
  const dispatch = useDispatch();
  const [openAdd, setOpenAdd] = useState(false);
  const [scopeFilter, setScopeFilter] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [addingNewCat, setAddingNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  const { data, isLoading } = useGetExpensesQuery({
    page_size: 100,
    expense_scope: scopeFilter || undefined,
  });
  const { data: cats } = useGetExpenseCategoriesQuery({ page_size: 100 });
  const { data: activeClientsData } = useGetClientsQuery({ status: 'ACTIVE', page_size: 200 });
  const { data: accounts } = useGetAccountsQuery({ page_size: 50 });
  const { data: projects } = useGetProjectsQuery({ page_size: 100 });
  const [createExpense, { isLoading: saving }] = useCreateExpenseMutation();
  const [createExpenseCategory, { isLoading: addingCat }] = useCreateExpenseCategoryMutation();

  const rows = data?.results || [];
  const allCats = cats?.results || [];
  const companyCats = allCats.filter((c) => !c.scope || c.scope === 'COMPANY');
  const customerCats = allCats.filter((c) => c.scope === 'CUSTOMER');
  const activeClients = activeClientsData?.results || [];

  const handleScopeChange = (_, nextScope) => {
    if (!nextScope) return;
    setAddingNewCat(false);
    setNewCatName('');
    setForm({
      ...form,
      expense_scope: nextScope,
      category: '',
      client: '',
    });
  };

  const handleAddNewCategory = async () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    try {
      const created = await createExpenseCategory({
        name: trimmed,
        scope: 'CUSTOMER',
      }).unwrap();
      setForm({ ...form, category: created.id });
      setNewCatName('');
      setAddingNewCat(false);
      dispatch(showToast({ message: `Category "${created.name}" added.` }));
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        project: form.project || null,
        client: form.expense_scope === 'CUSTOMER' ? form.client : null,
      };
      await createExpense(payload).unwrap();
      dispatch(
        showToast({
          message:
            form.expense_scope === 'CUSTOMER'
              ? 'Customer expense recorded! Account & customer ledger updated.'
              : 'Expense recorded & account updated.',
        })
      );
      setOpenAdd(false);
      setAddingNewCat(false);
      setNewCatName('');
      setForm({ ...EMPTY_FORM, expense_date: todayISO() });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader
        title="Expenses"
        subtitle="Track company operating expenses and customer-charged expenses with automatic ledger sync."
        breadcrumbs={[{ label: 'Finance' }, { label: 'Expenses' }]}
        action={{
          label: 'Add Expense',
          icon: <Plus size={16} />,
          onClick: () => {
            setForm({ ...EMPTY_FORM, expense_date: todayISO() });
            setAddingNewCat(false);
            setNewCatName('');
            setOpenAdd(true);
          },
        }}
        secondaryActions={
          <Stack direction="row" spacing={1} alignItems="center">
            <TextField
              select
              size="small"
              label="Expense Type"
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              sx={{ minWidth: 165, bgcolor: '#FFFFFF' }}
            >
              <MenuItem value="">All Expenses</MenuItem>
              <MenuItem value="COMPANY">Company Expenses</MenuItem>
              <MenuItem value="CUSTOMER">Customer Expenses</MenuItem>
            </TextField>
            <Button
              variant="outlined"
              startIcon={<FileSpreadsheet size={15} />}
              onClick={() =>
                exportToExcel({
                  filename: 'Expenses-Report.xlsx',
                  sheetName: 'Expenses',
                  columns: [
                    { header: 'Date', accessor: 'expense_date' },
                    { header: 'Type', accessor: 'expense_scope' },
                    { header: 'Category', accessor: 'category_name' },
                    { header: 'Customer', accessor: 'client_name' },
                    { header: 'Paid To', accessor: 'paid_to' },
                    { header: 'Account', accessor: 'account_name' },
                    { header: 'Project', accessor: 'project_job' },
                    { header: 'Amount (PKR)', accessor: 'amount' },
                  ],
                  rows,
                })
              }
            >
              Export Excel
            </Button>
          </Stack>
        }
      />

      <DataTable
        loading={isLoading}
        rows={rows}
        columns={[
          { id: 'expense_date', label: 'Date', render: (r) => formatDate(r.expense_date) },
          {
            id: 'expense_scope',
            label: 'Type',
            render: (r) => (
              <StatusBadge
                status={r.expense_scope === 'CUSTOMER' ? 'IN_PROGRESS' : 'DRAFT'}
                label={r.expense_scope === 'CUSTOMER' ? 'Customer' : 'Company'}
              />
            ),
          },
          { id: 'category_name', label: 'Category', render: (r) => <Typography fontWeight={600}>{r.category_name}</Typography> },
          {
            id: 'paid_to',
            label: 'Paid To / Customer',
            render: (r) => (
              <Box>
                <Typography fontSize="0.84rem" fontWeight={r.client_name ? 600 : 400}>
                  {r.client_name || r.paid_to || '—'}
                </Typography>
                {r.client_name && r.paid_to && r.paid_to !== r.client_name && (
                  <Typography variant="caption" color="text.secondary">
                    Paid to: {r.paid_to}
                  </Typography>
                )}
              </Box>
            ),
          },
          { id: 'account_name', label: 'Account' },
          { id: 'project_job', label: 'Project', render: (r) => r.project_job || '—' },
          { id: 'source_type', label: 'Source', render: (r) => <StatusBadge status={r.affects_pnl ? 'UNPAID' : 'DRAFT'} label={r.source_type.replace('_', ' ')} /> },
          { id: 'amount', label: 'Amount', align: 'right', render: (r) => <Typography fontWeight={700} color="#C81E1E">{formatPKR(r.amount)}</Typography> },
        ]}
      />

      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>
            {form.expense_scope === 'CUSTOMER' ? 'Record Customer Expense' : 'Record Company Expense'}
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {/* Top Toggle: Company Expense vs Customer Expense */}
              <ToggleButtonGroup
                exclusive
                fullWidth
                color="primary"
                value={form.expense_scope}
                onChange={handleScopeChange}
              >
                <ToggleButton value="COMPANY" sx={{ gap: 1, fontWeight: 600 }}>
                  <Building2 size={16} /> Company Expense
                </ToggleButton>
                <ToggleButton value="CUSTOMER" sx={{ gap: 1, fontWeight: 600 }}>
                  <UserCheck size={16} /> Customer Expense
                </ToggleButton>
              </ToggleButtonGroup>

              <TextField
                label="Date"
                type="date"
                InputLabelProps={{ shrink: true }}
                required
                value={form.expense_date}
                onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
              />

              {form.expense_scope === 'COMPANY' ? (
                <TextField
                  select
                  required
                  label="Expense Category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {companyCats.map((c) => (
                    <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                  ))}
                </TextField>
              ) : (
                <>
                  <TextField
                    select
                    required
                    label="Select Active Customer"
                    value={form.client}
                    onChange={(e) => setForm({ ...form, client: e.target.value })}
                  >
                    {activeClients.map((c) => (
                      <MenuItem key={c.id} value={c.id}>
                        {c.name}{c.company_name ? ` — ${c.company_name}` : ''} (Bal: {formatPKR(c.current_balance)})
                      </MenuItem>
                    ))}
                  </TextField>

                  <TextField
                    select
                    required
                    label="Customer Expense Category"
                    value={form.category}
                    onChange={(e) => {
                      if (e.target.value === '__ADD_NEW__') {
                        setAddingNewCat(true);
                      } else {
                        setAddingNewCat(false);
                        setForm({ ...form, category: e.target.value });
                      }
                    }}
                  >
                    {customerCats.map((c) => (
                      <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                    ))}
                    <MenuItem value="__ADD_NEW__" sx={{ color: 'primary.main', fontWeight: 600 }}>
                      + Add New Option...
                    </MenuItem>
                  </TextField>

                  {addingNewCat && (
                    <Stack direction="row" spacing={1} alignItems="center">
                      <TextField
                        fullWidth
                        size="small"
                        label="New Category Name"
                        placeholder="e.g. Fitting / Crane Charges"
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                      />
                      <Button
                        variant="contained"
                        size="small"
                        disabled={addingCat || !newCatName.trim()}
                        onClick={handleAddNewCategory}
                      >
                        {addingCat ? 'Adding...' : 'Add'}
                      </Button>
                      <Button
                        size="small"
                        onClick={() => {
                          setAddingNewCat(false);
                          setNewCatName('');
                        }}
                      >
                        Cancel
                      </Button>
                    </Stack>
                  )}

                  <Alert severity="info" sx={{ py: 0.5 }}>
                    This amount will automatically be added (debited) to the selected customer&apos;s ledger.
                  </Alert>
                </>
              )}

              <TextField
                label="Amount (PKR)"
                type="number"
                inputProps={{ step: '0.01', min: '0.01' }}
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
              <TextField
                label={form.expense_scope === 'CUSTOMER' ? 'Paid To (Optional — e.g. Driver / Supplier)' : 'Paid To'}
                required={form.expense_scope === 'COMPANY'}
                value={form.paid_to}
                onChange={(e) => setForm({ ...form, paid_to: e.target.value })}
              />
              <TextField
                select
                required
                label="Paid From Account"
                value={form.account}
                onChange={(e) => setForm({ ...form, account: e.target.value })}
              >
                {(accounts?.results || []).map((a) => (
                  <MenuItem key={a.id} value={a.id}>
                    {a.name} ({formatPKR(a.current_balance)})
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Link to Project (Optional)"
                value={form.project}
                onChange={(e) => setForm({ ...form, project: e.target.value })}
              >
                <MenuItem value="">General / Overhead</MenuItem>
                {(projects?.results || []).map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.job_number} - {p.client_name}
                  </MenuItem>
                ))}
              </TextField>
              {form.expense_scope === 'COMPANY' && (
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={form.is_recurring}
                      onChange={(e) => setForm({ ...form, is_recurring: e.target.checked })}
                    />
                  }
                  label="Mark as Monthly Recurring Expense"
                />
              )}
              <TextField
                label="Notes"
                multiline
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? 'Saving...' : 'Save Expense'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
