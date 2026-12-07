import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid2 as Grid,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useParams } from 'react-router-dom';
import { Plus, Save } from 'lucide-react';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import KpiCard from '../../components/common/KpiCard';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import {
  useGetProjectQuery,
  useUpdateProjectMutation,
  useGetProjectConsumptionsQuery,
  useAddProjectConsumptionMutation,
  useGetProjectProfitabilityQuery,
} from '../sales/salesApi';
import { useGetMaterialsQuery } from '../inventory/inventoryApi';
import { formatDate, formatNumber, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { showToast } from '../ui/uiSlice';

export default function ProjectDetailPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const [tab, setTab] = useState(0);
  const [openConsume, setOpenConsume] = useState(false);
  const [costForm, setCostForm] = useState({ status: 'APPROVED', labour_cost: '0', transport_cost: '0', installation_cost: '0', other_cost: '0' });
  const [consForm, setConsForm] = useState({ material: '', consumption_date: todayISO(), quantity: '', is_wastage: false, notes: '' });

  const { data: project, isLoading } = useGetProjectQuery(id);
  const { data: consumptions = [] } = useGetProjectConsumptionsQuery(id);
  const { data: prof } = useGetProjectProfitabilityQuery(id);
  const { data: matsData } = useGetMaterialsQuery({ page_size: 200 });

  const [updateProject, { isLoading: savingCost }] = useUpdateProjectMutation();
  const [addConsumption, { isLoading: savingCons }] = useAddProjectConsumptionMutation();

  useEffect(() => {
    if (project) {
      setCostForm({
        status: project.status,
        labour_cost: project.labour_cost,
        transport_cost: project.transport_cost,
        installation_cost: project.installation_cost,
        other_cost: project.other_cost,
      });
    }
  }, [project]);

  const handleSaveCost = async (e) => {
    e.preventDefault();
    try {
      await updateProject({ id, ...costForm }).unwrap();
      dispatch(showToast({ message: 'Project costing & status updated.' }));
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleConsume = async (e) => {
    e.preventDefault();
    try {
      await addConsumption({ id, ...consForm }).unwrap();
      dispatch(showToast({ message: 'Material issued to project & stock deducted.' }));
      setOpenConsume(false);
      setConsForm({ material: '', consumption_date: todayISO(), quantity: '', is_wastage: false, notes: '' });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader
        title={`${project?.job_number || 'Project'} — ${project?.title || ''}`}
        subtitle={`${project?.client_name || ''} • ${project?.site_address || ''}`}
        breadcrumbs={[{ label: 'Projects', to: '/projects' }, { label: project?.job_number || `#${id}` }]}
        action={{ label: 'Issue Material', icon: <Plus size={16} />, onClick: () => setOpenConsume(true) }}
      />

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 3 }}><KpiCard title="Project Revenue" value={formatPKR(prof?.effective_revenue)} loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 3 }}><KpiCard title="Material Cost" value={formatPKR(prof?.material_cost)} loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 3 }}><KpiCard title="Total Project Cost" value={formatPKR(prof?.total_project_cost)} loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 3 }}><KpiCard title="Net Project Profit" value={formatPKR(prof?.project_profit)} subtitle={`Margin: ${prof?.profit_margin_pct || 0}%`} loading={isLoading} /></Grid>
      </Grid>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5, borderBottom: '1px solid #E4EAF0' }}>
        <Tab label="Costing & Status" />
        <Tab label="Material Consumption" />
        <Tab label="Doors / Windows Items" />
      </Tabs>

      {tab === 0 && (
        <Card>
          <CardContent>
            <form onSubmit={handleSaveCost}>
              <Grid container spacing={2.5}>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <TextField select fullWidth label="Project Status" value={costForm.status} onChange={(e) => setCostForm({ ...costForm, status: e.target.value })}>
                    {['QUOTATION', 'APPROVED', 'IN_PROGRESS', 'DELIVERED', 'COMPLETED', 'CANCELLED'].map((s) => (
                      <MenuItem key={s} value={s}>{s.replace(/_/g, ' ')}</MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 6, sm: 4 }}><TextField label="Labour Cost (PKR)" type="number" inputProps={{ step: '0.01' }} fullWidth value={costForm.labour_cost} onChange={(e) => setCostForm({ ...costForm, labour_cost: e.target.value })} /></Grid>
                <Grid size={{ xs: 6, sm: 4 }}><TextField label="Transport Cost (PKR)" type="number" inputProps={{ step: '0.01' }} fullWidth value={costForm.transport_cost} onChange={(e) => setCostForm({ ...costForm, transport_cost: e.target.value })} /></Grid>
                <Grid size={{ xs: 6, sm: 4 }}><TextField label="Installation Cost (PKR)" type="number" inputProps={{ step: '0.01' }} fullWidth value={costForm.installation_cost} onChange={(e) => setCostForm({ ...costForm, installation_cost: e.target.value })} /></Grid>
                <Grid size={{ xs: 6, sm: 4 }}><TextField label="Other Expenses (PKR)" type="number" inputProps={{ step: '0.01' }} fullWidth value={costForm.other_cost} onChange={(e) => setCostForm({ ...costForm, other_cost: e.target.value })} /></Grid>
                <Grid size={{ xs: 12 }}>
                  <Button type="submit" variant="contained" startIcon={<Save size={16} />} disabled={savingCost}>
                    Save Project Costing
                  </Button>
                </Grid>
              </Grid>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === 1 && (
        <DataTable
          rows={consumptions}
          emptyTitle="No material consumed yet"
          columns={[
            { id: 'consumption_date', label: 'Date', render: (r) => formatDate(r.consumption_date) },
            { id: 'material_name', label: 'Material', render: (r) => `${r.material_name} (${r.material_sku})` },
            { id: 'quantity', label: 'Quantity', align: 'right', render: (r) => `${formatNumber(r.quantity, 2)} ${r.material_unit}` },
            { id: 'unit_cost', label: 'Unit Cost', align: 'right', render: (r) => formatPKR(r.unit_cost) },
            { id: 'total_cost', label: 'Total Cost', align: 'right', render: (r) => <Typography fontWeight={700}>{formatPKR(r.total_cost)}</Typography> },
            { id: 'is_wastage', label: 'Type', render: (r) => <StatusBadge status={r.is_wastage ? 'WASTAGE' : 'ACTIVE'} label={r.is_wastage ? 'Wastage' : 'Consumed'} /> },
            { id: 'notes', label: 'Notes' },
          ]}
        />
      )}

      {tab === 2 && (
        <DataTable
          rows={project?.items || []}
          emptyTitle="No items listed on this project"
          columns={[
            { id: 'item_type', label: 'Door / Window Type' },
            { id: 'size', label: 'Dimensions (W × H)', render: (r) => `${r.width} × ${r.height}` },
            { id: 'colour', label: 'Colour' },
            { id: 'glass_type', label: 'Glass' },
            { id: 'quantity', label: 'Qty', align: 'right' },
            { id: 'rate', label: 'Rate', align: 'right', render: (r) => formatPKR(r.rate) },
            { id: 'total_amount', label: 'Total', align: 'right', render: (r) => formatPKR(r.total_amount) },
          ]}
        />
      )}

      <Dialog open={openConsume} onClose={() => setOpenConsume(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleConsume}>
          <DialogTitle>Issue Material to {project?.job_number}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField select required label="Material" value={consForm.material} onChange={(e) => setConsForm({ ...consForm, material: e.target.value })}>
                {(matsData?.results || []).map((m) => (
                  <MenuItem key={m.id} value={m.id}>{m.name} (Avail: {m.current_stock} {m.unit})</MenuItem>
                ))}
              </TextField>
              <TextField label="Date" type="date" InputLabelProps={{ shrink: true }} required value={consForm.consumption_date} onChange={(e) => setConsForm({ ...consForm, consumption_date: e.target.value })} />
              <TextField label="Quantity" type="number" inputProps={{ step: '0.001', min: '0.001' }} required value={consForm.quantity} onChange={(e) => setConsForm({ ...consForm, quantity: e.target.value })} />
              <FormControlLabel control={<Checkbox checked={consForm.is_wastage} onChange={(e) => setConsForm({ ...consForm, is_wastage: e.target.checked })} />} label="Mark as Material Wastage" />
              <TextField label="Notes" multiline rows={2} value={consForm.notes} onChange={(e) => setConsForm({ ...consForm, notes: e.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenConsume(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={savingCons}>Issue Material</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
