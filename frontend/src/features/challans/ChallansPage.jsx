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
import { Plus, Trash2, Send, CheckCircle2, FileDown } from 'lucide-react';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import {
  useGetChallansQuery,
  useCreateChallanMutation,
  useDispatchChallanMutation,
  useDeliverChallanMutation,
  useGetProjectsQuery,
} from '../sales/salesApi';
import { useGetClientsQuery } from '../clients/clientsApi';
import { useGetMaterialsQuery } from '../inventory/inventoryApi';
import { useGetCompanySettingsQuery } from '../settings/settingsApi';
import { formatDate, todayISO, extractApiError } from '../../utils/formatters';
import { generateBusinessDocumentPDF } from '../../utils/exportUtils';
import { showToast } from '../ui/uiSlice';

export default function ChallansPage() {
  const dispatch = useDispatch();
  const [openAdd, setOpenAdd] = useState(false);
  const [form, setForm] = useState({
    challan_date: todayISO(), client: '', project: '', delivery_address: '',
    vehicle_number: '', driver_name: '', driver_phone: '', notes: '', auto_dispatch: true,
    items: [{ material: '', description: '', quantity: '1', unit: 'Piece', unit_price: '0' }],
  });

  const { data, isLoading } = useGetChallansQuery({ page_size: 50 });
  const { data: clientsData } = useGetClientsQuery({ page_size: 200 });
  const { data: projectsData } = useGetProjectsQuery({ page_size: 200 });
  const { data: matsData } = useGetMaterialsQuery({ page_size: 200 });
  const { data: company } = useGetCompanySettingsQuery();

  const [createChallan, { isLoading: saving }] = useCreateChallanMutation();
  const [dispatchChallan] = useDispatchChallanMutation();
  const [deliverChallan] = useDeliverChallanMutation();

  const materials = matsData?.results || [];

  const updateLine = (idx, field, val) => {
    const next = [...form.items];
    next[idx] = { ...next[idx], [field]: val };
    if (field === 'material') {
      const m = materials.find((x) => String(x.id) === String(val));
      if (m) {
        next[idx].description = m.name;
        next[idx].unit = m.unit;
        next[idx].unit_price = m.selling_price;
      }
    }
    setForm({ ...form, items: next });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await createChallan({
        ...form,
        project: form.project || null,
        items: form.items.map((i) => ({ ...i, material: i.material || null })),
      }).unwrap();
      dispatch(showToast({ message: 'Delivery Challan created & stock updated.' }));
      setOpenAdd(false);
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handlePDF = (dc) => {
    generateBusinessDocumentPDF({
      docTitle: 'Delivery Challan',
      docNumber: dc.challan_number,
      docDate: dc.challan_date,
      company,
      party: { name: dc.client_name, phone: dc.client_phone, address: dc.delivery_address },
      metaLines: [
        dc.project_job ? `Job #: ${dc.project_job}` : '',
        dc.vehicle_number ? `Vehicle: ${dc.vehicle_number}` : '',
        dc.driver_name ? `Driver: ${dc.driver_name} (${dc.driver_phone || ''})` : '',
      ].filter(Boolean),
      columns: [
        { header: '#', accessor: (_, i) => i + 1 },
        { header: 'Material / Description', accessor: 'description' },
        { header: 'Dispatched Qty', accessor: 'quantity' },
        { header: 'Returned', accessor: 'returned_quantity' },
        { header: 'Net Qty', accessor: 'net_quantity' },
        { header: 'Unit', accessor: 'unit' },
      ],
      items: dc.items || [],
      terms: company?.challan_terms,
      showSignatures: true,
      filename: `${dc.challan_number}.pdf`,
    });
  };

  return (
    <Box>
      <PageHeader
        title="Delivery Challans"
        subtitle="Dispatch goods to client sites with automatic stock deduction, returns, and printable A4 challans."
        breadcrumbs={[{ label: 'Sales' }, { label: 'Delivery Challans' }]}
        action={{ label: 'New Challan', icon: <Plus size={16} />, onClick: () => setOpenAdd(true) }}
      />

      <DataTable
        loading={isLoading}
        rows={data?.results || []}
        columns={[
          { id: 'challan_number', label: 'Challan #', render: (r) => <Typography fontWeight={600}>{r.challan_number}</Typography> },
          { id: 'challan_date', label: 'Date', render: (r) => formatDate(r.challan_date) },
          { id: 'client_name', label: 'Client' },
          { id: 'project_job', label: 'Job #', render: (r) => r.project_job || '—' },
          { id: 'vehicle_number', label: 'Vehicle / Driver', render: (r) => [r.vehicle_number, r.driver_name].filter(Boolean).join(' • ') || '—' },
          { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            id: 'actions',
            label: 'Actions',
            align: 'right',
            render: (r) => (
              <Stack direction="row" spacing={1} justifyContent="flex-end">
                <Button size="small" variant="outlined" startIcon={<FileDown size={14} />} onClick={() => handlePDF(r)}>PDF</Button>
                {r.status === 'DRAFT' && (
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<Send size={13} />}
                    onClick={async () => {
                      try {
                        await dispatchChallan(r.id).unwrap();
                        dispatch(showToast({ message: 'Challan dispatched & stock deducted.' }));
                      } catch (err) {
                        dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
                      }
                    }}
                  >
                    Dispatch
                  </Button>
                )}
                {r.status === 'DISPATCHED' && (
                  <Button
                    size="small"
                    color="success"
                    variant="outlined"
                    startIcon={<CheckCircle2 size={13} />}
                    onClick={async () => {
                      await deliverChallan({ id: r.id, receiver_name: r.client_name });
                      dispatch(showToast({ message: 'Challan marked delivered.' }));
                    }}
                  >
                    Mark Delivered
                  </Button>
                )}
              </Stack>
            ),
          },
        ]}
      />

      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} maxWidth="md" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>Create Delivery Challan</DialogTitle>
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
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField label="Challan Date" type="date" InputLabelProps={{ shrink: true }} required fullWidth value={form.challan_date} onChange={(e) => setForm({ ...form, challan_date: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField label="Vehicle Number" fullWidth value={form.vehicle_number} onChange={(e) => setForm({ ...form, vehicle_number: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField label="Driver Name" fullWidth value={form.driver_name} onChange={(e) => setForm({ ...form, driver_name: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField label="Driver Phone" fullWidth value={form.driver_phone} onChange={(e) => setForm({ ...form, driver_phone: e.target.value })} /></Grid>
              <Grid size={{ xs: 12 }}><TextField label="Delivery Address" fullWidth value={form.delivery_address} onChange={(e) => setForm({ ...form, delivery_address: e.target.value })} /></Grid>

              <Grid size={{ xs: 12 }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>Challan Items</Typography>
                <Stack spacing={1.25}>
                  {form.items.map((item, idx) => (
                    <Stack key={idx} direction="row" spacing={1} alignItems="center">
                      <TextField select label="Stock Material (Optional)" sx={{ flex: 2 }} value={item.material} onChange={(e) => updateLine(idx, 'material', e.target.value)}>
                        <MenuItem value="">Custom Fabricated Item</MenuItem>
                        {materials.map((m) => <MenuItem key={m.id} value={m.id}>{m.name} (Avail: {m.current_stock})</MenuItem>)}
                      </TextField>
                      <TextField label="Description" required sx={{ flex: 2 }} value={item.description} onChange={(e) => updateLine(idx, 'description', e.target.value)} />
                      <TextField label="Qty" type="number" inputProps={{ step: '0.01', min: '0.01' }} required sx={{ width: 90 }} value={item.quantity} onChange={(e) => updateLine(idx, 'quantity', e.target.value)} />
                      <TextField label="Unit" sx={{ width: 90 }} value={item.unit} onChange={(e) => updateLine(idx, 'unit', e.target.value)} />
                      {form.items.length > 1 && (
                        <IconButton color="error" size="small" onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}><Trash2 size={16} /></IconButton>
                      )}
                    </Stack>
                  ))}
                  <Button size="small" sx={{ alignSelf: 'flex-start' }} onClick={() => setForm({ ...form, items: [...form.items, { material: '', description: '', quantity: '1', unit: 'Piece', unit_price: '0' }] })}>
                    + Add Item
                  </Button>
                </Stack>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>Create & Dispatch Challan</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
