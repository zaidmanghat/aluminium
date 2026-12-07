import React, { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid2 as Grid,
  IconButton,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { Plus, Trash2, RotateCcw } from 'lucide-react';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import {
  useGetPurchasesQuery,
  useCreatePurchaseMutation,
  useGetPurchaseReturnsQuery,
  useCreatePurchaseReturnMutation,
} from './purchasesApi';
import { useGetVendorsQuery } from '../vendors/vendorsApi';
import { useGetMaterialsQuery } from '../inventory/inventoryApi';
import { useGetAccountsQuery } from '../finance/accountsApi';
import { formatDate, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { showToast } from '../ui/uiSlice';

export default function PurchasesPage() {
  const dispatch = useDispatch();
  const [tab, setTab] = useState(0);
  const [openAdd, setOpenAdd] = useState(false);
  const [returnPurchase, setReturnPurchase] = useState(null);

  const [form, setForm] = useState({
    vendor: '', purchase_date: todayISO(), bill_number: '', discount: '0.00',
    freight: '0.00', paid_amount: '0.00', payment_method: 'CASH', account: '', notes: '', auto_confirm: true,
    items: [{ material: '', quantity: '1', rate: '0.00' }],
  });
  const [retForm, setRetForm] = useState({
    return_date: todayISO(), settlement_type: 'VENDOR_ADJUSTMENT', account: '', reason: '',
    items: [],
  });

  const { data: purchasesData, isLoading } = useGetPurchasesQuery({ page_size: 50 });
  const { data: returnsData, isLoading: loadingRet } = useGetPurchaseReturnsQuery({ page_size: 50 });
  const { data: vendorsData } = useGetVendorsQuery({ page_size: 200 });
  const { data: matsData } = useGetMaterialsQuery({ page_size: 200 });
  const { data: accountsData } = useGetAccountsQuery({ page_size: 50 });

  const [createPurchase, { isLoading: saving }] = useCreatePurchaseMutation();
  const [createReturn, { isLoading: savingRet }] = useCreatePurchaseReturnMutation();

  const vendors = vendorsData?.results || [];
  const materials = matsData?.results || [];
  const accounts = accountsData?.results || [];

  const subtotal = form.items.reduce((s, it) => s + Number(it.quantity || 0) * Number(it.rate || 0), 0);
  const grandTotal = subtotal - Number(form.discount || 0) + Number(form.freight || 0);

  const updateLine = (idx, field, val) => {
    const next = [...form.items];
    next[idx] = { ...next[idx], [field]: val };
    if (field === 'material') {
      const m = materials.find((x) => String(x.id) === String(val));
      if (m) next[idx].rate = m.default_purchase_price;
    }
    setForm({ ...form, items: next });
  };

  const handleCreatePurchase = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, account: form.account || null };
      await createPurchase(payload).unwrap();
      dispatch(showToast({ message: 'Purchase confirmed! Stock and vendor ledger updated.' }));
      setOpenAdd(false);
      setForm({
        vendor: '', purchase_date: todayISO(), bill_number: '', discount: '0.00',
        freight: '0.00', paid_amount: '0.00', payment_method: 'CASH', account: '', notes: '', auto_confirm: true,
        items: [{ material: '', quantity: '1', rate: '0.00' }],
      });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const openReturnDialog = (purchase) => {
    setReturnPurchase(purchase);
    setRetForm({
      return_date: todayISO(),
      settlement_type: 'VENDOR_ADJUSTMENT',
      account: '',
      reason: '',
      items: (purchase.items || []).map((i) => ({
        material: i.material,
        material_name: i.material_name,
        max_qty: i.quantity,
        quantity: '0',
        rate: i.rate,
      })),
    });
  };

  const handleCreateReturn = async (e) => {
    e.preventDefault();
    const selectedItems = retForm.items.filter((i) => Number(i.quantity) > 0);
    if (selectedItems.length === 0) {
      dispatch(showToast({ message: 'Enter return quantity for at least one item.', severity: 'error' }));
      return;
    }
    try {
      await createReturn({
        purchase: returnPurchase.id,
        return_date: retForm.return_date,
        settlement_type: retForm.settlement_type,
        account: retForm.account || null,
        reason: retForm.reason,
        items: selectedItems.map(({ material, quantity, rate }) => ({ material, quantity, rate })),
      }).unwrap();
      dispatch(showToast({ message: 'Purchase return recorded. Stock & vendor balance adjusted.' }));
      setReturnPurchase(null);
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader
        title="Raw Material Purchases"
        subtitle="Record supplier bills, update stock with weighted average costing, and process returns."
        breadcrumbs={[{ label: 'Buying' }, { label: 'Purchases' }]}
        action={{ label: 'New Purchase', icon: <Plus size={16} />, onClick: () => setOpenAdd(true) }}
      />

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5, borderBottom: '1px solid #E4EAF0' }}>
        <Tab label="Purchase Orders" />
        <Tab label="Purchase Returns" />
      </Tabs>

      {tab === 0 && (
        <DataTable
          loading={isLoading}
          rows={purchasesData?.results || []}
          columns={[
            { id: 'purchase_number', label: 'Purchase #', render: (r) => <Typography fontWeight={600}>{r.purchase_number}</Typography> },
            { id: 'purchase_date', label: 'Date', render: (r) => formatDate(r.purchase_date) },
            { id: 'vendor_name', label: 'Supplier' },
            { id: 'bill_number', label: 'Bill #', render: (r) => r.bill_number || '—' },
            { id: 'grand_total', label: 'Grand Total', align: 'right', render: (r) => <Typography fontWeight={700}>{formatPKR(r.grand_total)}</Typography> },
            { id: 'paid_amount', label: 'Paid', align: 'right', render: (r) => formatPKR(r.paid_amount) },
            { id: 'remaining_amount', label: 'Remaining', align: 'right', render: (r) => formatPKR(r.remaining_amount) },
            { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              id: 'actions',
              label: 'Actions',
              align: 'right',
              render: (r) =>
                r.status === 'CONFIRMED' ? (
                  <Button size="small" variant="outlined" startIcon={<RotateCcw size={13} />} onClick={() => openReturnDialog(r)}>
                    Return
                  </Button>
                ) : null,
            },
          ]}
        />
      )}

      {tab === 1 && (
        <DataTable
          loading={loadingRet}
          rows={returnsData?.results || []}
          columns={[
            { id: 'return_number', label: 'Return #', render: (r) => <Typography fontWeight={600}>{r.return_number}</Typography> },
            { id: 'return_date', label: 'Date', render: (r) => formatDate(r.return_date) },
            { id: 'purchase_number', label: 'Original Purchase' },
            { id: 'vendor_name', label: 'Supplier' },
            { id: 'total_amount', label: 'Return Total', align: 'right', render: (r) => formatPKR(r.total_amount) },
            { id: 'reason', label: 'Reason' },
          ]}
        />
      )}

      {/* New Purchase Dialog */}
      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} maxWidth="md" fullWidth>
        <form onSubmit={handleCreatePurchase}>
          <DialogTitle>New Material Purchase</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid size={{ xs: 12, sm: 5 }}>
                <TextField select required fullWidth label="Supplier / Vendor" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })}>
                  {vendors.map((v) => <MenuItem key={v.id} value={v.id}>{v.name}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 3.5 }}>
                <TextField label="Purchase Date" type="date" InputLabelProps={{ shrink: true }} required fullWidth value={form.purchase_date} onChange={(e) => setForm({ ...form, purchase_date: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 3.5 }}>
                <TextField label="Supplier Bill #" fullWidth value={form.bill_number} onChange={(e) => setForm({ ...form, bill_number: e.target.value })} />
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>Purchased Materials</Typography>
                <Stack spacing={1.25}>
                  {form.items.map((item, idx) => (
                    <Stack key={idx} direction="row" spacing={1} alignItems="center">
                      <TextField select required label="Material" sx={{ flex: 3 }} value={item.material} onChange={(e) => updateLine(idx, 'material', e.target.value)}>
                        {materials.map((m) => <MenuItem key={m.id} value={m.id}>{m.name} ({m.unit})</MenuItem>)}
                      </TextField>
                      <TextField label="Qty" type="number" inputProps={{ step: '0.01', min: '0.01' }} required sx={{ flex: 1 }} value={item.quantity} onChange={(e) => updateLine(idx, 'quantity', e.target.value)} />
                      <TextField label="Rate (PKR)" type="number" inputProps={{ step: '0.01', min: '0' }} required sx={{ flex: 1.25 }} value={item.rate} onChange={(e) => updateLine(idx, 'rate', e.target.value)} />
                      <Typography sx={{ minWidth: 100, textAlign: 'right', fontWeight: 600 }}>
                        {formatPKR(Number(item.quantity || 0) * Number(item.rate || 0))}
                      </Typography>
                      {form.items.length > 1 && (
                        <IconButton color="error" size="small" onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}>
                          <Trash2 size={16} />
                        </IconButton>
                      )}
                    </Stack>
                  ))}
                  <Button size="small" sx={{ alignSelf: 'flex-start' }} onClick={() => setForm({ ...form, items: [...form.items, { material: '', quantity: '1', rate: '0.00' }] })}>
                    + Add Material Line
                  </Button>
                </Stack>
              </Grid>

              <Grid size={{ xs: 6, sm: 3 }}><TextField label="Discount" type="number" inputProps={{ step: '0.01' }} fullWidth value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /></Grid>
              <Grid size={{ xs: 6, sm: 3 }}><TextField label="Freight / Transport" type="number" inputProps={{ step: '0.01' }} fullWidth value={form.freight} onChange={(e) => setForm({ ...form, freight: e.target.value })} /></Grid>
              <Grid size={{ xs: 6, sm: 3 }}><TextField label="Paid Now (PKR)" type="number" inputProps={{ step: '0.01' }} fullWidth value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} /></Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <TextField select fullWidth label="Pay From Account" value={form.account} onChange={(e) => setForm({ ...form, account: e.target.value })}>
                  <MenuItem value="">None (Unpaid)</MenuItem>
                  {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
                </TextField>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Box sx={{ p: 1.5, bgcolor: '#EEF4ED', borderRadius: 2, display: 'flex', justifyContent: 'space-between' }}>
                  <Typography fontWeight={600}>Grand Total</Typography>
                  <Typography fontWeight={700} color="#134074">{formatPKR(grandTotal)}</Typography>
                </Box>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>{saving ? 'Saving...' : 'Confirm & Save Purchase'}</Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Purchase Return Dialog */}
      <Dialog open={Boolean(returnPurchase)} onClose={() => setReturnPurchase(null)} maxWidth="sm" fullWidth>
        <form onSubmit={handleCreateReturn}>
          <DialogTitle>Purchase Return — {returnPurchase?.purchase_number}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField label="Return Date" type="date" InputLabelProps={{ shrink: true }} required value={retForm.return_date} onChange={(e) => setRetForm({ ...retForm, return_date: e.target.value })} />
              <TextField select label="Settlement" value={retForm.settlement_type} onChange={(e) => setRetForm({ ...retForm, settlement_type: e.target.value })}>
                <MenuItem value="VENDOR_ADJUSTMENT">Adjust Supplier Payable</MenuItem>
                <MenuItem value="CASH_REFUND">Cash / Bank Refund</MenuItem>
              </TextField>
              {retForm.settlement_type === 'CASH_REFUND' && (
                <TextField select required label="Refund Account" value={retForm.account} onChange={(e) => setRetForm({ ...retForm, account: e.target.value })}>
                  {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
                </TextField>
              )}
              {retForm.items.map((item, idx) => (
                <Stack key={idx} direction="row" spacing={1.5} alignItems="center">
                  <Typography sx={{ flex: 2, fontSize: '0.85rem' }}>{item.material_name} (Bought: {item.max_qty})</Typography>
                  <TextField
                    label="Return Qty"
                    type="number"
                    inputProps={{ step: '0.01', min: '0', max: item.max_qty }}
                    sx={{ width: 120 }}
                    value={item.quantity}
                    onChange={(e) => {
                      const next = [...retForm.items];
                      next[idx] = { ...next[idx], quantity: e.target.value };
                      setRetForm({ ...retForm, items: next });
                    }}
                  />
                </Stack>
              ))}
              <TextField label="Reason" required multiline rows={2} value={retForm.reason} onChange={(e) => setRetForm({ ...retForm, reason: e.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setReturnPurchase(null)}>Cancel</Button>
            <Button type="submit" variant="contained" color="warning" disabled={savingRet}>Process Return</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
