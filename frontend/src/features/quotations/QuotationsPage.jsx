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
import { Plus, Trash2, ArrowRightCircle, FileDown } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import {
  useGetQuotationsQuery,
  useCreateQuotationMutation,
  useConvertQuotationToProjectMutation,
} from '../sales/salesApi';
import { useGetClientsQuery } from '../clients/clientsApi';
import { useGetCompanySettingsQuery } from '../settings/settingsApi';
import { formatDate, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { generateBusinessDocumentPDF } from '../../utils/exportUtils';
import { showToast } from '../ui/uiSlice';

const EMPTY_ITEM = { item_type: 'Sliding Window', width: '6', height: '5', quantity: '1', colour: 'Champagne', glass_type: '6mm Clear', unit_rate: '0' };

export default function QuotationsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [openAdd, setOpenAdd] = useState(false);
  const [form, setForm] = useState({
    client: '', quotation_date: todayISO(), valid_until: '', project_type: 'NEW_INSTALLATION',
    site_address: '', discount: '0.00', terms: '', notes: '',
    items: [{ ...EMPTY_ITEM }],
  });

  const { data, isLoading } = useGetQuotationsQuery({ page_size: 50 });
  const { data: clientsData } = useGetClientsQuery({ page_size: 200 });
  const { data: company } = useGetCompanySettingsQuery();
  const [createQuotation, { isLoading: saving }] = useCreateQuotationMutation();
  const [convertToProject] = useConvertQuotationToProjectMutation();

  const clients = clientsData?.results || [];
  const subtotal = form.items.reduce((s, it) => s + Number(it.quantity || 0) * Number(it.unit_rate || 0), 0);
  const total = Math.max(0, subtotal - Number(form.discount || 0));

  const updateItem = (idx, field, val) => {
    const next = [...form.items];
    next[idx] = { ...next[idx], [field]: val };
    setForm({ ...form, items: next });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await createQuotation({ ...form, valid_until: form.valid_until || null }).unwrap();
      dispatch(showToast({ message: 'Quotation created.' }));
      setOpenAdd(false);
      setForm({
        client: '', quotation_date: todayISO(), valid_until: '', project_type: 'NEW_INSTALLATION',
        site_address: '', discount: '0.00', terms: '', notes: '', items: [{ ...EMPTY_ITEM }],
      });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleConvert = async (q) => {
    try {
      const proj = await convertToProject(q.id).unwrap();
      dispatch(showToast({ message: `Converted to Project ${proj.job_number}!` }));
      navigate(`/projects/${proj.id}`);
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handlePrintPDF = (q) => {
    generateBusinessDocumentPDF({
      docTitle: 'Quotation',
      docNumber: q.quotation_number,
      docDate: q.quotation_date,
      dueDate: q.valid_until,
      company,
      party: { name: q.client_name, phone: q.client_phone, address: q.site_address },
      columns: [
        { header: '#', accessor: (_, i) => i + 1 },
        { header: 'Door / Window Type', accessor: 'item_type' },
        { header: 'Size (W×H)', accessor: (r) => `${r.width} × ${r.height}` },
        { header: 'Colour', accessor: 'colour' },
        { header: 'Glass', accessor: 'glass_type' },
        { header: 'Qty', accessor: 'quantity' },
        { header: 'Rate', accessor: (r) => formatPKR(r.unit_rate) },
        { header: 'Total', accessor: (r) => formatPKR(r.total_amount) },
      ],
      items: q.items || [],
      totals: [
        { label: 'Subtotal:', value: formatPKR(q.subtotal) },
        { label: 'Discount:', value: formatPKR(q.discount) },
        { label: 'Grand Total:', value: formatPKR(q.total_amount), bold: true },
      ],
      grandTotal: q.total_amount,
      terms: q.terms || company?.quotation_terms,
      filename: `${q.quotation_number}.pdf`,
    });
  };

  return (
    <Box>
      <PageHeader
        title="Quotations"
        subtitle="Prepare aluminium & glass job estimates and convert approved quotations directly into projects."
        breadcrumbs={[{ label: 'Sales' }, { label: 'Quotations' }]}
        action={{ label: 'New Quotation', icon: <Plus size={16} />, onClick: () => setOpenAdd(true) }}
      />

      <DataTable
        loading={isLoading}
        rows={data?.results || []}
        columns={[
          { id: 'quotation_number', label: 'Quotation #', render: (r) => <Typography fontWeight={600}>{r.quotation_number}</Typography> },
          { id: 'quotation_date', label: 'Date', render: (r) => formatDate(r.quotation_date) },
          { id: 'client_name', label: 'Client' },
          { id: 'total_amount', label: 'Total', align: 'right', render: (r) => <Typography fontWeight={700}>{formatPKR(r.total_amount)}</Typography> },
          { id: 'valid_until', label: 'Valid Until', render: (r) => formatDate(r.valid_until) },
          { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            id: 'actions',
            label: 'Actions',
            align: 'right',
            render: (r) => (
              <Stack direction="row" spacing={1} justifyContent="flex-end">
                <Button size="small" variant="outlined" startIcon={<FileDown size={14} />} onClick={() => handlePrintPDF(r)}>PDF</Button>
                {r.status !== 'CONVERTED' && (
                  <Button size="small" variant="contained" startIcon={<ArrowRightCircle size={14} />} onClick={() => handleConvert(r)}>
                    Convert to Project
                  </Button>
                )}
              </Stack>
            ),
          },
        ]}
      />

      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} maxWidth="lg" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>Create New Quotation</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField select required fullWidth label="Client" value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })}>
                  {clients.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <TextField label="Quotation Date" type="date" InputLabelProps={{ shrink: true }} required fullWidth value={form.quotation_date} onChange={(e) => setForm({ ...form, quotation_date: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <TextField label="Valid Until" type="date" InputLabelProps={{ shrink: true }} fullWidth value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 2 }}>
                <TextField select fullWidth label="Job Type" value={form.project_type} onChange={(e) => setForm({ ...form, project_type: e.target.value })}>
                  <MenuItem value="NEW_INSTALLATION">New Install</MenuItem>
                  <MenuItem value="REPAIR">Repair</MenuItem>
                  <MenuItem value="REPLACEMENT">Replacement</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField label="Site Address" fullWidth value={form.site_address} onChange={(e) => setForm({ ...form, site_address: e.target.value })} />
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>Doors / Windows Line Items</Typography>
                <Stack spacing={1.25}>
                  {form.items.map((item, idx) => (
                    <Stack key={idx} direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                      <TextField label="Type" required sx={{ flex: 2, minWidth: 140 }} value={item.item_type} onChange={(e) => updateItem(idx, 'item_type', e.target.value)} />
                      <TextField label="W (ft)" type="number" sx={{ width: 80 }} value={item.width} onChange={(e) => updateItem(idx, 'width', e.target.value)} />
                      <TextField label="H (ft)" type="number" sx={{ width: 80 }} value={item.height} onChange={(e) => updateItem(idx, 'height', e.target.value)} />
                      <TextField label="Colour" sx={{ width: 110 }} value={item.colour} onChange={(e) => updateItem(idx, 'colour', e.target.value)} />
                      <TextField label="Glass" sx={{ width: 120 }} value={item.glass_type} onChange={(e) => updateItem(idx, 'glass_type', e.target.value)} />
                      <TextField label="Qty" type="number" required sx={{ width: 75 }} value={item.quantity} onChange={(e) => updateItem(idx, 'quantity', e.target.value)} />
                      <TextField label="Unit Rate" type="number" required sx={{ width: 115 }} value={item.unit_rate} onChange={(e) => updateItem(idx, 'unit_rate', e.target.value)} />
                      {form.items.length > 1 && (
                        <IconButton color="error" size="small" onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}>
                          <Trash2 size={16} />
                        </IconButton>
                      )}
                    </Stack>
                  ))}
                  <Button size="small" sx={{ alignSelf: 'flex-start' }} onClick={() => setForm({ ...form, items: [...form.items, { ...EMPTY_ITEM }] })}>
                    + Add Door/Window Item
                  </Button>
                </Stack>
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField label="Discount (PKR)" type="number" fullWidth value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 8 }}>
                <Box sx={{ p: 1.5, bgcolor: '#EEF4ED', borderRadius: 2, display: 'flex', justifyContent: 'space-between' }}>
                  <Typography fontWeight={600}>Estimated Total</Typography>
                  <Typography fontWeight={700} color="#134074">{formatPKR(total)}</Typography>
                </Box>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>Create Quotation</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
