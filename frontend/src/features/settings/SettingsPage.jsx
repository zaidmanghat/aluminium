import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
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
import { Plus, Save, Trash2 } from 'lucide-react';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import {
  useGetCompanySettingsQuery,
  useUpdateCompanySettingsMutation,
  useGetIncomeCategoriesQuery,
  useCreateIncomeCategoryMutation,
  useDeleteIncomeCategoryMutation,
  useGetExpenseCategoriesQuery,
  useCreateExpenseCategoryMutation,
  useDeleteExpenseCategoryMutation,
  useGetAuditLogsQuery,
} from './settingsApi';
import {
  useGetUsersQuery,
  useCreateUserMutation,
  useDeactivateUserMutation,
  useGetRolesSummaryQuery,
} from '../auth/authApi';
import { showToast } from '../ui/uiSlice';
import { extractApiError, formatDate } from '../../utils/formatters';

export default function SettingsPage() {
  const dispatch = useDispatch();
  const [tab, setTab] = useState(0);
  const [companyForm, setCompanyForm] = useState({});
  const [newIncCat, setNewIncCat] = useState('');
  const [newExpCat, setNewExpCat] = useState('');
  const [openUserModal, setOpenUserModal] = useState(false);
  const [userForm, setUserForm] = useState({ email: '', full_name: '', phone: '', role: 'STAFF', password: '' });

  const { data: company } = useGetCompanySettingsQuery();
  const [updateCompany, { isLoading: savingCompany }] = useUpdateCompanySettingsMutation();
  const { data: incCats } = useGetIncomeCategoriesQuery({ page_size: 100 });
  const [createIncCat] = useCreateIncomeCategoryMutation();
  const [deleteIncCat] = useDeleteIncomeCategoryMutation();
  const { data: expCats } = useGetExpenseCategoriesQuery({ page_size: 100 });
  const [createExpCat] = useCreateExpenseCategoryMutation();
  const [deleteExpCat] = useDeleteExpenseCategoryMutation();
  const { data: usersData, isLoading: loadingUsers } = useGetUsersQuery({ page_size: 100 });
  const [createUser, { isLoading: creatingUser }] = useCreateUserMutation();
  const [deactivateUser] = useDeactivateUserMutation();
  const { data: rolesData } = useGetRolesSummaryQuery();
  const { data: auditData, isLoading: loadingAudit } = useGetAuditLogsQuery({ page_size: 50 });

  useEffect(() => {
    if (company) setCompanyForm(company);
  }, [company]);

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...companyForm };
      delete payload.logo;
      delete payload.id;
      delete payload.updated_at;
      await updateCompany(payload).unwrap();
      dispatch(showToast({ message: 'Company settings saved.' }));
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await createUser(userForm).unwrap();
      dispatch(showToast({ message: 'User created successfully.' }));
      setOpenUserModal(false);
      setUserForm({ email: '', full_name: '', phone: '', role: 'STAFF', password: '' });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader
        title="System Settings"
        subtitle="Configure company branding, document numbering, categories, users, roles, and audit logs."
        breadcrumbs={[{ label: 'Settings' }]}
      />

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5, borderBottom: '1px solid #E4EAF0' }} variant="scrollable">
        <Tab label="Company & Numbering" />
        <Tab label="Income & Expense Categories" />
        <Tab label="User Management" />
        <Tab label="Roles & Permissions" />
        <Tab label="Audit Logs" />
      </Tabs>

      {tab === 0 && (
        <Card>
          <CardContent>
            <form onSubmit={handleSaveCompany}>
              <Grid container spacing={2.5}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Company Name" fullWidth value={companyForm.company_name || ''} onChange={(e) => setCompanyForm({ ...companyForm, company_name: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField label="Phone" fullWidth value={companyForm.phone || ''} onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField label="NTN / Tax ID" fullWidth value={companyForm.ntn || ''} onChange={(e) => setCompanyForm({ ...companyForm, ntn: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Address" fullWidth multiline rows={2} value={companyForm.address || ''} onChange={(e) => setCompanyForm({ ...companyForm, address: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Bank Details (Printed on Invoices)" fullWidth multiline rows={2} value={companyForm.bank_details || ''} onChange={(e) => setCompanyForm({ ...companyForm, bank_details: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 6, md: 2 }}>
                  <TextField label="Invoice Prefix" fullWidth value={companyForm.invoice_prefix || 'INV'} onChange={(e) => setCompanyForm({ ...companyForm, invoice_prefix: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 6, md: 2 }}>
                  <TextField label="Challan Prefix" fullWidth value={companyForm.challan_prefix || 'DC'} onChange={(e) => setCompanyForm({ ...companyForm, challan_prefix: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 6, md: 2 }}>
                  <TextField label="Quotation Prefix" fullWidth value={companyForm.quotation_prefix || 'QT'} onChange={(e) => setCompanyForm({ ...companyForm, quotation_prefix: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 6, md: 2 }}>
                  <TextField label="Project Prefix" fullWidth value={companyForm.project_prefix || 'JOB'} onChange={(e) => setCompanyForm({ ...companyForm, project_prefix: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 6, md: 2 }}>
                  <TextField label="Default Tax %" type="number" fullWidth value={companyForm.default_tax_rate || 0} onChange={(e) => setCompanyForm({ ...companyForm, default_tax_rate: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 6, md: 2 }}>
                  <TextField label="Currency" fullWidth value={companyForm.currency || 'PKR'} onChange={(e) => setCompanyForm({ ...companyForm, currency: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Invoice Terms" fullWidth multiline rows={2} value={companyForm.invoice_terms || ''} onChange={(e) => setCompanyForm({ ...companyForm, invoice_terms: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Challan Terms" fullWidth multiline rows={2} value={companyForm.challan_terms || ''} onChange={(e) => setCompanyForm({ ...companyForm, challan_terms: e.target.value })} />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Button type="submit" variant="contained" startIcon={<Save size={16} />} disabled={savingCompany}>
                    {savingCompany ? 'Saving...' : 'Save Company Settings'}
                  </Button>
                </Grid>
              </Grid>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === 1 && (
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" sx={{ mb: 2 }}>Income Categories</Typography>
                <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                  <TextField fullWidth placeholder="New income category" value={newIncCat} onChange={(e) => setNewIncCat(e.target.value)} />
                  <Button
                    variant="contained"
                    onClick={async () => {
                      if (!newIncCat.trim()) return;
                      await createIncCat({ name: newIncCat.trim() });
                      setNewIncCat('');
                      dispatch(showToast({ message: 'Income category added.' }));
                    }}
                  >
                    Add
                  </Button>
                </Stack>
                <Stack spacing={1}>
                  {(incCats?.results || []).map((c) => (
                    <Box key={c.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.25, borderRadius: 2, bgcolor: '#F8FAFC', border: '1px solid #E4EAF0' }}>
                      <Typography fontWeight={500}>{c.name}</Typography>
                      {!c.is_system && (
                        <Button size="small" color="error" onClick={() => deleteIncCat(c.id)} startIcon={<Trash2 size={14} />}>Delete</Button>
                      )}
                    </Box>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" sx={{ mb: 2 }}>Expense Categories</Typography>
                <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                  <TextField fullWidth placeholder="New expense category" value={newExpCat} onChange={(e) => setNewExpCat(e.target.value)} />
                  <Button
                    variant="contained"
                    onClick={async () => {
                      if (!newExpCat.trim()) return;
                      await createExpCat({ name: newExpCat.trim() });
                      setNewExpCat('');
                      dispatch(showToast({ message: 'Expense category added.' }));
                    }}
                  >
                    Add
                  </Button>
                </Stack>
                <Stack spacing={1}>
                  {(expCats?.results || []).map((c) => (
                    <Box key={c.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.25, borderRadius: 2, bgcolor: '#F8FAFC', border: '1px solid #E4EAF0' }}>
                      <Typography fontWeight={500}>{c.name}</Typography>
                      {!c.is_system && (
                        <Button size="small" color="error" onClick={() => deleteExpCat(c.id)} startIcon={<Trash2 size={14} />}>Delete</Button>
                      )}
                    </Box>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {tab === 2 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
            <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setOpenUserModal(true)}>
              Add User
            </Button>
          </Box>
          <DataTable
            loading={loadingUsers}
            rows={usersData?.results || []}
            columns={[
              { id: 'full_name', label: 'Full Name', render: (r) => <Typography fontWeight={600}>{r.full_name}</Typography> },
              { id: 'email', label: 'Email' },
              { id: 'phone', label: 'Phone', render: (r) => r.phone || '—' },
              { id: 'role', label: 'Role', render: (r) => <StatusBadge status={r.role} /> },
              { id: 'is_active', label: 'Status', render: (r) => <StatusBadge status={r.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
              {
                id: 'actions',
                label: 'Actions',
                align: 'right',
                render: (r) =>
                  r.is_active ? (
                    <Button size="small" color="error" onClick={() => deactivateUser(r.id)}>Deactivate</Button>
                  ) : null,
              },
            ]}
          />
        </Box>
      )}

      {tab === 3 && (
        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>Role-Based Access Matrix</Typography>
            <DataTable
              rows={Object.entries(rolesData?.modules || {}).map(([mod, roles]) => ({ id: mod, module: mod, roles }))}
              columns={[
                { id: 'module', label: 'Module', render: (r) => <Typography fontWeight={600} sx={{ textTransform: 'capitalize' }}>{r.module}</Typography> },
                {
                  id: 'roles',
                  label: 'Authorized Roles',
                  render: (r) => (
                    <Stack direction="row" spacing={0.75} flexWrap="wrap">
                      {r.roles.map((role) => <Chip key={role} label={role} size="small" sx={{ bgcolor: '#EEF4ED', color: '#134074' }} />)}
                    </Stack>
                  ),
                },
              ]}
            />
          </CardContent>
        </Card>
      )}

      {tab === 4 && (
        <DataTable
          loading={loadingAudit}
          rows={auditData?.results || []}
          columns={[
            { id: 'timestamp', label: 'Timestamp', render: (r) => formatDate(r.timestamp, 'DD MMM YYYY HH:mm') },
            { id: 'user_name', label: 'User' },
            { id: 'action', label: 'Action', render: (r) => <StatusBadge status={r.action} /> },
            { id: 'entity_type', label: 'Entity' },
            { id: 'entity_id', label: 'ID' },
            { id: 'description', label: 'Details', render: (r) => r.description || JSON.stringify(r.after_data || {}).slice(0, 80) },
          ]}
        />
      )}

      {/* Create User Modal */}
      <Dialog open={openUserModal} onClose={() => setOpenUserModal(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleCreateUser}>
          <DialogTitle>Create System User</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField label="Full Name" required value={userForm.full_name} onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })} />
              <TextField label="Email" type="email" required value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
              <TextField label="Phone" value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} />
              <TextField select label="Role" value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
                <MenuItem value="ADMIN">Admin / Owner</MenuItem>
                <MenuItem value="ACCOUNTANT">Accountant</MenuItem>
                <MenuItem value="STORE_MANAGER">Store Manager</MenuItem>
                <MenuItem value="STAFF">Staff</MenuItem>
              </TextField>
              <TextField label="Password (min 8 chars)" type="password" required value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenUserModal(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={creatingUser}>Create User</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
