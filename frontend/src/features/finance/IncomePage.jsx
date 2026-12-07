import React, { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid2 as Grid,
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
import { useGetIncomesQuery, useCreateIncomeMutation } from '../sales/salesApi';
import { useGetIncomeCategoriesQuery } from '../settings/settingsApi';
import { useGetAccountsQuery } from './accountsApi';
import { formatDate, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { exportToExcel } from '../../utils/exportUtils';
import { showToast } from '../ui/uiSlice';

export default function IncomePage() {
  const dispatch = useDispatch();
  const [openAdd, setOpenAdd] = useState(false);
  const [form, setForm] = useState({
    income_date: todayISO(), category: '', amount: '', payment_method: 'CASH', account: '', reference: '', notes: '',
  });

  const { data, isLoading } = useGetIncomesQuery({ page_size: 100 });
  const { data: cats } = useGetIncomeCategoriesQuery({ page_size: 100 });
  const { data: accounts } = useGetAccountsQuery({ page_size: 50 });
  const [createIncome, { isLoading: saving }] = useCreateIncomeMutation();

  const rows = data?.results || [];

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await createIncome(form).unwrap();
      dispatch(showToast({ message: 'Income recorded & account updated.' }));
      setOpenAdd(false);
      setForm({ income_date: todayISO(), category: '', amount: '', payment_method: 'CASH', account: '', reference: '', notes: '' });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader
        title="Income & Receipts"
        subtitle="Track automatically linked customer payments, scrap sales, and miscellaneous income."
        breadcrumbs={[{ label: 'Finance' }, { label: 'Income' }]}
        action={{ label: 'Add Income', icon: <Plus size={16} />, onClick: () => setOpenAdd(true) }}
        secondaryActions={
          <Button
            variant="outlined"
            startIcon={<FileSpreadsheet size={15} />}
            onClick={() =>
              exportToExcel({
                filename: 'Income-Report.xlsx',
                sheetName: 'Income',
                columns: [
                  { header: 'Date', accessor: 'income_date' },
                  { header: 'Category', accessor: 'category_name' },
                  { header: 'Account', accessor: 'account_name' },
                  { header: 'Method', accessor: 'payment_method' },
                  { header: 'Reference', accessor: 'reference' },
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
          { id: 'income_date', label: 'Date', render: (r) => formatDate(r.income_date) },
          { id: 'category_name', label: 'Category', render: (r) => <Typography fontWeight={600}>{r.category_name}</Typography> },
          { id: 'client_name', label: 'Client / Source', render: (r) => r.client_name || r.notes || '—' },
          { id: 'account_name', label: 'Account' },
          { id: 'payment_method', label: 'Method' },
          { id: 'source_type', label: 'Origin', render: (r) => <StatusBadge status={r.source_type === 'CUSTOMER_PAYMENT' ? 'APPROVED' : 'ACTIVE'} label={r.source_type.replace('_', ' ')} /> },
          { id: 'amount', label: 'Amount', align: 'right', render: (r) => <Typography fontWeight={700} color="#16794F">{formatPKR(r.amount)}</Typography> },
        ]}
      />

      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>Record Other / Scrap Income</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField label="Date" type="date" InputLabelProps={{ shrink: true }} required value={form.income_date} onChange={(e) => setForm({ ...form, income_date: e.target.value })} />
              <TextField select required label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {(cats?.results || []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
              </TextField>
              <TextField label="Amount (PKR)" type="number" inputProps={{ step: '0.01', min: '0.01' }} required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              <TextField select required label="Deposit Account" value={form.account} onChange={(e) => setForm({ ...form, account: e.target.value })}>
                {(accounts?.results || []).map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
              </TextField>
              <TextField select label="Payment Method" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
                <MenuItem value="CASH">Cash</MenuItem>
                <MenuItem value="BANK">Bank</MenuItem>
                <MenuItem value="ONLINE">Online</MenuItem>
              </TextField>
              <TextField label="Reference" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
              <TextField label="Notes" multiline rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>Save Income</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
