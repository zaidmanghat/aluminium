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
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { Plus } from 'lucide-react';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import { useGetPaymentsQuery, useCreatePaymentMutation, useGetInvoicesQuery } from '../sales/salesApi';
import { useGetClientsQuery } from '../clients/clientsApi';
import { useGetVendorsQuery } from '../vendors/vendorsApi';
import { useGetAccountsQuery } from '../finance/accountsApi';
import { formatDate, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { showToast } from '../ui/uiSlice';

export default function PaymentsPage() {
  const dispatch = useDispatch();
  const [tab, setTab] = useState(0);
  const [openModal, setOpenModal] = useState(null); // 'CUSTOMER_RECEIPT' or 'VENDOR_PAYMENT'
  const [form, setForm] = useState({
    payment_date: todayISO(), client: '', vendor: '', amount: '',
    payment_method: 'CASH', account: '', reference: '', notes: '', invoice_id: '',
  });

  const { data: paymentsData, isLoading } = useGetPaymentsQuery({ page_size: 100 });
  const { data: clientsData } = useGetClientsQuery({ page_size: 200 });
  const { data: vendorsData } = useGetVendorsQuery({ page_size: 200 });
  const { data: accountsData } = useGetAccountsQuery({ page_size: 50 });
  const { data: invoicesData } = useGetInvoicesQuery(
    form.client ? { client: form.client, page_size: 50 } : { page_size: 50 },
    { skip: openModal !== 'CUSTOMER_RECEIPT' }
  );

  const [createPayment, { isLoading: saving }] = useCreatePaymentMutation();

  const allPayments = paymentsData?.results || [];
  const filtered = allPayments.filter((p) => (tab === 0 ? p.payment_type === 'CUSTOMER_RECEIPT' : p.payment_type === 'VENDOR_PAYMENT'));
  const unpaidInvoices = (invoicesData?.results || []).filter((i) => ['UNPAID', 'PARTIALLY_PAID'].includes(i.status));

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        payment_type: openModal,
        payment_date: form.payment_date,
        client: openModal === 'CUSTOMER_RECEIPT' ? form.client : null,
        vendor: openModal === 'VENDOR_PAYMENT' ? form.vendor : null,
        amount: form.amount,
        payment_method: form.payment_method,
        account: form.account,
        reference: form.reference,
        notes: form.notes,
        allocations:
          openModal === 'CUSTOMER_RECEIPT' && form.invoice_id
            ? [{ invoice: form.invoice_id, allocated_amount: Math.min(Number(form.amount), Number(unpaidInvoices.find((i) => String(i.id) === String(form.invoice_id))?.remaining_amount || form.amount)) }]
            : [],
      };
      await createPayment(payload).unwrap();
      dispatch(showToast({ message: 'Payment recorded! Ledger & account balances updated.' }));
      setOpenModal(null);
      setForm({ payment_date: todayISO(), client: '', vendor: '', amount: '', payment_method: 'CASH', account: '', reference: '', notes: '', invoice_id: '' });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader
        title="Payments & Settlements"
        subtitle="Receive customer payments (invoice-allocated or advances) and settle supplier payables."
        breadcrumbs={[{ label: 'Finance' }, { label: 'Payments' }]}
        action={{ label: 'Receive Customer Payment', icon: <Plus size={16} />, onClick: () => setOpenModal('CUSTOMER_RECEIPT') }}
        secondaryActions={
          <Button variant="outlined" startIcon={<Plus size={16} />} onClick={() => setOpenModal('VENDOR_PAYMENT')}>
            Make Vendor Payment
          </Button>
        }
      />

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5, borderBottom: '1px solid #E4EAF0' }}>
        <Tab label="Customer Receipts" />
        <Tab label="Vendor Payments" />
      </Tabs>

      <DataTable
        loading={isLoading}
        rows={filtered}
        columns={[
          { id: 'payment_number', label: 'Payment #', render: (r) => <Typography fontWeight={600}>{r.payment_number}</Typography> },
          { id: 'payment_date', label: 'Date', render: (r) => formatDate(r.payment_date) },
          { id: 'party', label: tab === 0 ? 'Client' : 'Vendor', render: (r) => r.client_name || r.vendor_name },
          { id: 'account_name', label: 'Account' },
          { id: 'payment_method', label: 'Method' },
          { id: 'amount', label: 'Amount', align: 'right', render: (r) => <Typography fontWeight={700} color="#134074">{formatPKR(r.amount)}</Typography> },
          { id: 'unallocated_amount', label: 'Unallocated / Adv', align: 'right', render: (r) => formatPKR(r.unallocated_amount) },
          { id: 'status', label: 'Type', render: (r) => <StatusBadge status={r.is_advance ? 'APPROVED' : 'PAID'} label={r.is_advance ? 'Advance' : 'Settled'} /> },
        ]}
      />

      <Dialog open={Boolean(openModal)} onClose={() => setOpenModal(null)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>{openModal === 'CUSTOMER_RECEIPT' ? 'Receive Customer Payment' : 'Make Vendor Payment'}</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              {openModal === 'CUSTOMER_RECEIPT' ? (
                <>
                  <Grid size={{ xs: 12 }}>
                    <TextField select required fullWidth label="Client" value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value, invoice_id: '' })}>
                      {(clientsData?.results || []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name} (Bal: {formatPKR(c.current_balance)})</MenuItem>)}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <TextField select fullWidth label="Allocate to Invoice (Leave blank for Advance)" value={form.invoice_id} onChange={(e) => setForm({ ...form, invoice_id: e.target.value })}>
                      <MenuItem value="">Unallocated / Advance Payment</MenuItem>
                      {unpaidInvoices.map((inv) => (
                        <MenuItem key={inv.id} value={inv.id}>{inv.invoice_number} — Due: {formatPKR(inv.remaining_amount)}</MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                </>
              ) : (
                <Grid size={{ xs: 12 }}>
                  <TextField select required fullWidth label="Vendor / Supplier" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })}>
                    {(vendorsData?.results || []).map((v) => <MenuItem key={v.id} value={v.id}>{v.name} (Payable: {formatPKR(v.current_balance)})</MenuItem>)}
                  </TextField>
                </Grid>
              )}
              <Grid size={{ xs: 6 }}><TextField label="Payment Date" type="date" InputLabelProps={{ shrink: true }} required fullWidth value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} /></Grid>
              <Grid size={{ xs: 6 }}><TextField label="Amount (PKR)" type="number" inputProps={{ step: '0.01', min: '0.01' }} required fullWidth value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Grid>
              <Grid size={{ xs: 6 }}>
                <TextField select fullWidth label="Method" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
                  <MenuItem value="CASH">Cash</MenuItem>
                  <MenuItem value="BANK">Bank Transfer</MenuItem>
                  <MenuItem value="CHEQUE">Cheque</MenuItem>
                  <MenuItem value="ONLINE">Online / Wallet</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <TextField select required fullWidth label="Cash / Bank Account" value={form.account} onChange={(e) => setForm({ ...form, account: e.target.value })}>
                  {(accountsData?.results || []).map((a) => <MenuItem key={a.id} value={a.id}>{a.name} ({formatPKR(a.current_balance)})</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12 }}><TextField label="Reference / Cheque #" fullWidth value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></Grid>
              <Grid size={{ xs: 12 }}><TextField label="Notes" fullWidth multiline rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenModal(null)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>Record Payment</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
