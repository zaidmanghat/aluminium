import React, { useState } from 'react';
import {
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
  Typography,
} from '@mui/material';
import { Plus, FileSpreadsheet } from 'lucide-react';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import { useGetExpensesQuery, useCreateExpenseMutation, useGetProjectsQuery } from '../sales/salesApi';
import { useGetExpenseCategoriesQuery } from '../settings/settingsApi';
import { useGetAccountsQuery } from './accountsApi';
import { formatDate, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { exportToExcel } from '../../utils/exportUtils';
import { showToast } from '../ui/uiSlice';

export default function ExpensesPage() {
  const dispatch = useDispatch();
  const [openAdd, setOpenAdd] = useState(false);
  const [form, setForm] = useState({
    expense_date: todayISO(), category: '', amount: '', paid_to: '', payment_method: 'CASH',
    account: '', project: '', reference: '', notes: '', is_recurring: false,
  });

  const { data, isLoading } = useGetExpensesQuery({ page_size: 100 });
  const { data: cats } = useGetExpenseCategoriesQuery({ page_size: 100 });
  const { data: accounts } = useGetAccountsQuery({ page_size: 50 });
  const { data: projects } = useGetProjectsQuery({ page_size: 100 });
  const [createExpense, { isLoading: saving }] = useCreateExpenseMutation();

  const rows = data?.results || [];

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await createExpense({ ...form, project: form.project || null }).unwrap();
      dispatch(showToast({ message: 'Expense recorded & account updated.' }));
      setOpenAdd(false);
      setForm({
        expense_date: todayISO(), category: '', amount: '', paid_to: '', payment_method: 'CASH',
        account: '', project: '', reference: '', notes: '', is_recurring: false,
      });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader
        title="Expenses"
        subtitle="Track operational, site, utility, salary, and recurring expenses with zero P&L double-counting."
        breadcrumbs={[{ label: 'Finance' }, { label: 'Expenses' }]}
        action={{ label: 'Add Expense', icon: <Plus size={16} />, onClick: () => setOpenAdd(true) }}
        secondaryActions={
          <Button
            variant="outlined"
            startIcon={<FileSpreadsheet size={15} />}
            onClick={() =>
              exportToExcel({
                filename: 'Expenses-Report.xlsx',
                sheetName: 'Expenses',
                columns: [
                  { header: 'Date', accessor: 'expense_date' },
                  { header: 'Category', accessor: 'category_name' },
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
        }
      />

      <DataTable
        loading={isLoading}
        rows={rows}
        columns={[
          { id: 'expense_date', label: 'Date', render: (r) => formatDate(r.expense_date) },
          { id: 'category_name', label: 'Category', render: (r) => <Typography fontWeight={600}>{r.category_name}</Typography> },
          { id: 'paid_to', label: 'Paid To', render: (r) => r.paid_to || '—' },
          { id: 'account_name', label: 'Account' },
          { id: 'project_job', label: 'Project', render: (r) => r.project_job || '—' },
          { id: 'source_type', label: 'Source', render: (r) => <StatusBadge status={r.affects_pnl ? 'UNPAID' : 'DRAFT'} label={r.source_type.replace('_', ' ')} /> },
          { id: 'amount', label: 'Amount', align: 'right', render: (r) => <Typography fontWeight={700} color="#C81E1E">{formatPKR(r.amount)}</Typography> },
        ]}
      />

      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>Record Operating Expense</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField label="Date" type="date" InputLabelProps={{ shrink: true }} required value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} />
              <TextField select required label="Expense Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {(cats?.results || []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
              </TextField>
              <TextField label="Amount (PKR)" type="number" inputProps={{ step: '0.01', min: '0.01' }} required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              <TextField label="Paid To" required value={form.paid_to} onChange={(e) => setForm({ ...form, paid_to: e.target.value })} />
              <TextField select required label="Paid From Account" value={form.account} onChange={(e) => setForm({ ...form, account: e.target.value })}>
                {(accounts?.results || []).map((a) => <MenuItem key={a.id} value={a.id}>{a.name} ({formatPKR(a.current_balance)})</MenuItem>)}
              </TextField>
              <TextField select label="Link to Project (Optional)" value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })}>
                <MenuItem value="">General / Overhead</MenuItem>
                {(projects?.results || []).map((p) => <MenuItem key={p.id} value={p.id}>{p.job_number} - {p.client_name}</MenuItem>)}
              </TextField>
              <FormControlLabel control={<Checkbox checked={form.is_recurring} onChange={(e) => setForm({ ...form, is_recurring: e.target.checked })} />} label="Mark as Monthly Recurring Expense" />
              <TextField label="Notes" multiline rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>Save Expense</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
