import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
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
import { Plus, Trash2, ArrowRightCircle, FileDown, Edit2, UserPlus } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import {
  useGetQuotationsQuery,
  useCreateQuotationMutation,
  useUpdateQuotationMutation,
  useConvertQuotationToProjectMutation,
} from '../sales/salesApi';
import { useGetClientsQuery, useCreateClientMutation } from '../clients/clientsApi';
import { useGetCompanySettingsQuery } from '../settings/settingsApi';
import { formatDate, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { generateBusinessDocumentPDF } from '../../utils/exportUtils';
import { showToast } from '../ui/uiSlice';

const DOOR_WINDOW_PRESETS = [
  'Sliding Window',
  '3-Track Sliding Window',
  'Casement / Openable Window',
  'Fixed Glass Window',
  'Ventilator / Exhaust Window',
  'Swing Door',
  'Heavy Swing Main Door',
  'Sliding Door',
  'Office Glass Partition',
  'Shower Enclosure',
];

const EMPTY_ITEM = {
  item_type: 'Sliding Window',
  width: '6',
  height: '5',
  quantity: '1',
  colour: 'Champagne',
  glass_type: '6mm Clear',
  unit_rate: '0',
};

const EMPTY_CLIENT = {
  name: '',
  company_name: '',
  phone: '',
  whatsapp_number: '',
  city: '',
  address: '',
};

const EMPTY_QUOTATION = {
  client: '',
  quotation_date: todayISO(),
  valid_until: '',
  project_type: 'NEW_INSTALLATION',
  site_address: '',
  discount: '0.00',
  terms: '',
  notes: '',
  items: [{ ...EMPTY_ITEM }],
};

export default function QuotationsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [openModal, setOpenModal] = useState(false);
  const [editingQuotation, setEditingQuotation] = useState(null);
  const [form, setForm] = useState(EMPTY_QUOTATION);

  const [showNewClientBox, setShowNewClientBox] = useState(false);
  const [newClientForm, setNewClientForm] = useState(EMPTY_CLIENT);

  const { data, isLoading } = useGetQuotationsQuery({ page_size: 50 });
  const { data: clientsData } = useGetClientsQuery({ page_size: 200 });
  const { data: company } = useGetCompanySettingsQuery();

  const [createQuotation, { isLoading: creating }] = useCreateQuotationMutation();
  const [updateQuotation, { isLoading: updating }] = useUpdateQuotationMutation();
  const [createClient, { isLoading: creatingClient }] = useCreateClientMutation();
  const [convertToProject] = useConvertQuotationToProjectMutation();

  const clients = clientsData?.results || [];
  const saving = creating || updating;
  const subtotal = form.items.reduce((s, it) => s + Number(it.quantity || 0) * Number(it.unit_rate || 0), 0);
  const total = Math.max(0, subtotal - Number(form.discount || 0));

  const openCreateModal = () => {
    setEditingQuotation(null);
    setForm({ ...EMPTY_QUOTATION, quotation_date: todayISO(), items: [{ ...EMPTY_ITEM }] });
    setShowNewClientBox(false);
    setNewClientForm(EMPTY_CLIENT);
    setOpenModal(true);
  };

  const openEditModal = (q) => {
    setEditingQuotation(q);
    setForm({
      client: q.client,
      quotation_date: q.quotation_date || todayISO(),
      valid_until: q.valid_until || '',
      project_type: q.project_type || 'NEW_INSTALLATION',
      site_address: q.site_address || '',
      discount: q.discount || '0.00',
      terms: q.terms || '',
      notes: q.notes || '',
      items: (q.items || []).length > 0
        ? q.items.map((it) => ({
            item_type: it.item_type,
            width: it.width,
            height: it.height,
            quantity: it.quantity,
            colour: it.colour || '',
            glass_type: it.glass_type || '',
            unit_rate: it.unit_rate,
          }))
        : [{ ...EMPTY_ITEM }],
    });
    setShowNewClientBox(false);
    setNewClientForm(EMPTY_CLIENT);
    setOpenModal(true);
  };

  const handleSelectClient = (val) => {
    if (val === '__ADD_NEW__') {
      setShowNewClientBox(true);
      return;
    }
    setShowNewClientBox(false);
    const matched = clients.find((c) => String(c.id) === String(val));
    setForm({
      ...form,
      client: val,
      site_address: form.site_address || matched?.address || '',
    });
  };

  const handleCreateInlineClient = async () => {
    if (!newClientForm.name.trim() || !newClientForm.phone.trim()) {
      dispatch(showToast({ message: 'Client Name and Phone are required.', severity: 'error' }));
      return;
    }
    try {
      const created = await createClient({
        ...newClientForm,
        opening_balance: '0.00',
        status: 'ACTIVE',
      }).unwrap();
      setForm({
        ...form,
        client: created.id,
        site_address: form.site_address || created.address || '',
      });
      setShowNewClientBox(false);
      setNewClientForm(EMPTY_CLIENT);
      dispatch(showToast({ message: `Client "${created.name}" added & selected.` }));
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const updateItem = (idx, field, val) => {
    const next = [...form.items];
    next[idx] = { ...next[idx], [field]: val };
    setForm({ ...form, items: next });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, valid_until: form.valid_until || null };
      if (editingQuotation) {
        await updateQuotation({ id: editingQuotation.id, ...payload }).unwrap();
        dispatch(showToast({ message: `Quotation ${editingQuotation.quotation_number} updated.` }));
      } else {
        await createQuotation(payload).unwrap();
        dispatch(showToast({ message: 'Quotation created.' }));
      }
      setOpenModal(false);
      setEditingQuotation(null);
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
        action={{ label: 'New Quotation', icon: <Plus size={16} />, onClick: openCreateModal }}
      />

      <DataTable
        loading={isLoading}
        rows={data?.results || []}
        columns={[
          { id: 'quotation_number', label: 'Quotation #', render: (r) => <Typography fontWeight={600}>{r.quotation_number}</Typography> },
          { id: 'quotation_date', label: 'Date', render: (r) => formatDate(r.quotation_date) },
          { id: 'client_name', label: 'Client' },
          { id: 'items_count', label: 'Items', align: 'center', render: (r) => (r.items || []).length },
          { id: 'total_amount', label: 'Total', align: 'right', render: (r) => <Typography fontWeight={700}>{formatPKR(r.total_amount)}</Typography> },
          { id: 'valid_until', label: 'Valid Until', render: (r) => formatDate(r.valid_until) },
          { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            id: 'actions',
            label: 'Actions',
            align: 'right',
            render: (r) => (
              <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                <Button size="small" variant="outlined" startIcon={<FileDown size={14} />} onClick={() => handlePrintPDF(r)}>
                  PDF
                </Button>
                {r.status !== 'CONVERTED' && (
                  <>
                    <Button size="small" variant="outlined" startIcon={<Edit2 size={14} />} onClick={() => openEditModal(r)}>
                      Edit
                    </Button>
                    <Button size="small" variant="contained" startIcon={<ArrowRightCircle size={14} />} onClick={() => handleConvert(r)}>
                      Convert to Project
                    </Button>
                  </>
                )}
              </Stack>
            ),
          },
        ]}
      />

      <Dialog open={openModal} onClose={() => setOpenModal(false)} maxWidth="lg" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>
            {editingQuotation ? `Edit Quotation — ${editingQuotation.quotation_number}` : 'Create New Quotation'}
          </DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <TextField
                    select
                    required
                    fullWidth
                    label="Client"
                    value={form.client}
                    onChange={(e) => handleSelectClient(e.target.value)}
                  >
                    <MenuItem value="__ADD_NEW__" sx={{ color: 'primary.main', fontWeight: 700 }}>
                      + Add New Client...
                    </MenuItem>
                    {clients.map((c) => (
                      <MenuItem key={c.id} value={c.id}>
                        {c.name}{c.company_name ? ` — ${c.company_name}` : ''}
                      </MenuItem>
                    ))}
                  </TextField>
                  <IconButton
                    color="primary"
                    title="Add New Client"
                    onClick={() => setShowNewClientBox((v) => !v)}
                    sx={{ border: '1px solid #E4EAF0', borderRadius: 2 }}
                  >
                    <UserPlus size={18} />
                  </IconButton>
                </Stack>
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

              {/* Inline Add New Client Card */}
              {showNewClientBox && (
                <Grid size={{ xs: 12 }}>
                  <Card variant="outlined" sx={{ bgcolor: '#F8FAFC', borderColor: '#8DA9C4' }}>
                    <CardContent>
                      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
                        Add New Client (Saved directly to Clients &amp; selected here)
                      </Typography>
                      <Grid container spacing={1.5}>
                        <Grid size={{ xs: 12, sm: 4 }}>
                          <TextField label="Client Name *" size="small" fullWidth value={newClientForm.name} onChange={(e) => setNewClientForm({ ...newClientForm, name: e.target.value })} />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 4 }}>
                          <TextField label="Phone *" size="small" fullWidth value={newClientForm.phone} onChange={(e) => setNewClientForm({ ...newClientForm, phone: e.target.value })} />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 4 }}>
                          <TextField label="Company Name" size="small" fullWidth value={newClientForm.company_name} onChange={(e) => setNewClientForm({ ...newClientForm, company_name: e.target.value })} />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 4 }}>
                          <TextField label="City" size="small" fullWidth value={newClientForm.city} onChange={(e) => setNewClientForm({ ...newClientForm, city: e.target.value })} />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 8 }}>
                          <TextField label="Address" size="small" fullWidth value={newClientForm.address} onChange={(e) => setNewClientForm({ ...newClientForm, address: e.target.value })} />
                        </Grid>
                        <Grid size={{ xs: 12 }}>
                          <Stack direction="row" spacing={1}>
                            <Button variant="contained" size="small" disabled={creatingClient} onClick={handleCreateInlineClient}>
                              {creatingClient ? 'Adding...' : 'Save & Select Client'}
                            </Button>
                            <Button size="small" onClick={() => setShowNewClientBox(false)}>Cancel</Button>
                          </Stack>
                        </Grid>
                      </Grid>
                    </CardContent>
                  </Card>
                </Grid>
              )}

              <Grid size={{ xs: 12 }}>
                <TextField label="Site Address" fullWidth value={form.site_address} onChange={(e) => setForm({ ...form, site_address: e.target.value })} />
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="subtitle2">
                    Doors / Windows Line Items ({form.items.length})
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Plus size={14} />}
                    onClick={() => setForm({ ...form, items: [...form.items, { ...EMPTY_ITEM }] })}
                  >
                    Add More Door / Window
                  </Button>
                </Stack>
                <Stack spacing={1.25}>
                  {form.items.map((item, idx) => {
                    const isPreset = DOOR_WINDOW_PRESETS.includes(item.item_type);
                    const lineTotal = Number(item.quantity || 0) * Number(item.unit_rate || 0);
                    return (
                      <Stack key={idx} direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ p: 1, borderRadius: 2, bgcolor: '#F8FAFC', border: '1px solid #E4EAF0' }}>
                        <TextField
                          select
                          label="Door / Window Option"
                          sx={{ flex: 2, minWidth: 170 }}
                          value={isPreset ? item.item_type : '__CUSTOM__'}
                          onChange={(e) => {
                            if (e.target.value === '__CUSTOM__') {
                              updateItem(idx, 'item_type', '');
                            } else {
                              updateItem(idx, 'item_type', e.target.value);
                            }
                          }}
                        >
                          {DOOR_WINDOW_PRESETS.map((preset) => (
                            <MenuItem key={preset} value={preset}>{preset}</MenuItem>
                          ))}
                          <MenuItem value="__CUSTOM__">Custom Type...</MenuItem>
                        </TextField>
                        {!isPreset && (
                          <TextField
                            label="Custom Type"
                            required
                            sx={{ flex: 1.5, minWidth: 140 }}
                            value={item.item_type}
                            onChange={(e) => updateItem(idx, 'item_type', e.target.value)}
                          />
                        )}
                        <TextField label="W (ft)" type="number" inputProps={{ step: '0.01' }} sx={{ width: 78 }} value={item.width} onChange={(e) => updateItem(idx, 'width', e.target.value)} />
                        <TextField label="H (ft)" type="number" inputProps={{ step: '0.01' }} sx={{ width: 78 }} value={item.height} onChange={(e) => updateItem(idx, 'height', e.target.value)} />
                        <TextField label="Colour" sx={{ width: 105 }} value={item.colour} onChange={(e) => updateItem(idx, 'colour', e.target.value)} />
                        <TextField label="Glass" sx={{ width: 110 }} value={item.glass_type} onChange={(e) => updateItem(idx, 'glass_type', e.target.value)} />
                        <TextField label="Qty" type="number" inputProps={{ step: '0.01', min: '0.01' }} required sx={{ width: 72 }} value={item.quantity} onChange={(e) => updateItem(idx, 'quantity', e.target.value)} />
                        <TextField label="Unit Rate" type="number" inputProps={{ step: '0.01', min: '0' }} required sx={{ width: 105 }} value={item.unit_rate} onChange={(e) => updateItem(idx, 'unit_rate', e.target.value)} />
                        <Typography sx={{ minWidth: 92, textAlign: 'right', fontWeight: 600, fontSize: '0.82rem' }}>
                          {formatPKR(lineTotal)}
                        </Typography>
                        {form.items.length > 1 && (
                          <IconButton color="error" size="small" onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}>
                            <Trash2 size={16} />
                          </IconButton>
                        )}
                      </Stack>
                    );
                  })}
                </Stack>
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField label="Discount (PKR)" type="number" inputProps={{ step: '0.01' }} fullWidth value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} />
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
            <Button onClick={() => setOpenModal(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? 'Saving...' : editingQuotation ? 'Save Quotation Changes' : 'Create Quotation'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
