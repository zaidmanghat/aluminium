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
  TextField,
  Typography,
} from '@mui/material';
import { Plus, Trash2, FileDown, MessageCircle, XCircle } from 'lucide-react';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import {
  useGetInvoicesQuery,
  useCreateInvoiceMutation,
  useCancelInvoiceMutation,
  useGetProjectsQuery,
} from '../sales/salesApi';
import { useGetClientsQuery } from '../clients/clientsApi';
import { useGetCompanySettingsQuery } from '../settings/settingsApi';
import { buildWhatsAppUrl, formatDate, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { generateBusinessDocumentPDF } from '../../utils/exportUtils';
import { showToast } from '../ui/uiSlice';

export default function InvoicesPage() {
  const dispatch = useDispatch();
  const [openAdd, setOpenAdd] = useState(false);
  const [form, setForm] = useState({
    invoice_date: todayISO(), due_date: '', client: '', project: '',
    discount: '0.00', tax_rate: '0.00', transport_charges: '0.00', installation_charges: '0.00',
    notes: '', auto_finalize: true,
    items: [{ description: '', quantity: '1', unit: 'Unit', rate: '0.00' }],
  });

  const { data, isLoading } = useGetInvoicesQuery({ page_size: 50 });
  const { data: clientsData } = useGetClientsQuery({ page_size: 200 });
  const { data: projectsData } = useGetProjectsQuery({ page_size: 200 });
  const { data: company } = useGetCompanySettingsQuery();
  const [createInvoice, { isLoading: saving }] = useCreateInvoiceMutation();
  const [cancelInvoice] = useCancelInvoiceMutation();

  const subtotal = form.items.reduce((s, it) => s + Number(it.quantity || 0) * Number(it.rate || 0), 0);
  const taxable = Math.max(0, subtotal - Number(form.discount || 0));
  const tax = (taxable * Number(form.tax_rate || 0)) / 100;
  const grandTotal = taxable + tax + Number(form.transport_charges || 0) + Number(form.installation_charges || 0);

  const updateItem = (idx, field, val) => {
    const next = [...form.items];
    next[idx] = { ...next[idx], [field]: val };
    setForm({ ...form, items: next });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await createInvoice({
        ...form,
        project: form.project || null,
        due_date: form.due_date || null,
      }).unwrap();
      dispatch(showToast({ message: 'Invoice finalized & client ledger debited.' }));
      setOpenAdd(false);
      setForm({
        invoice_date: todayISO(), due_date: '', client: '', project: '',
        discount: '0.00', tax_rate: '0.00', transport_charges: '0.00', installation_charges: '0.00',
        notes: '', auto_finalize: true,
        items: [{ description: '', quantity: '1', unit: 'Unit', rate: '0.00' }],
      });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handlePDF = (inv) => {
    generateBusinessDocumentPDF({
      docTitle: 'Tax / Sales Invoice',
      docNumber: inv.invoice_number,
      docDate: inv.invoice_date,
      dueDate: inv.due_date,
      company,
      party: { name: inv.client_name, phone: inv.client_phone, address: inv.client_address },
      metaLines: [
        inv.project_job ? `Project Job #: ${inv.project_job}` : '',
        `Status: ${inv.status}`,
      ].filter(Boolean),
      columns: [
        { header: '#', accessor: (_, i) => i + 1 },
        { header: 'Description', accessor: 'description' },
        { header: 'Qty', accessor: 'quantity' },
        { header: 'Unit', accessor: 'unit' },
        { header: 'Rate', accessor: (r) => formatPKR(r.rate) },
        { header: 'Amount', accessor: (r) => formatPKR(r.amount) },
      ],
      items: inv.items || [],
      totals: [
        { label: 'Subtotal:', value: formatPKR(inv.subtotal) },
        { label: 'Discount:', value: formatPKR(inv.discount) },
        ...(Number(inv.tax_amount) > 0 ? [{ label: `GST / Tax (${inv.tax_rate}%):`, value: formatPKR(inv.tax_amount) }] : []),
        ...(Number(inv.transport_charges) > 0 ? [{ label: 'Transport:', value: formatPKR(inv.transport_charges) }] : []),
        ...(Number(inv.installation_charges) > 0 ? [{ label: 'Installation:', value: formatPKR(inv.installation_charges) }] : []),
        { label: 'Grand Total:', value: formatPKR(inv.grand_total), bold: true },
        { label: 'Paid:', value: formatPKR(inv.paid_amount) },
        { label: 'Remaining Due:', value: formatPKR(inv.remaining_amount), bold: true },
      ],
      grandTotal: inv.grand_total,
      terms: inv.terms || company?.invoice_terms,
      filename: `${inv.invoice_number}.pdf`,
    });
  };

  return (
    <Box>
      <PageHeader
        title="Sales Invoices"
        subtitle="Generate finalized customer invoices, post receivables to client ledgers, and share A4 PDF invoices."
        breadcrumbs={[{ label: 'Sales' }, { label: 'Invoices' }]}
        action={{ label: 'New Invoice', icon: <Plus size={16} />, onClick: () => setOpenAdd(true) }}
      />

      <DataTable
        loading={isLoading}
        rows={data?.results || []}
        columns={[
          { id: 'invoice_number', label: 'Invoice #', render: (r) => <Typography fontWeight={600}>{r.invoice_number}</Typography> },
          { id: 'invoice_date', label: 'Date', render: (r) => formatDate(r.invoice_date) },
          { id: 'client_name', label: 'Client' },
          { id: 'grand_total', label: 'Grand Total', align: 'right', render: (r) => <Typography fontWeight={700}>{formatPKR(r.grand_total)}</Typography> },
          { id: 'paid_amount', label: 'Paid', align: 'right', render: (r) => formatPKR(r.paid_amount) },
          { id: 'remaining_amount', label: 'Due', align: 'right', render: (r) => <Typography fontWeight={600} color={Number(r.remaining_amount) > 0 ? '#C81E1E' : '#16794F'}>{formatPKR(r.remaining_amount)}</Typography> },
          { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            id: 'actions',
            label: 'Actions',
            align: 'right',
            render: (r) => (
              <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                <Button size="small" variant="outlined" startIcon={<FileDown size={14} />} onClick={() => handlePDF(r)}>PDF</Button>
                {(r.client_whatsapp || r.client_phone) && (
                  <IconButton
                    size="small"
                    color="success"
                    onClick={() => window.open(buildWhatsAppUrl(r.client_whatsapp || r.client_phone, `Invoice ${r.invoice_number} for ${formatPKR(r.grand_total)}. Remaining balance: ${formatPKR(r.remaining_amount)}.`), '_blank')}
                  >
                    <MessageCircle size={16} />
                  </IconButton>
                )}
                {r.status === 'UNPAID' && Number(r.paid_amount) === 0 && (
                  <IconButton
                    size="small"
                    color="error"
                    onClick={async () => {
                      try {
                        await cancelInvoice({ id: r.id, reason: 'Cancelled by user' }).unwrap();
                        dispatch(showToast({ message: 'Invoice cancelled & ledger reversed.' }));
                      } catch (err) {
                        dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
                      }
                    }}
                  >
                    <XCircle size={16} />
                  </IconButton>
                )}
              </Stack>
            ),
          },
        ]}
      />

      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} maxWidth="md" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>Create & Finalize Invoice</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField select required fullWidth label="Client" value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })}>
                  {(clientsData?.results || []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField select fullWidth label="Project (Optional)" value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })}>
                  <MenuItem value="">None</MenuItem>
                  {(projectsData?.results || []).map((p) => <MenuItem key={p.id} value={p.id}>{p.job_number} - {p.client_name}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}><TextField label="Invoice Date" type="date" InputLabelProps={{ shrink: true }} required fullWidth value={form.invoice_date} onChange={(e) => setForm({ ...form, invoice_date: e.target.value })} /></Grid>
              <Grid size={{ xs: 6, sm: 2 }}><TextField label="Due Date" type="date" InputLabelProps={{ shrink: true }} fullWidth value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></Grid>

              <Grid size={{ xs: 12 }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>Invoice Line Items</Typography>
                <Stack spacing={1.25}>
                  {form.items.map((item, idx) => (
                    <Stack key={idx} direction="row" spacing={1} alignItems="center">
                      <TextField label="Description" required sx={{ flex: 3 }} value={item.description} onChange={(e) => updateItem(idx, 'description', e.target.value)} />
                      <TextField label="Qty" type="number" inputProps={{ step: '0.01', min: '0.01' }} required sx={{ width: 85 }} value={item.quantity} onChange={(e) => updateItem(idx, 'quantity', e.target.value)} />
                      <TextField label="Unit" sx={{ width: 85 }} value={item.unit} onChange={(e) => updateItem(idx, 'unit', e.target.value)} />
                      <TextField label="Rate (PKR)" type="number" inputProps={{ step: '0.01' }} required sx={{ width: 120 }} value={item.rate} onChange={(e) => updateItem(idx, 'rate', e.target.value)} />
                      {form.items.length > 1 && (
                        <IconButton color="error" size="small" onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}><Trash2 size={16} /></IconButton>
                      )}
                    </Stack>
                  ))}
                  <Button size="small" sx={{ alignSelf: 'flex-start' }} onClick={() => setForm({ ...form, items: [...form.items, { description: '', quantity: '1', unit: 'Unit', rate: '0.00' }] })}>
                    + Add Line Item
                  </Button>
                </Stack>
              </Grid>

              <Grid size={{ xs: 6, sm: 3 }}><TextField label="Discount" type="number" fullWidth value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /></Grid>
              <Grid size={{ xs: 6, sm: 3 }}><TextField label="GST / Tax %" type="number" fullWidth value={form.tax_rate} onChange={(e) => setForm({ ...form, tax_rate: e.target.value })} /></Grid>
              <Grid size={{ xs: 6, sm: 3 }}><TextField label="Transport" type="number" fullWidth value={form.transport_charges} onChange={(e) => setForm({ ...form, transport_charges: e.target.value })} /></Grid>
              <Grid size={{ xs: 6, sm: 3 }}><TextField label="Installation" type="number" fullWidth value={form.installation_charges} onChange={(e) => setForm({ ...form, installation_charges: e.target.value })} /></Grid>

              <Grid size={{ xs: 12 }}>
                <Box sx={{ p: 1.5, bgcolor: '#EEF4ED', borderRadius: 2, display: 'flex', justifyContent: 'space-between' }}>
                  <Typography fontWeight={600}>Invoice Grand Total</Typography>
                  <Typography fontWeight={700} color="#134074">{formatPKR(grandTotal)}</Typography>
                </Box>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>Finalize & Issue Invoice</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
