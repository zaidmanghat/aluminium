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
  TextField,
  Typography,
} from '@mui/material';
import { Plus, Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import { useGetProjectsQuery, useCreateProjectMutation } from '../sales/salesApi';
import { useGetClientsQuery } from '../clients/clientsApi';
import { formatDate, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { showToast } from '../ui/uiSlice';

export default function ProjectsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [openAdd, setOpenAdd] = useState(false);
  const [form, setForm] = useState({
    client: '', title: '', project_type: 'NEW_INSTALLATION', site_address: '',
    start_date: todayISO(), expected_completion: '', estimated_revenue: '0.00', status: 'APPROVED', notes: '',
  });

  const { data, isLoading } = useGetProjectsQuery({ page_size: 50 });
  const { data: clientsData } = useGetClientsQuery({ page_size: 200 });
  const [createProject, { isLoading: saving }] = useCreateProjectMutation();

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const proj = await createProject({ ...form, expected_completion: form.expected_completion || null }).unwrap();
      dispatch(showToast({ message: `Project ${proj.job_number} created.` }));
      setOpenAdd(false);
      navigate(`/projects/${proj.id}`);
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader
        title="Projects & Orders"
        subtitle="Manage installations, repairs, replacements, material consumption, and job profitability."
        breadcrumbs={[{ label: 'Projects' }]}
        action={{ label: 'New Project', icon: <Plus size={16} />, onClick: () => setOpenAdd(true) }}
      />

      <DataTable
        loading={isLoading}
        rows={data?.results || []}
        onRowClick={(r) => navigate(`/projects/${r.id}`)}
        columns={[
          { id: 'job_number', label: 'Job #', render: (r) => <Typography fontWeight={600}>{r.job_number}</Typography> },
          { id: 'title', label: 'Project Title', render: (r) => r.title || r.project_type_display },
          { id: 'client_name', label: 'Client' },
          { id: 'project_type_display', label: 'Type' },
          { id: 'start_date', label: 'Start Date', render: (r) => formatDate(r.start_date) },
          { id: 'estimated_revenue', label: 'Est. Value', align: 'right', render: (r) => formatPKR(r.estimated_revenue) },
          { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            id: 'actions',
            label: 'Actions',
            align: 'right',
            render: (r) => (
              <Button size="small" variant="outlined" startIcon={<Eye size={14} />} onClick={(e) => { e.stopPropagation(); navigate(`/projects/${r.id}`); }}>
                Costing & Details
              </Button>
            ),
          },
        ]}
      />

      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>Create New Project / Job</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid size={{ xs: 12 }}>
                <TextField select required fullWidth label="Client" value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })}>
                  {(clientsData?.results || []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12 }}><TextField label="Project Title" required fullWidth value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Grid>
              <Grid size={{ xs: 6 }}>
                <TextField select fullWidth label="Project Type" value={form.project_type} onChange={(e) => setForm({ ...form, project_type: e.target.value })}>
                  <MenuItem value="NEW_INSTALLATION">New Installation</MenuItem>
                  <MenuItem value="REPAIR">Repair</MenuItem>
                  <MenuItem value="REPLACEMENT">Replacement</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <TextField label="Est. Revenue (PKR)" type="number" fullWidth value={form.estimated_revenue} onChange={(e) => setForm({ ...form, estimated_revenue: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 6 }}><TextField label="Start Date" type="date" InputLabelProps={{ shrink: true }} fullWidth value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></Grid>
              <Grid size={{ xs: 6 }}><TextField label="Expected Completion" type="date" InputLabelProps={{ shrink: true }} fullWidth value={form.expected_completion} onChange={(e) => setForm({ ...form, expected_completion: e.target.value })} /></Grid>
              <Grid size={{ xs: 12 }}><TextField label="Site Address" fullWidth multiline rows={2} value={form.site_address} onChange={(e) => setForm({ ...form, site_address: e.target.value })} /></Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>Create Project</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
