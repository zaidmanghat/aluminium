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
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Plus, Eye, Edit2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import { useGetClientsQuery, useCreateClientMutation, useUpdateClientMutation } from './clientsApi';
import { formatPKR, extractApiError } from '../../utils/formatters';
import { showToast } from '../ui/uiSlice';

const EMPTY_CLIENT = {
  name: '', company_name: '', phone: '', whatsapp_number: '',
  address: '', city: '', cnic_ntn: '', opening_balance: '0.00', notes: '', status: 'ACTIVE',
};

export default function ClientsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [balanceFilter, setBalanceFilter] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_CLIENT);

  const { data, isLoading, error } = useGetClientsQuery({
    search: search || undefined,
    balance_status: balanceFilter || undefined,
    page: page + 1,
    page_size: rowsPerPage,
  });
  const [createClient, { isLoading: creating }] = useCreateClientMutation();
  const [updateClient, { isLoading: updating }] = useUpdateClientMutation();

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_CLIENT);
    setOpenModal(true);
  };

  const openEdit = (row, e) => {
    e.stopPropagation();
    setEditing(row);
    setForm({ ...EMPTY_CLIENT, ...row });
    setOpenModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await updateClient({ id: editing.id, ...form }).unwrap();
        dispatch(showToast({ message: 'Client updated.' }));
      } else {
        await createClient(form).unwrap();
        dispatch(showToast({ message: 'Client created.' }));
      }
      setOpenModal(false);
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader
        title="Clients & Receivables"
        subtitle="Manage customers, contact details, opening balances, and client ledgers."
        breadcrumbs={[{ label: 'Parties' }, { label: 'Clients' }]}
        action={{ label: 'Add Client', icon: <Plus size={16} />, onClick: openAdd }}
      />

      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <TextField
            placeholder="Search by name, company, phone, city..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            sx={{ minWidth: 280, flex: 1 }}
          />
          <TextField
            select
            label="Balance Filter"
            value={balanceFilter}
            onChange={(e) => { setBalanceFilter(e.target.value); setPage(0); }}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All Clients</MenuItem>
            <MenuItem value="pending">Pending Balance (&gt; 0)</MenuItem>
            <MenuItem value="cleared">Cleared (&le; 0)</MenuItem>
          </TextField>
        </CardContent>
      </Card>

      <DataTable
        loading={isLoading}
        error={error ? extractApiError(error) : null}
        rows={data?.results || []}
        totalCount={data?.count || 0}
        page={page}
        rowsPerPage={rowsPerPage}
        onPageChange={setPage}
        onRowsPerPageChange={(n) => { setRowsPerPage(n); setPage(0); }}
        onRowClick={(r) => navigate(`/clients/${r.id}`)}
        columns={[
          {
            id: 'name',
            label: 'Client',
            render: (r) => (
              <Box>
                <Typography fontWeight={600}>{r.name}</Typography>
                {r.company_name && <Typography variant="caption" color="text.secondary">{r.company_name}</Typography>}
              </Box>
            ),
          },
          { id: 'phone', label: 'Phone' },
          { id: 'city', label: 'City', render: (r) => r.city || '—' },
          { id: 'opening_balance', label: 'Opening', align: 'right', render: (r) => formatPKR(r.opening_balance) },
          {
            id: 'current_balance',
            label: 'Receivable Balance',
            align: 'right',
            render: (r) => (
              <Typography fontWeight={700} color={Number(r.current_balance) > 0 ? '#C81E1E' : '#16794F'}>
                {formatPKR(r.current_balance)}
              </Typography>
            ),
          },
          { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            id: 'actions',
            label: 'Actions',
            align: 'right',
            render: (r) => (
              <Stack direction="row" spacing={1} justifyContent="flex-end">
                <Button size="small" variant="outlined" startIcon={<Eye size={14} />} onClick={(e) => { e.stopPropagation(); navigate(`/clients/${r.id}`); }}>
                  Ledger
                </Button>
                <Button size="small" variant="text" startIcon={<Edit2 size={14} />} onClick={(e) => openEdit(r, e)}>
                  Edit
                </Button>
              </Stack>
            ),
          },
        ]}
      />

      <Dialog open={openModal} onClose={() => setOpenModal(false)} maxWidth="md" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>{editing ? 'Edit Client' : 'Add New Client'}</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Client Name" fullWidth required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Company Name" fullWidth value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Phone Number" fullWidth required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="WhatsApp Number" fullWidth value={form.whatsapp_number} onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="City" fullWidth value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="CNIC / NTN" fullWidth value={form.cnic_ntn} onChange={(e) => setForm({ ...form, cnic_ntn: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Opening Balance (PKR)"
                  type="number"
                  inputProps={{ step: '0.01' }}
                  fullWidth
                  disabled={Boolean(editing)}
                  value={form.opening_balance}
                  onChange={(e) => setForm({ ...form, opening_balance: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField select label="Status" fullWidth value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <MenuItem value="ACTIVE">Active</MenuItem>
                  <MenuItem value="INACTIVE">Inactive</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField label="Address" fullWidth multiline rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField label="Notes" fullWidth multiline rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenModal(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={creating || updating}>
              {creating || updating ? 'Saving...' : 'Save Client'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
