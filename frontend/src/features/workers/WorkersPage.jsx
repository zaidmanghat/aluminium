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
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { Plus, FileDown, CheckCircle, Wallet, CalendarCheck } from 'lucide-react';
import dayjs from 'dayjs';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import {
  useGetWorkersQuery,
  useCreateWorkerMutation,
  useGetAttendanceQuery,
  useMarkAttendanceMutation,
  useGetWorkerAdvancesQuery,
  useCreateWorkerAdvanceMutation,
  useGetSalarySheetsQuery,
  useGenerateSalarySheetsMutation,
  useApproveSalarySheetMutation,
  usePaySalarySheetMutation,
} from './workersApi';
import { useGetAccountsQuery } from '../finance/accountsApi';
import { useGetCompanySettingsQuery } from '../settings/settingsApi';
import { formatDate, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { generateBusinessDocumentPDF } from '../../utils/exportUtils';
import { showToast } from '../ui/uiSlice';

export default function WorkersPage() {
  const dispatch = useDispatch();
  const [tab, setTab] = useState(0);
  const [period, setPeriod] = useState({ month: dayjs().month() + 1, year: dayjs().year() });
  const [attDate, setAttDate] = useState(todayISO());

  const [openWorker, setOpenWorker] = useState(false);
  const [openAdvance, setOpenAdvance] = useState(false);
  const [paySheet, setPaySheet] = useState(null);
  const [payAccount, setPayAccount] = useState('');

  const [wForm, setWForm] = useState({
    name: '', phone: '', cnic: '', role: 'FABRICATOR', joining_date: todayISO(),
    salary_type: 'MONTHLY', salary_rate: '', overtime_hourly_rate: '0', notes: '',
  });
  const [advForm, setAdvForm] = useState({
    worker: '', advance_date: todayISO(), amount: '', installment_amount: '0', account: '', notes: '',
  });

  const { data: workersData, isLoading } = useGetWorkersQuery({ page_size: 100 });
  const { data: attData } = useGetAttendanceQuery({ month: period.month, year: period.year, page_size: 200 });
  const { data: advData, isLoading: loadingAdv } = useGetWorkerAdvancesQuery({ page_size: 100 });
  const { data: salData, isLoading: loadingSal } = useGetSalarySheetsQuery({ month: period.month, year: period.year, page_size: 100 });
  const { data: accountsData } = useGetAccountsQuery({ page_size: 50 });
  const { data: company } = useGetCompanySettingsQuery();

  const [createWorker, { isLoading: savingW }] = useCreateWorkerMutation();
  const [markAttendance] = useMarkAttendanceMutation();
  const [createAdvance, { isLoading: savingAdv }] = useCreateWorkerAdvanceMutation();
  const [generateSalaries, { isLoading: generating }] = useGenerateSalarySheetsMutation();
  const [approveSalary] = useApproveSalarySheetMutation();
  const [paySalary, { isLoading: paying }] = usePaySalarySheetMutation();

  const workers = workersData?.results || [];
  const accounts = accountsData?.results || [];

  const handleAddWorker = async (e) => {
    e.preventDefault();
    try {
      await createWorker(wForm).unwrap();
      dispatch(showToast({ message: 'Worker added successfully.' }));
      setOpenWorker(false);
      setWForm({ name: '', phone: '', cnic: '', role: 'FABRICATOR', joining_date: todayISO(), salary_type: 'MONTHLY', salary_rate: '', overtime_hourly_rate: '0', notes: '' });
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
      dispatch(showToast({ message: `Generated ${res.length} salary sheet(s) for ${period.month}/${period.year}.` }));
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
    generateBusinessDocumentPDF({
      docTitle: 'Worker Payslip',
      docNumber: `SAL-${sheet.year}${String(sheet.month).padStart(2, '0')}-${sheet.worker}`,
      docDate: sheet.paid_date || todayISO(),
      company,
      party: { name: sheet.worker_name, company_name: sheet.worker_role },
      metaLines: [`Period: ${sheet.month}/${sheet.year}`, `Status: ${sheet.status}`],
      columns: [
        { header: 'Component', accessor: 'label' },
        { header: 'Details', accessor: 'detail' },
        { header: 'Amount (PKR)', accessor: 'amount' },
      ],
      items: [
        { label: 'Basic Salary', detail: `Present: ${sheet.present_days}d | Absent: ${sheet.absent_days}d`, amount: formatPKR(sheet.basic_salary) },
        { label: 'Earned Salary', detail: 'After absent deduction', amount: formatPKR(sheet.earned_salary) },
        { label: 'Overtime Pay', detail: `${sheet.overtime_hours} hrs`, amount: formatPKR(sheet.overtime_amount) },
        { label: 'Bonus', detail: '', amount: formatPKR(sheet.bonus) },
        { label: 'Other Deductions', detail: '', amount: `- ${formatPKR(sheet.other_deduction)}` },
        { label: 'Advance Recovery', detail: 'Auto-adjusted against loans', amount: `- ${formatPKR(sheet.advance_recovery)}` },
      ],
      totals: [{ label: 'Net Payable:', value: formatPKR(sheet.net_payable), bold: true }],
      grandTotal: sheet.net_payable,
      showSignatures: true,
      filename: `Payslip-${sheet.worker_name}-${sheet.month}-${sheet.year}.pdf`,
    });
  };

  return (
    <Box>
      <PageHeader
        title="Workers, Attendance & Payroll"
        subtitle="Manage workshop fabricators, fitters, daily attendance, advances, and monthly salary sheets."
        breadcrumbs={[{ label: 'HR & Payroll' }, { label: 'Workers' }]}
        action={{ label: 'Add Worker', icon: <Plus size={16} />, onClick: () => setOpenWorker(true) }}
        secondaryActions={
          <Button variant="outlined" startIcon={<Wallet size={15} />} onClick={() => setOpenAdvance(true)}>
            Give Advance / Loan
          </Button>
        }
      />

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5, borderBottom: '1px solid #E4EAF0' }}>
        <Tab label="Workers Directory" />
        <Tab label="Daily Attendance" />
        <Tab label="Advances & Loans" />
        <Tab label="Salary Sheets & Payslips" />
      </Tabs>

      {tab === 0 && (
        <DataTable
          loading={isLoading}
          rows={workers}
          columns={[
            { id: 'name', label: 'Worker Name', render: (r) => <Typography fontWeight={600}>{r.name}</Typography> },
            { id: 'role_display', label: 'Role' },
            { id: 'phone', label: 'Phone' },
            { id: 'salary_type_display', label: 'Salary Type' },
            { id: 'salary_rate', label: 'Rate', align: 'right', render: (r) => formatPKR(r.salary_rate) },
            { id: 'outstanding_advance', label: 'Outstanding Advance', align: 'right', render: (r) => <Typography color={Number(r.outstanding_advance) > 0 ? '#B45309' : 'text.secondary'} fontWeight={600}>{formatPKR(r.outstanding_advance)}</Typography> },
            { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}

      {tab === 1 && (
        <Box>
          <Card sx={{ mb: 2.5 }}>
            <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
              <TextField label="Attendance Date" type="date" InputLabelProps={{ shrink: true }} value={attDate} onChange={(e) => setAttDate(e.target.value)} />
              <Typography variant="body2">Click a status button to record or update attendance for {formatDate(attDate)}.</Typography>
            </CardContent>
          </Card>
          <DataTable
            rows={workers}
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

      {tab === 2 && (
        <DataTable
          loading={loadingAdv}
          rows={advData?.results || []}
          columns={[
            { id: 'advance_date', label: 'Date', render: (r) => formatDate(r.advance_date) },
            { id: 'worker_name', label: 'Worker', render: (r) => <Typography fontWeight={600}>{r.worker_name}</Typography> },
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
              <Stack direction="row" spacing={2}>
                <TextField label="Month" type="number" inputProps={{ min: 1, max: 12 }} sx={{ width: 100 }} value={period.month} onChange={(e) => setPeriod({ ...period, month: Number(e.target.value) })} />
                <TextField label="Year" type="number" sx={{ width: 110 }} value={period.year} onChange={(e) => setPeriod({ ...period, year: Number(e.target.value) })} />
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
              { id: 'worker_name', label: 'Worker', render: (r) => <Typography fontWeight={600}>{r.worker_name}</Typography> },
              { id: 'worker_role', label: 'Role' },
              { id: 'earned_salary', label: 'Earned', align: 'right', render: (r) => formatPKR(r.earned_salary) },
              { id: 'overtime_amount', label: 'OT', align: 'right', render: (r) => formatPKR(r.overtime_amount) },
              { id: 'advance_recovery', label: 'Adv. Recovery', align: 'right', render: (r) => formatPKR(r.advance_recovery) },
              { id: 'net_payable', label: 'Net Payable', align: 'right', render: (r) => <Typography fontWeight={700} color="#134074">{formatPKR(r.net_payable)}</Typography> },
              { id: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              {
                id: 'actions',
                label: 'Actions',
                align: 'right',
                render: (r) => (
                  <Stack direction="row" spacing={0.75} justifyContent="flex-end">
                    <Button size="small" variant="outlined" startIcon={<FileDown size={13} />} onClick={() => handlePayslipPDF(r)}>Payslip</Button>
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

      {/* Add Worker Dialog */}
      <Dialog open={openWorker} onClose={() => setOpenWorker(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleAddWorker}>
          <DialogTitle>Add Worker Profile</DialogTitle>
          <DialogContent>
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
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenWorker(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={savingW}>Save Worker</Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Give Advance Dialog */}
      <Dialog open={openAdvance} onClose={() => setOpenAdvance(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleGiveAdvance}>
          <DialogTitle>Give Worker Advance / Loan</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField select required label="Worker" value={advForm.worker} onChange={(e) => setAdvForm({ ...advForm, worker: e.target.value })}>
                {workers.map((w) => <MenuItem key={w.id} value={w.id}>{w.name} (Outstanding: {formatPKR(w.outstanding_advance)})</MenuItem>)}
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
              <Typography variant="body2">Net Payable: <strong>{formatPKR(paySheet?.net_payable)}</strong> (Advance Recovery: {formatPKR(paySheet?.advance_recovery)})</Typography>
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
    </Box>
  );
}
