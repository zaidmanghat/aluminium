import React, { useState } from 'react';
import {
  Alert,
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
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  Plus,
  FileDown,
  CheckCircle,
  Wallet,
  CalendarCheck,
  Edit2,
  Eye,
  UserX,
  UserCheck,
  RefreshCw,
} from 'lucide-react';
import dayjs from 'dayjs';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import KpiCard from '../../components/common/KpiCard';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import MonthlyAttendanceSheet from './MonthlyAttendanceSheet';
import {
  useGetWorkersQuery,
  useCreateWorkerMutation,
  useUpdateWorkerMutation,
  useGetWorkerRecordsQuery,
  useGetAttendanceQuery,
  useMarkAttendanceMutation,
  useGetWorkerAdvancesQuery,
  useCreateWorkerAdvanceMutation,
  useGetSalarySheetsQuery,
  useGenerateSalarySheetsMutation,
  useRecalculateSalarySheetMutation,
  useApproveSalarySheetMutation,
  usePaySalarySheetMutation,
} from './workersApi';
import { useGetAccountsQuery } from '../finance/accountsApi';
import { useGetCompanySettingsQuery } from '../settings/settingsApi';
import { formatDate, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { generateBusinessDocumentPDF } from '../../utils/exportUtils';
import { showToast } from '../ui/uiSlice';

const EMPTY_WORKER = {
  name: '',
  phone: '',
  cnic: '',
  role: 'FABRICATOR',
  joining_date: todayISO(),
  salary_type: 'MONTHLY',
  salary_rate: '',
  overtime_hourly_rate: '0',
  status: 'ACTIVE',
  notes: '',
};

export default function WorkersPage() {
  const dispatch = useDispatch();
  const [tab, setTab] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState({ month: dayjs().month() + 1, year: dayjs().year() });
  const [attDate, setAttDate] = useState(todayISO());
  const [attendanceView, setAttendanceView] = useState('monthly');

  const [openWorker, setOpenWorker] = useState(false);
  const [editingWorker, setEditingWorker] = useState(null);
  const [statusToggleTarget, setStatusToggleTarget] = useState(null);
  const [recordsWorkerId, setRecordsWorkerId] = useState(null);
  const [recordsTab, setRecordsTab] = useState(0);
  const [openAdvance, setOpenAdvance] = useState(false);
  const [paySheet, setPaySheet] = useState(null);
  const [payAccount, setPayAccount] = useState('');
  const [previewSheet, setPreviewSheet] = useState(null);

  const [wForm, setWForm] = useState(EMPTY_WORKER);
  const [advForm, setAdvForm] = useState({
    worker: '', advance_date: todayISO(), amount: '', installment_amount: '0', account: '', notes: '',
  });

  const { data: workersData, isLoading } = useGetWorkersQuery({ page_size: 200 });
  const { data: attData } = useGetAttendanceQuery({ month: period.month, year: period.year, page_size: 200 });
  const { data: advData, isLoading: loadingAdv } = useGetWorkerAdvancesQuery({ page_size: 200 });
  const { data: salData, isLoading: loadingSal } = useGetSalarySheetsQuery({ month: period.month, year: period.year, page_size: 200 });
  const { data: accountsData } = useGetAccountsQuery({ page_size: 50 });
  const { data: company } = useGetCompanySettingsQuery();
  const { data: recordsData, isLoading: loadingRecords } = useGetWorkerRecordsQuery(recordsWorkerId, {
    skip: !recordsWorkerId,
  });

  const [createWorker, { isLoading: savingW }] = useCreateWorkerMutation();
  const [updateWorker, { isLoading: updatingW }] = useUpdateWorkerMutation();
  const [markAttendance] = useMarkAttendanceMutation();
  const [createAdvance, { isLoading: savingAdv }] = useCreateWorkerAdvanceMutation();
  const [generateSalaries, { isLoading: generating }] = useGenerateSalarySheetsMutation();
  const [recalculateSalary] = useRecalculateSalarySheetMutation();
  const [approveSalary] = useApproveSalarySheetMutation();
  const [paySalary, { isLoading: paying }] = usePaySalarySheetMutation();

  const allWorkers = workersData?.results || [];
  const activeWorkers = allWorkers.filter((w) => w.status === 'ACTIVE');
  const inactiveCount = allWorkers.length - activeWorkers.length;
  const accounts = accountsData?.results || [];

  const filteredWorkers = allWorkers.filter((w) => {
    if (statusFilter && w.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        (w.name || '').toLowerCase().includes(q) ||
        (w.phone || '').toLowerCase().includes(q) ||
        (w.cnic || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openAddWorker = () => {
    setEditingWorker(null);
    setWForm({ ...EMPTY_WORKER, joining_date: todayISO() });
    setOpenWorker(true);
  };

  const openEditWorker = (worker) => {
    setEditingWorker(worker);
    setWForm({
      name: worker.name || '',
      phone: worker.phone || '',
      cnic: worker.cnic || '',
      role: worker.role || 'FABRICATOR',
      joining_date: worker.joining_date || todayISO(),
      salary_type: worker.salary_type || 'MONTHLY',
      salary_rate: worker.salary_rate ?? '',
      overtime_hourly_rate: worker.overtime_hourly_rate ?? '0',
      status: worker.status || 'ACTIVE',
      notes: worker.notes || '',
    });
    setOpenWorker(true);
  };

  const handleSaveWorker = async (e) => {
    e.preventDefault();
    try {
      if (editingWorker) {
        await updateWorker({ id: editingWorker.id, ...wForm }).unwrap();
        dispatch(
          showToast({
            message:
              wForm.status === 'INACTIVE' && editingWorker.status === 'ACTIVE'
                ? `${wForm.name} marked Inactive. Future payroll stopped; all records preserved.`
                : 'Worker profile updated successfully.',
          })
        );
      } else {
        await createWorker(wForm).unwrap();
        dispatch(showToast({ message: 'Worker added successfully.' }));
      }
      setOpenWorker(false);
      setEditingWorker(null);
      setWForm(EMPTY_WORKER);
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleConfirmStatusToggle = async () => {
    if (!statusToggleTarget) return;
    const nextStatus = statusToggleTarget.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await updateWorker({ id: statusToggleTarget.id, status: nextStatus }).unwrap();
      dispatch(
        showToast({
          message:
            nextStatus === 'INACTIVE'
              ? `${statusToggleTarget.name} marked as Inactive. Payroll & attendance stopped; historical records preserved.`
              : `${statusToggleTarget.name} reactivated.`,
        })
      );
      setStatusToggleTarget(null);
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleGiveAdvance = async (e) => {
    e.preventDefault();
    try {
      await createAdvance(advForm).unwrap();
      dispatch(showToast({ message: 'Worker advance recorded.' }));
      setOpenAdvance(false);
      setAdvForm({ worker: '', advance_date: todayISO(), amount: '', installment_amount: '0', account: '', notes: '' });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleMarkAtt = async (workerId, statusVal) => {
    try {
      await markAttendance({ worker: workerId, attendance_date: attDate, status: statusVal }).unwrap();
      dispatch(showToast({ message: `Marked ${statusVal.replace('_', ' ')} for ${attDate}.` }));
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleGeneratePayroll = async () => {
    try {
      const res = await generateSalaries({ month: period.month, year: period.year }).unwrap();
      dispatch(showToast({ message: `Generated ${res.length} salary sheet(s) for active workers (${period.month}/${period.year}).` }));
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handlePaySheet = async (e) => {
    e.preventDefault();
    try {
      await paySalary({ id: paySheet.id, account: payAccount, paid_date: todayISO() }).unwrap();
      dispatch(showToast({ message: 'Salary paid! Expense & account updated.' }));
      setPaySheet(null);
      setPayAccount('');
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handlePayslipPDF = (sheet) => {
    const grossSalary = Number(sheet.gross_salary ?? Number(sheet.earned_salary || 0) + Number(sheet.overtime_amount || 0) + Number(sheet.bonus || 0));
    const totalAdvance = Number(sheet.total_advance ?? 0);
    const advanceDeduction = Number(sheet.advance_recovery ?? 0);
    const remainingAdvance = Number(sheet.remaining_advance ?? Math.max(0, totalAdvance - advanceDeduction));
    const workingDays = sheet.total_working_days || dayjs(`${sheet.year}-${String(sheet.month).padStart(2, '0')}-01`).daysInMonth();
    const leaveDays = sheet.leave_days ?? 0;

    generateBusinessDocumentPDF({
      docTitle: 'Worker Payslip',
      docNumber: `SAL-${sheet.year}${String(sheet.month).padStart(2, '0')}-${sheet.worker}`,
      docDate: sheet.paid_date || todayISO(),
      company,
      party: { name: sheet.worker_name, company_name: sheet.worker_role },
      metaLines: [
        `Period: ${String(sheet.month).padStart(2, '0')}/${sheet.year} | Status: ${sheet.status}`,
        `Working Days: ${workingDays} | Present: ${sheet.present_days} | Absent: ${sheet.absent_days} | Leave: ${leaveDays}`,
        `Overtime: ${sheet.overtime_hours} hrs`,
      ],
      columns: [
        { header: 'Component', accessor: 'label' },
        { header: 'Calculation / Details', accessor: 'detail' },
        { header: 'Amount (PKR)', accessor: 'amount' },
      ],
      items: [
        { label: 'Basic Salary Rate', detail: `${sheet.worker_salary_type || 'Monthly'} rate`, amount: formatPKR(sheet.basic_salary) },
        { label: 'Absent Deduction', detail: `${sheet.absent_days} absent day(s)`, amount: `- ${formatPKR(sheet.absent_deduction)}` },
        { label: 'Earned Salary', detail: `Present: ${sheet.present_days}d | Leave: ${leaveDays}d`, amount: formatPKR(sheet.earned_salary) },
        { label: 'Overtime Pay', detail: `${sheet.overtime_hours} overtime hrs`, amount: formatPKR(sheet.overtime_amount) },
        { label: 'Bonus', detail: 'Additional allowance/bonus', amount: formatPKR(sheet.bonus) },
        { label: 'Gross Salary', detail: 'Earned + Overtime + Bonus', amount: formatPKR(grossSalary) },
        { label: 'Other Deductions', detail: 'Penalties / misc deductions', amount: `- ${formatPKR(sheet.other_deduction)}` },
        { label: 'Total Advance (Before Deduction)', detail: 'Outstanding employee advance', amount: formatPKR(totalAdvance) },
        { label: 'Advance Deduction', detail: 'Auto-deducted from salary', amount: `- ${formatPKR(advanceDeduction)}` },
        { label: 'Remaining Advance Balance', detail: 'Carried forward after this payslip', amount: formatPKR(remainingAdvance) },
      ],
      totals: [
        { label: 'Gross Salary:', value: formatPKR(grossSalary) },
        { label: 'Total Advance:', value: formatPKR(totalAdvance) },
        { label: 'Advance Deduction:', value: `- ${formatPKR(advanceDeduction)}` },
        { label: 'Remaining Payable:', value: formatPKR(sheet.net_payable), bold: true },
      ],
      grandTotal: sheet.net_payable,
      showSignatures: true,
      filename: `Payslip-${sheet.worker_name}-${sheet.month}-${sheet.year}.pdf`,
    });
  };

  const renderWorkerNameCell = (r) => (
    <Stack direction="row" spacing={1} alignItems="center">
      <Typography fontWeight={600}>{r.worker_name}</Typography>
      {r.worker_status === 'INACTIVE' && <StatusBadge status="INACTIVE" label="Inactive" />}
    </Stack>
  );

  return (
    <Box>
      <PageHeader
        title="Workers, Attendance & Payroll"
        subtitle="Manage workshop fabricators, fitters, daily attendance, advances, and monthly salary sheets."
        breadcrumbs={[{ label: 'HR & Payroll' }, { label: 'Workers' }]}
        action={{ label: 'Add Worker', icon: <Plus size={16} />, onClick: openAddWorker }}
        secondaryActions={
          <Button variant="outlined" startIcon={<Wallet size={15} />} onClick={() => setOpenAdvance(true)}>
            Give Advance / Loan
          </Button>
        }
      />

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5, borderBottom: '1px solid #E4EAF0' }}>
        <Tab label={`Workers Directory (${allWorkers.length})`} />
        <Tab label="Attendance (Monthly & Daily)" />
        <Tab label="Advances & Loans" />
        <Tab label="Salary Sheets & Payslips" />
      </Tabs>

      {tab === 0 && (
        <Box>
          <Card sx={{ mb: 2.5 }}>
            <CardContent sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
              <TextField
                placeholder="Search worker name, phone, or CNIC..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ minWidth: 260, flex: 1 }}
              />
              <TextField
                select
                label="Employee Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                sx={{ minWidth: 190 }}
              >
                <MenuItem value="">All Workers ({allWorkers.length})</MenuItem>
                <MenuItem value="ACTIVE">Active ({activeWorkers.length})</MenuItem>
                <MenuItem value="INACTIVE">Inactive / Former ({inactiveCount})</MenuItem>
              </TextField>
            </CardContent>
          </Card>

          <DataTable
            loading={isLoading}
            rows={filteredWorkers}
            emptyTitle="No workers found"
            emptySubtitle="Try changing the search or status filter."
            columns={[
              {
                id: 'name',
                label: 'Worker Name',
                render: (r) => (
                  <Box>
                    <Typography fontWeight={600}>{r.name}</Typography>
                    {r.cnic && <Typography variant="caption" color="text.secondary">{r.cnic}</Typography>}
                  </Box>
                ),
              },
              { id: 'role_display', label: 'Role' },
              { id: 'phone', label: 'Phone' },
              { id: 'salary_type_display', label: 'Salary Type' },
              { id: 'salary_rate', label: 'Rate', align: 'right', render: (r) => formatPKR(r.salary_rate) },
              {
                id: 'outstanding_advance',
                label: 'Outstanding Advance',
                align: 'right',
                render: (r) => (
                  <Typography color={Number(r.outstanding_advance) > 0 ? '#B45309' : 'text.secondary'} fontWeight={600}>
                    {formatPKR(r.outstanding_advance)}
                  </Typography>
                ),
              },
              { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              {
                id: 'actions',
                label: 'Actions',
                align: 'right',
                render: (r) => (
                  <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Eye size={13} />}
                      onClick={() => {
                        setRecordsWorkerId(r.id);
                        setRecordsTab(0);
                      }}
                    >
                      Records
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Edit2 size={13} />}
                      onClick={() => openEditWorker(r)}
                    >
                      Edit
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color={r.status === 'ACTIVE' ? 'error' : 'success'}
                      startIcon={r.status === 'ACTIVE' ? <UserX size={13} /> : <UserCheck size={13} />}
                      onClick={() => setStatusToggleTarget(r)}
                    >
                      {r.status === 'ACTIVE' ? 'Mark Inactive' : 'Reactivate'}
                    </Button>
                  </Stack>
                ),
              },
            ]}
          />
        </Box>
      )}

      {tab === 1 && (
        <Box>
          <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
            <Button
              size="small"
              variant={attendanceView === 'monthly' ? 'contained' : 'outlined'}
              onClick={() => setAttendanceView('monthly')}
            >
              Monthly Attendance Sheet
            </Button>
            <Button
              size="small"
              variant={attendanceView === 'daily' ? 'contained' : 'outlined'}
              onClick={() => setAttendanceView('daily')}
            >
              Daily Quick Mark
            </Button>
          </Stack>

          {attendanceView === 'monthly' ? (
            <MonthlyAttendanceSheet allWorkers={allWorkers} period={period} setPeriod={setPeriod} />
          ) : (
            <Box>
              <Card sx={{ mb: 2.5 }}>
                <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                  <TextField label="Attendance Date" type="date" InputLabelProps={{ shrink: true }} value={attDate} onChange={(e) => setAttDate(e.target.value)} />
                  <Typography variant="body2">
                    Click a status button to record or update attendance for {formatDate(attDate)}.
                  </Typography>
                </CardContent>
              </Card>
              {inactiveCount > 0 && (
                <Alert severity="info" sx={{ mb: 2 }}>
                  {inactiveCount} inactive worker(s) are automatically excluded from daily attendance and payroll generation. Their past records remain preserved in the Workers Directory under &ldquo;Records&rdquo;.
                </Alert>
              )}
              <DataTable
                rows={activeWorkers}
                emptyTitle="No active workers"
                emptySubtitle="Active workers will appear here for daily attendance marking."
                columns={[
                  { id: 'name', label: 'Worker', render: (r) => <Typography fontWeight={600}>{r.name}</Typography> },
                  { id: 'role_display', label: 'Role' },
                  {
                    id: 'today_status',
                    label: `Status (${attDate})`,
                    render: (r) => {
                      const rec = (attData?.results || []).find((a) => a.worker === r.id && a.attendance_date === attDate);
                      return rec ? <StatusBadge status={rec.status} /> : <Typography variant="caption" color="text.secondary">Not marked</Typography>;
                    },
                  },
                  {
                    id: 'mark',
                    label: 'Quick Mark',
                    align: 'right',
                    render: (r) => (
                      <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                        <Button size="small" color="success" variant="outlined" onClick={() => handleMarkAtt(r.id, 'PRESENT')}>Present</Button>
                        <Button size="small" color="warning" variant="outlined" onClick={() => handleMarkAtt(r.id, 'HALF_DAY')}>Half Day</Button>
                        <Button size="small" color="error" variant="outlined" onClick={() => handleMarkAtt(r.id, 'ABSENT')}>Absent</Button>
                        <Button size="small" variant="outlined" onClick={() => handleMarkAtt(r.id, 'LEAVE')}>Leave</Button>
                      </Stack>
                    ),
                  },
                ]}
              />
            </Box>
          )}
        </Box>
      )}

      {tab === 2 && (
        <DataTable
          loading={loadingAdv}
          rows={advData?.results || []}
          columns={[
            { id: 'advance_date', label: 'Date', render: (r) => formatDate(r.advance_date) },
            { id: 'worker_name', label: 'Worker', render: renderWorkerNameCell },
            { id: 'account_name', label: 'Paid From' },
            { id: 'amount', label: 'Advance Amount', align: 'right', render: (r) => formatPKR(r.amount) },
            { id: 'recovered_amount', label: 'Recovered', align: 'right', render: (r) => formatPKR(r.recovered_amount) },
            { id: 'outstanding_amount', label: 'Outstanding', align: 'right', render: (r) => <Typography fontWeight={700} color="#B45309">{formatPKR(r.outstanding_amount)}</Typography> },
            { id: 'notes', label: 'Notes' },
          ]}
        />
      )}

      {tab === 3 && (
        <Box>
          <Card sx={{ mb: 2.5 }}>
            <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                <TextField label="Month" type="number" inputProps={{ min: 1, max: 12 }} sx={{ width: 100 }} value={period.month} onChange={(e) => setPeriod({ ...period, month: Number(e.target.value) })} />
                <TextField label="Year" type="number" sx={{ width: 110 }} value={period.year} onChange={(e) => setPeriod({ ...period, year: Number(e.target.value) })} />
                <Typography variant="body2" color="text.secondary">
                  Only active workers are included when generating new salary sheets.
                </Typography>
              </Stack>
              <Button variant="contained" startIcon={<CalendarCheck size={16} />} onClick={handleGeneratePayroll} disabled={generating}>
                {generating ? 'Generating...' : `Generate ${period.month}/${period.year} Salaries`}
              </Button>
            </CardContent>
          </Card>

          <DataTable
            loading={loadingSal}
            rows={salData?.results || []}
            columns={[
              { id: 'worker_name', label: 'Worker', render: renderWorkerNameCell },
              { id: 'worker_role', label: 'Role' },
              {
                id: 'attendance',
                label: 'Attendance (W/P/A/L)',
                render: (r) => `${r.total_working_days || 30} / ${r.present_days} / ${r.absent_days} / ${r.leave_days ?? 0}`,
              },
              {
                id: 'gross_salary',
                label: 'Gross Salary',
                align: 'right',
                render: (r) => formatPKR(r.gross_salary ?? Number(r.earned_salary || 0) + Number(r.overtime_amount || 0) + Number(r.bonus || 0)),
              },
              {
                id: 'total_advance',
                label: 'Total Advance',
                align: 'right',
                render: (r) => formatPKR(r.total_advance ?? 0),
              },
              {
                id: 'advance_recovery',
                label: 'Adv. Deduction',
                align: 'right',
                render: (r) => (
                  <Typography color={Number(r.advance_recovery) > 0 ? '#B45309' : 'text.secondary'} fontWeight={600}>
                    - {formatPKR(r.advance_recovery)}
                  </Typography>
                ),
              },
              {
                id: 'net_payable',
                label: 'Remaining Payable',
                align: 'right',
                render: (r) => <Typography fontWeight={700} color="#134074">{formatPKR(r.net_payable)}</Typography>,
              },
              { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              {
                id: 'actions',
                label: 'Actions',
                align: 'right',
                render: (r) => (
                  <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                    <Button size="small" variant="outlined" startIcon={<Eye size={13} />} onClick={() => setPreviewSheet(r)}>Payslip</Button>
                    {r.status === 'DRAFT' && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<RefreshCw size={13} />}
                        onClick={async () => {
                          try {
                            await recalculateSalary(r.id).unwrap();
                            dispatch(showToast({ message: `Recalculated ${r.worker_name}'s salary sheet.` }));
                          } catch (err) {
                            dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
                          }
                        }}
                      >
                        Recalc
                      </Button>
                    )}
                    {r.status === 'DRAFT' && (
                      <Button size="small" variant="outlined" startIcon={<CheckCircle size={13} />} onClick={() => approveSalary(r.id)}>Approve</Button>
                    )}
                    {r.status !== 'PAID' && (
                      <Button size="small" variant="contained" onClick={() => setPaySheet(r)}>Pay</Button>
                    )}
                  </Stack>
                ),
              },
            ]}
          />
        </Box>
      )}

      {/* Add / Edit Worker Dialog */}
      <Dialog open={openWorker} onClose={() => { setOpenWorker(false); setEditingWorker(null); }} maxWidth="sm" fullWidth>
        <form onSubmit={handleSaveWorker}>
          <DialogTitle>{editingWorker ? `Edit Worker Profile — ${editingWorker.name}` : 'Add Worker Profile'}</DialogTitle>
          <DialogContent>
            {editingWorker && wForm.status === 'INACTIVE' && (
              <Alert severity="warning" sx={{ mt: 1, mb: 1 }}>
                Marking this worker as <strong>Inactive</strong> stops daily attendance, new advances, and future salary generation. All historical salary, advance, attendance, and ledger records remain preserved.
              </Alert>
            )}
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="Full Name" required fullWidth value={wForm.name} onChange={(e) => setWForm({ ...wForm, name: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="Phone" required fullWidth value={wForm.phone} onChange={(e) => setWForm({ ...wForm, phone: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="CNIC" fullWidth value={wForm.cnic} onChange={(e) => setWForm({ ...wForm, cnic: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField select fullWidth label="Role" value={wForm.role} onChange={(e) => setWForm({ ...wForm, role: e.target.value })}>
                  {['FABRICATOR', 'FITTER', 'GLASS_WORKER', 'HELPER', 'DRIVER', 'DESIGNER', 'OFFICE_STAFF'].map((r) => (
                    <MenuItem key={r} value={r}>{r.replace(/_/g, ' ')}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField select fullWidth label="Salary Type" value={wForm.salary_type} onChange={(e) => setWForm({ ...wForm, salary_type: e.target.value })}>
                  <MenuItem value="MONTHLY">Monthly</MenuItem>
                  <MenuItem value="DAILY">Daily Wage</MenuItem>
                  <MenuItem value="PER_PIECE">Per Piece</MenuItem>
                  <MenuItem value="PER_PROJECT">Per Project</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="Salary Rate (PKR)" type="number" required fullWidth value={wForm.salary_rate} onChange={(e) => setWForm({ ...wForm, salary_rate: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="Joining Date" type="date" InputLabelProps={{ shrink: true }} required fullWidth value={wForm.joining_date} onChange={(e) => setWForm({ ...wForm, joining_date: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="Overtime Rate / Hr" type="number" fullWidth value={wForm.overtime_hourly_rate} onChange={(e) => setWForm({ ...wForm, overtime_hourly_rate: e.target.value })} /></Grid>
              {editingWorker && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField select fullWidth label="Employment Status" value={wForm.status} onChange={(e) => setWForm({ ...wForm, status: e.target.value })}>
                    <MenuItem value="ACTIVE">Active</MenuItem>
                    <MenuItem value="INACTIVE">Inactive (Left / Former Employee)</MenuItem>
                  </TextField>
                </Grid>
              )}
              <Grid size={{ xs: 12 }}>
                <TextField label="Notes (e.g. exit reason, handover notes)" fullWidth multiline rows={2} value={wForm.notes} onChange={(e) => setWForm({ ...wForm, notes: e.target.value })} />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => { setOpenWorker(false); setEditingWorker(null); }}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={savingW || updatingW}>
              {editingWorker ? 'Save Changes' : 'Save Worker'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Confirm Status Toggle Dialog */}
      <ConfirmDialog
        open={Boolean(statusToggleTarget)}
        title={
          statusToggleTarget?.status === 'ACTIVE'
            ? `Mark ${statusToggleTarget?.name} as Inactive?`
            : `Reactivate ${statusToggleTarget?.name}?`
        }
        message={
          statusToggleTarget?.status === 'ACTIVE'
            ? 'This will immediately stop daily attendance, new advances, and future payroll generation for this employee. All historical salary sheets, advances, attendance, and ledger records will remain permanently preserved and accessible.'
            : 'This will set the employee back to Active so they appear in daily attendance and future payroll calculations again.'
        }
        confirmText={statusToggleTarget?.status === 'ACTIVE' ? 'Mark Inactive' : 'Reactivate'}
        confirmColor={statusToggleTarget?.status === 'ACTIVE' ? 'error' : 'success'}
        loading={updatingW}
        onClose={() => setStatusToggleTarget(null)}
        onConfirm={handleConfirmStatusToggle}
      />

      {/* Complete Worker Records Dialog */}
      <Dialog open={Boolean(recordsWorkerId)} onClose={() => setRecordsWorkerId(null)} maxWidth="lg" fullWidth>
        <DialogTitle>
          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
            <Box>
              <Typography variant="h6" fontWeight={700}>
                {recordsData?.worker?.name || 'Worker Records'}
              </Typography>
              {recordsData?.worker && (
                <Typography variant="body2" color="text.secondary">
                  {recordsData.worker.role_display} • {recordsData.worker.phone} • Joined {formatDate(recordsData.worker.joining_date)}
                </Typography>
              )}
            </Box>
            {recordsData?.worker && <StatusBadge status={recordsData.worker.status} />}
          </Stack>
        </DialogTitle>
        <DialogContent>
          {recordsData?.worker?.status === 'INACTIVE' && (
            <Alert severity="info" sx={{ mb: 2 }}>
              This employee is marked <strong>Inactive</strong>. All historical financial and attendance records below are preserved in read-only history.
              {recordsData.worker.notes ? ` Notes: ${recordsData.worker.notes}` : ''}
            </Alert>
          )}
          <Grid container spacing={2} sx={{ mb: 2.5 }}>
            <Grid size={{ xs: 6, sm: 3 }}>
              <KpiCard title="Salaries Paid" value={formatPKR(recordsData?.summary?.total_salaries_paid)} loading={loadingRecords} />
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <KpiCard title="Total Advances" value={formatPKR(recordsData?.summary?.total_advances_given)} loading={loadingRecords} />
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <KpiCard title="Outstanding Advance" value={formatPKR(recordsData?.summary?.outstanding_advance)} loading={loadingRecords} accentColor="#B45309" />
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <KpiCard
                title="Attendance Summary"
                value={`${recordsData?.summary?.present_days ?? 0}P / ${recordsData?.summary?.absent_days ?? 0}A`}
                subtitle={`OT: ${recordsData?.summary?.total_overtime_hours ?? 0} hrs`}
                loading={loadingRecords}
              />
            </Grid>
          </Grid>

          <Tabs value={recordsTab} onChange={(_, v) => setRecordsTab(v)} sx={{ mb: 2, borderBottom: '1px solid #E4EAF0' }}>
            <Tab label={`Salary History (${recordsData?.salary_sheets?.length || 0})`} />
            <Tab label={`Advances & Loans (${recordsData?.advances?.length || 0})`} />
            <Tab label={`Attendance (${recordsData?.attendance?.length || 0})`} />
            <Tab label={`Financial Ledger (${recordsData?.ledger?.length || 0})`} />
          </Tabs>

          {recordsTab === 0 && (
            <DataTable
              loading={loadingRecords}
              rows={recordsData?.salary_sheets || []}
              emptyTitle="No salary sheets recorded"
              columns={[
                { id: 'period', label: 'Period', render: (r) => `${String(r.month).padStart(2, '0')}/${r.year}` },
                { id: 'earned_salary', label: 'Earned', align: 'right', render: (r) => formatPKR(r.earned_salary) },
                { id: 'overtime_amount', label: 'Overtime', align: 'right', render: (r) => formatPKR(r.overtime_amount) },
                { id: 'advance_recovery', label: 'Adv. Recovery', align: 'right', render: (r) => formatPKR(r.advance_recovery) },
                { id: 'net_payable', label: 'Net Payable', align: 'right', render: (r) => <Typography fontWeight={700}>{formatPKR(r.net_payable)}</Typography> },
                { id: 'paid_date', label: 'Paid Date', render: (r) => formatDate(r.paid_date) },
                { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
                {
                  id: 'payslip',
                  label: 'Payslip',
                  align: 'right',
                  render: (r) => (
                    <Button size="small" variant="outlined" startIcon={<FileDown size={13} />} onClick={() => handlePayslipPDF(r)}>
                      PDF
                    </Button>
                  ),
                },
              ]}
            />
          )}

          {recordsTab === 1 && (
            <DataTable
              loading={loadingRecords}
              rows={recordsData?.advances || []}
              emptyTitle="No advances recorded"
              columns={[
                { id: 'advance_date', label: 'Date', render: (r) => formatDate(r.advance_date) },
                { id: 'account_name', label: 'Paid From' },
                { id: 'amount', label: 'Advance', align: 'right', render: (r) => formatPKR(r.amount) },
                { id: 'recovered_amount', label: 'Recovered', align: 'right', render: (r) => formatPKR(r.recovered_amount) },
                { id: 'outstanding_amount', label: 'Outstanding', align: 'right', render: (r) => <Typography fontWeight={700} color="#B45309">{formatPKR(r.outstanding_amount)}</Typography> },
                { id: 'notes', label: 'Notes' },
              ]}
            />
          )}

          {recordsTab === 2 && (
            <DataTable
              loading={loadingRecords}
              rows={recordsData?.attendance || []}
              emptyTitle="No attendance records"
              columns={[
                { id: 'attendance_date', label: 'Date', render: (r) => formatDate(r.attendance_date) },
                { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
                { id: 'overtime_hours', label: 'Overtime (Hrs)', align: 'right' },
                { id: 'project_job', label: 'Project', render: (r) => r.project_job || '—' },
                { id: 'notes', label: 'Notes', render: (r) => r.notes || '—' },
              ]}
            />
          )}

          {recordsTab === 3 && (
            <DataTable
              loading={loadingRecords}
              rows={recordsData?.ledger || []}
              emptyTitle="No ledger entries"
              columns={[
                { id: 'entry_date', label: 'Date', render: (r) => formatDate(r.entry_date) },
                { id: 'reference_number', label: 'Reference' },
                { id: 'description', label: 'Description' },
                { id: 'debit', label: 'Debit', align: 'right', render: (r) => (Number(r.debit) > 0 ? formatPKR(r.debit) : '—') },
                { id: 'credit', label: 'Credit', align: 'right', render: (r) => (Number(r.credit) > 0 ? formatPKR(r.credit) : '—') },
                { id: 'running_balance', label: 'Balance', align: 'right', render: (r) => <Typography fontWeight={700}>{formatPKR(r.running_balance)}</Typography> },
              ]}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setRecordsWorkerId(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Give Advance Dialog */}
      <Dialog open={openAdvance} onClose={() => setOpenAdvance(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleGiveAdvance}>
          <DialogTitle>Give Worker Advance / Loan</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField select required label="Active Worker" value={advForm.worker} onChange={(e) => setAdvForm({ ...advForm, worker: e.target.value })}>
                {activeWorkers.map((w) => (
                  <MenuItem key={w.id} value={w.id}>
                    {w.name} (Outstanding: {formatPKR(w.outstanding_advance)})
                  </MenuItem>
                ))}
              </TextField>
              <TextField label="Date" type="date" InputLabelProps={{ shrink: true }} required value={advForm.advance_date} onChange={(e) => setAdvForm({ ...advForm, advance_date: e.target.value })} />
              <TextField label="Advance Amount (PKR)" type="number" required value={advForm.amount} onChange={(e) => setAdvForm({ ...advForm, amount: e.target.value })} />
              <TextField label="Monthly Recovery Installment (0 = full)" type="number" value={advForm.installment_amount} onChange={(e) => setAdvForm({ ...advForm, installment_amount: e.target.value })} />
              <TextField select required label="Paid From Account" value={advForm.account} onChange={(e) => setAdvForm({ ...advForm, account: e.target.value })}>
                {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name} ({formatPKR(a.current_balance)})</MenuItem>)}
              </TextField>
              <TextField label="Notes" multiline rows={2} value={advForm.notes} onChange={(e) => setAdvForm({ ...advForm, notes: e.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenAdvance(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={savingAdv}>Issue Advance</Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Pay Salary Dialog */}
      <Dialog open={Boolean(paySheet)} onClose={() => setPaySheet(null)} maxWidth="xs" fullWidth>
        <form onSubmit={handlePaySheet}>
          <DialogTitle>Pay Salary — {paySheet?.worker_name}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <Typography variant="body2">
                Gross Salary: <strong>{formatPKR(paySheet?.gross_salary ?? Number(paySheet?.earned_salary || 0) + Number(paySheet?.overtime_amount || 0) + Number(paySheet?.bonus || 0))}</strong>
                <br />
                Advance Deduction: <strong>- {formatPKR(paySheet?.advance_recovery)}</strong>
                <br />
                Remaining Payable: <strong>{formatPKR(paySheet?.net_payable)}</strong>
              </Typography>
              <TextField select required label="Pay From Account" value={payAccount} onChange={(e) => setPayAccount(e.target.value)}>
                {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name} ({formatPKR(a.current_balance)})</MenuItem>)}
              </TextField>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setPaySheet(null)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={paying}>Confirm Payment</Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Payslip Preview Modal */}
      <Dialog open={Boolean(previewSheet)} onClose={() => setPreviewSheet(null)} maxWidth="md" fullWidth>
        {previewSheet && (() => {
          const gross = Number(previewSheet.gross_salary ?? Number(previewSheet.earned_salary || 0) + Number(previewSheet.overtime_amount || 0) + Number(previewSheet.bonus || 0));
          const totAdv = Number(previewSheet.total_advance ?? 0);
          const advDed = Number(previewSheet.advance_recovery ?? 0);
          const remAdv = Number(previewSheet.remaining_advance ?? Math.max(0, totAdv - advDed));
          const workDays = previewSheet.total_working_days || dayjs(`${previewSheet.year}-${String(previewSheet.month).padStart(2, '0')}-01`).daysInMonth();
          const leaveDays = previewSheet.leave_days ?? 0;

          return (
            <>
              <DialogTitle>
                <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                  <Box>
                    <Typography variant="h6" fontWeight={700}>
                      Payslip — {previewSheet.worker_name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {previewSheet.worker_role} • Period: {String(previewSheet.month).padStart(2, '0')}/{previewSheet.year}
                    </Typography>
                  </Box>
                  <StatusBadge status={previewSheet.status} />
                </Stack>
              </DialogTitle>
              <DialogContent>
                <Grid container spacing={2} sx={{ mb: 2.5, mt: 0.25 }}>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <KpiCard title="Gross Salary" value={formatPKR(gross)} />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <KpiCard title="Total Advance" value={formatPKR(totAdv)} accentColor="#B45309" />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <KpiCard title="Advance Deduction" value={formatPKR(advDed)} accentColor="#C81E1E" />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <KpiCard title="Remaining Payable" value={formatPKR(previewSheet.net_payable)} accentColor="#16794F" />
                  </Grid>
                </Grid>

                <Card variant="outlined" sx={{ mb: 2.5, bgcolor: '#F8FAFC' }}>
                  <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                    <Typography variant="subtitle2" sx={{ mb: 1 }}>Monthly Attendance Summary</Typography>
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 6, sm: 2.4 }}>
                        <Typography variant="caption" color="text.secondary">Total Working Days</Typography>
                        <Typography fontWeight={700}>{workDays}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 2.4 }}>
                        <Typography variant="caption" color="text.secondary">Days Present</Typography>
                        <Typography fontWeight={700} color="#16794F">{previewSheet.present_days}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 2.4 }}>
                        <Typography variant="caption" color="text.secondary">Days Absent</Typography>
                        <Typography fontWeight={700} color="#C81E1E">{previewSheet.absent_days}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 2.4 }}>
                        <Typography variant="caption" color="text.secondary">Days on Leave</Typography>
                        <Typography fontWeight={700} color="#6D28D9">{leaveDays}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 2.4 }}>
                        <Typography variant="caption" color="text.secondary">Overtime Hours</Typography>
                        <Typography fontWeight={700}>{previewSheet.overtime_hours} hrs</Typography>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>

                <DataTable
                  rows={[
                    { id: 1, component: 'Basic Salary Rate', details: `${previewSheet.worker_salary_type || 'Monthly'} rate`, amount: formatPKR(previewSheet.basic_salary) },
                    { id: 2, component: 'Absent Deduction', details: `${previewSheet.absent_days} absent day(s)`, amount: `- ${formatPKR(previewSheet.absent_deduction)}` },
                    { id: 3, component: 'Earned Salary', details: 'After absent deduction', amount: formatPKR(previewSheet.earned_salary) },
                    { id: 4, component: 'Overtime Pay', details: `${previewSheet.overtime_hours} hrs`, amount: formatPKR(previewSheet.overtime_amount) },
                    { id: 5, component: 'Bonus', details: 'Additional allowance / bonus', amount: formatPKR(previewSheet.bonus) },
                    { id: 6, component: 'Gross Salary', details: 'Earned + Overtime + Bonus', amount: formatPKR(gross), bold: true },
                    { id: 7, component: 'Other Deductions', details: 'Miscellaneous deductions', amount: `- ${formatPKR(previewSheet.other_deduction)}` },
                    { id: 8, component: 'Total Advance', details: 'Outstanding advance before deduction', amount: formatPKR(totAdv) },
                    { id: 9, component: 'Advance Deduction', details: 'Auto-deducted from salary', amount: `- ${formatPKR(advDed)}` },
                    { id: 10, component: 'Remaining Advance Balance', details: 'Carried forward after this payslip', amount: formatPKR(remAdv) },
                    { id: 11, component: 'Remaining Payable (Net Salary)', details: 'Final amount payable to worker', amount: formatPKR(previewSheet.net_payable), bold: true },
                  ]}
                  columns={[
                    { id: 'component', label: 'Salary Component', render: (r) => <Typography fontWeight={r.bold ? 700 : 500}>{r.component}</Typography> },
                    { id: 'details', label: 'Calculation / Details' },
                    { id: 'amount', label: 'Amount', align: 'right', render: (r) => <Typography fontWeight={r.bold ? 700 : 500}>{r.amount}</Typography> },
                  ]}
                />
              </DialogContent>
              <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={() => setPreviewSheet(null)}>Close</Button>
                <Button variant="contained" startIcon={<FileDown size={15} />} onClick={() => handlePayslipPDF(previewSheet)}>
                  Download A4 PDF
                </Button>
              </DialogActions>
            </>
          );
        })()}
      </Dialog>
    </Box>
  );
}
