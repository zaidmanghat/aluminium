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
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import { useGetVendorsQuery, useCreateVendorMutation, useUpdateVendorMutation } from './vendorsApi';
import { formatPKR, extractApiError } from '../../utils/formatters';
import { showToast } from '../ui/uiSlice';

const EMPTY_VENDOR = {
  name: '', phone: '', address: '', vendor_type: 'ALUMINIUM', opening_balance: '0.00', notes: '', status: 'ACTIVE',
};

export default function VendorsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [vendorType, setVendorType] = useState('');
  const [page, setPage] = useState(0);
  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_VENDOR);

  const { data, isLoading } = useGetVendorsQuery({
    search: search || undefined,
    vendor_type: vendorType || undefined,
    page: page + 1,
  });
  const [createVendor, { isLoading: creating }] = useCreateVendorMutation();
  const [updateVendor, { isLoading: updating }] = useUpdateVendorMutation();

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await updateVendor({ id: editing.id, ...form }).unwrap();
        dispatch(showToast({ message: 'Vendor updated.' }));
      } else {
        await createVendor(form).unwrap();
        dispatch(showToast({ message: 'Vendor created.' }));
      }
      setOpenModal(false);
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader
        title="Vendors & Suppliers"
        subtitle="Manage aluminium, glass, and hardware suppliers with full payable ledgers."
        breadcrumbs={[{ label: 'Parties' }, { label: 'Vendors' }]}
        action={{ label: 'Add Vendor', icon: <Plus size={16} />, onClick: () => { setEditing(null); setForm(EMPTY_VENDOR); setOpenModal(true); } }}
      />

      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <TextField placeholder="Search vendors..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 260, flex: 1 }} />
          <TextField select label="Supplier Type" value={vendorType} onChange={(e) => setVendorType(e.target.value)} sx={{ minWidth: 180 }}>
            <MenuItem value="">All Types</MenuItem>
            <MenuItem value="ALUMINIUM">Aluminium</MenuItem>
            <MenuItem value="GLASS">Glass</MenuItem>
            <MenuItem value="HARDWARE">Hardware</MenuItem>
            <MenuItem value="OTHER">Other</MenuItem>
          </TextField>
        </CardContent>
      </Card>

      <DataTable
        loading={isLoading}
        rows={data?.results || []}
        totalCount={data?.count || 0}
        page={page}
        onPageChange={setPage}
        onRowClick={(r) => navigate(`/vendors/${r.id}`)}
        columns={[
          { id: 'name', label: 'Vendor Name', render: (r) => <Typography fontWeight={600}>{r.name}</Typography> },
          { id: 'vendor_type_display', label: 'Category' },
          { id: 'phone', label: 'Phone' },
          { id: 'opening_balance', label: 'Opening', align: 'right', render: (r) => formatPKR(r.opening_balance) },
          { id: 'current_balance', label: 'Payable Balance', align: 'right', render: (r) => <Typography fontWeight={700} color={Number(r.current_balance) > 0 ? '#B45309' : '#16794F'}>{formatPKR(r.current_balance)}</Typography> },
          { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            id: 'actions',
            label: 'Actions',
            align: 'right',
            render: (r) => (
              <Stack direction="row" spacing={1} justifyContent="flex-end">
                <Button size="small" variant="outlined" startIcon={<Eye size={14} />} onClick={(e) => { e.stopPropagation(); navigate(`/vendors/${r.id}`); }}>Ledger</Button>
                <Button size="small" startIcon={<Edit2 size={14} />} onClick={(e) => { e.stopPropagation(); setEditing(r); setForm({ ...EMPTY_VENDOR, ...r }); setOpenModal(true); }}>Edit</Button>
              </Stack>
            ),
          },
        ]}
      />

      <Dialog open={openModal} onClose={() => setOpenModal(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>{editing ? 'Edit Vendor' : 'Add Vendor'}</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid size={{ xs: 12 }}><TextField label="Vendor Name" fullWidth required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="Phone" fullWidth required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField select label="Type" fullWidth value={form.vendor_type} onChange={(e) => setForm({ ...form, vendor_type: e.target.value })}>
                  <MenuItem value="ALUMINIUM">Aluminium</MenuItem>
                  <MenuItem value="GLASS">Glass</MenuItem>
                  <MenuItem value="HARDWARE">Hardware</MenuItem>
                  <MenuItem value="OTHER">Other</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Opening Payable (PKR)" type="number" inputProps={{ step: '0.01' }} fullWidth disabled={Boolean(editing)} value={form.opening_balance} onChange={(e) => setForm({ ...form, opening_balance: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField select label="Status" fullWidth value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <MenuItem value="ACTIVE">Active</MenuItem>
                  <MenuItem value="INACTIVE">Inactive</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 12 }}><TextField label="Address" fullWidth multiline rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Grid>
              <Grid size={{ xs: 12 }}><TextField label="Notes" fullWidth multiline rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenModal(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={creating || updating}>Save Vendor</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
