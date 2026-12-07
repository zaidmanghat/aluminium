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
import { Plus, ArrowLeftRight, Wallet, ArrowDownLeft, ArrowUpRight, Landmark } from 'lucide-react';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import KpiCard from '../../components/common/KpiCard';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import {
  useGetAccountsQuery,
  useCreateAccountMutation,
  useManualAccountEntryMutation,
  useGetAccountTransactionsQuery,
  useGetAccountTransfersQuery,
  useCreateAccountTransferMutation,
  useGetCashBookQuery,
} from './accountsApi';
import { formatDate, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { showToast } from '../ui/uiSlice';

export default function AccountsPage() {
  const dispatch = useDispatch();
  const [tab, setTab] = useState(0);
  const [openAdd, setOpenAdd] = useState(false);
  const [openTransfer, setOpenTransfer] = useState(false);
  const [manualAcct, setManualAcct] = useState(null);
  const [cashDates, setCashDates] = useState({ start_date: todayISO(), end_date: todayISO(), account: '' });

  const [acctForm, setAcctForm] = useState({
    name: '', account_type: 'CASH', bank_name: '', account_number: '', opening_balance: '0.00', notes: '',
  });
  const [trfForm, setTrfForm] = useState({
    from_account: '', to_account: '', transfer_date: todayISO(), amount: '', reference: '', notes: '',
  });
  const [manualForm, setManualForm] = useState({
    transaction_type: 'IN', amount: '', transaction_date: todayISO(), reference_number: '', description: '',
  });

  const { data: accountsData, isLoading } = useGetAccountsQuery({ page_size: 100 });
  const { data: txData, isLoading: loadingTx } = useGetAccountTransactionsQuery({ page_size: 50 });
  const { data: trfData, isLoading: loadingTrf } = useGetAccountTransfersQuery({ page_size: 50 });
  const { data: cashBook, isLoading: loadingCB } = useGetCashBookQuery(
    Object.fromEntries(Object.entries(cashDates).filter(([, v]) => v))
  );

  const [createAccount, { isLoading: creating }] = useCreateAccountMutation();
  const [createTransfer, { isLoading: transferring }] = useCreateAccountTransferMutation();
  const [manualEntry, { isLoading: savingManual }] = useManualAccountEntryMutation();

  const accounts = accountsData?.results || [];
  const totalBalance = accounts.reduce((s, a) => s + Number(a.current_balance || 0), 0);

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    try {
      await createAccount(acctForm).unwrap();
      dispatch(showToast({ message: 'Account created successfully.' }));
      setOpenAdd(false);
      setAcctForm({ name: '', account_type: 'CASH', bank_name: '', account_number: '', opening_balance: '0.00', notes: '' });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    try {
      await createTransfer(trfForm).unwrap();
      dispatch(showToast({ message: 'Funds transferred between accounts.' }));
      setOpenTransfer(false);
      setTrfForm({ from_account: '', to_account: '', transfer_date: todayISO(), amount: '', reference: '', notes: '' });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleManual = async (e) => {
    e.preventDefault();
    try {
      await manualEntry({ id: manualAcct.id, ...manualForm }).unwrap();
      dispatch(showToast({ message: 'Account transaction recorded.' }));
      setManualAcct(null);
      setManualForm({ transaction_type: 'IN', amount: '', transaction_date: todayISO(), reference_number: '', description: '' });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader
        title="Cash & Bank Accounts"
        subtitle="Manage cash registers, bank accounts, mobile wallets, transfers, and daily cash book."
        breadcrumbs={[{ label: 'Finance' }, { label: 'Cash & Bank' }]}
        action={{ label: 'Add Account', icon: <Plus size={16} />, onClick: () => setOpenAdd(true) }}
        secondaryActions={
          <Button variant="outlined" startIcon={<ArrowLeftRight size={16} />} onClick={() => setOpenTransfer(true)}>
            Transfer Funds
          </Button>
        }
      />

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <KpiCard title="Total Liquidity" value={formatPKR(totalBalance)} subtitle={`${accounts.length} active accounts`} icon={<Landmark size={20} />} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <KpiCard
            title="Cash in Hand"
            value={formatPKR(accounts.filter((a) => a.account_type === 'CASH').reduce((s, a) => s + Number(a.current_balance || 0), 0))}
            icon={<Wallet size={20} />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <KpiCard
            title="Bank Balances"
            value={formatPKR(accounts.filter((a) => a.account_type === 'BANK').reduce((s, a) => s + Number(a.current_balance || 0), 0))}
            icon={<ArrowDownLeft size={20} />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <KpiCard
            title="Digital Wallets"
            value={formatPKR(accounts.filter((a) => ['EASYPAISA', 'JAZZCASH', 'WALLET'].includes(a.account_type)).reduce((s, a) => s + Number(a.current_balance || 0), 0))}
            icon={<ArrowUpRight size={20} />}
          />
        </Grid>
      </Grid>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5, borderBottom: '1px solid #E4EAF0' }}>
        <Tab label="Accounts Overview" />
        <Tab label="Transaction History" />
        <Tab label="Account Transfers" />
        <Tab label="Daily Cash Book" />
      </Tabs>

      {tab === 0 && (
        <DataTable
          loading={isLoading}
          rows={accounts}
          columns={[
            { id: 'name', label: 'Account Name', render: (r) => <Typography fontWeight={600}>{r.name}</Typography> },
            { id: 'account_type_display', label: 'Type' },
            { id: 'bank_name', label: 'Bank / Provider', render: (r) => r.bank_name || '—' },
            { id: 'account_number', label: 'Account #', render: (r) => r.account_number || '—' },
            { id: 'opening_balance', label: 'Opening', align: 'right', render: (r) => formatPKR(r.opening_balance) },
            { id: 'current_balance', label: 'Current Balance', align: 'right', render: (r) => <Typography fontWeight={700} color="#134074">{formatPKR(r.current_balance)}</Typography> },
            { id: 'is_active', label: 'Status', render: (r) => <StatusBadge status={r.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
            {
              id: 'actions',
              label: 'Actions',
              align: 'right',
              render: (r) => (
                <Button size="small" variant="outlined" onClick={() => setManualAcct(r)}>
                  Deposit / Withdraw
                </Button>
              ),
            },
          ]}
        />
      )}

      {tab === 1 && (
        <DataTable
          loading={loadingTx}
          rows={txData?.results || []}
          columns={[
            { id: 'transaction_date', label: 'Date', render: (r) => formatDate(r.transaction_date) },
            { id: 'account_name', label: 'Account' },
            { id: 'transaction_type', label: 'Type', render: (r) => <StatusBadge status={r.transaction_type} /> },
            { id: 'reference_type', label: 'Category' },
            { id: 'reference_number', label: 'Ref #' },
            { id: 'description', label: 'Description' },
            { id: 'amount', label: 'Amount', align: 'right', render: (r) => formatPKR(r.amount) },
            { id: 'running_balance', label: 'Balance', align: 'right', render: (r) => formatPKR(r.running_balance) },
          ]}
        />
      )}

      {tab === 2 && (
        <DataTable
          loading={loadingTrf}
          rows={trfData?.results || []}
          columns={[
            { id: 'transfer_date', label: 'Date', render: (r) => formatDate(r.transfer_date) },
            { id: 'from_account_name', label: 'From Account' },
            { id: 'to_account_name', label: 'To Account' },
            { id: 'reference', label: 'Reference' },
            { id: 'notes', label: 'Notes' },
            { id: 'amount', label: 'Amount', align: 'right', render: (r) => <Typography fontWeight={700}>{formatPKR(r.amount)}</Typography> },
          ]}
        />
      )}

      {tab === 3 && (
        <Box>
          <Card sx={{ mb: 2.5 }}>
            <CardContent sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
              <TextField label="Start Date" type="date" InputLabelProps={{ shrink: true }} value={cashDates.start_date} onChange={(e) => setCashDates({ ...cashDates, start_date: e.target.value })} />
              <TextField label="End Date" type="date" InputLabelProps={{ shrink: true }} value={cashDates.end_date} onChange={(e) => setCashDates({ ...cashDates, end_date: e.target.value })} />
              <TextField select label="Account" sx={{ minWidth: 200 }} value={cashDates.account} onChange={(e) => setCashDates({ ...cashDates, account: e.target.value })}>
                <MenuItem value="">All Accounts</MenuItem>
                {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
              </TextField>
            </CardContent>
          </Card>
          <Grid container spacing={2} sx={{ mb: 2.5 }}>
            <Grid size={{ xs: 6, md: 3 }}><KpiCard title="Opening Balance" value={formatPKR(cashBook?.opening_balance)} loading={loadingCB} /></Grid>
            <Grid size={{ xs: 6, md: 3 }}><KpiCard title="Total Received" value={formatPKR(cashBook?.total_received)} loading={loadingCB} /></Grid>
            <Grid size={{ xs: 6, md: 3 }}><KpiCard title="Total Paid" value={formatPKR(cashBook?.total_paid)} loading={loadingCB} /></Grid>
            <Grid size={{ xs: 6, md: 3 }}><KpiCard title="Closing Balance" value={formatPKR(cashBook?.closing_balance)} loading={loadingCB} /></Grid>
          </Grid>
          <DataTable
            loading={loadingCB}
            rows={cashBook?.transactions || []}
            columns={[
              { id: 'transaction_date', label: 'Date', render: (r) => formatDate(r.transaction_date) },
              { id: 'account_name', label: 'Account' },
              { id: 'description', label: 'Particulars' },
              { id: 'reference_number', label: 'Ref #' },
              { id: 'in', label: 'Received', align: 'right', render: (r) => (r.transaction_type === 'IN' ? formatPKR(r.amount) : '—') },
              { id: 'out', label: 'Paid', align: 'right', render: (r) => (r.transaction_type === 'OUT' ? formatPKR(r.amount) : '—') },
              { id: 'running_balance', label: 'Balance', align: 'right', render: (r) => formatPKR(r.running_balance) },
            ]}
          />
        </Box>
      )}

      {/* Add Account Dialog */}
      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleCreateAccount}>
          <DialogTitle>Add Cash / Bank Account</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField label="Account Name" required value={acctForm.name} onChange={(e) => setAcctForm({ ...acctForm, name: e.target.value })} />
              <TextField select label="Account Type" value={acctForm.account_type} onChange={(e) => setAcctForm({ ...acctForm, account_type: e.target.value })}>
                <MenuItem value="CASH">Cash in Hand</MenuItem>
                <MenuItem value="BANK">Bank Account</MenuItem>
                <MenuItem value="EASYPAISA">Easypaisa</MenuItem>
                <MenuItem value="JAZZCASH">JazzCash</MenuItem>
                <MenuItem value="WALLET">Other Wallet</MenuItem>
              </TextField>
              <TextField label="Bank / Wallet Provider" value={acctForm.bank_name} onChange={(e) => setAcctForm({ ...acctForm, bank_name: e.target.value })} />
              <TextField label="Account Number / IBAN" value={acctForm.account_number} onChange={(e) => setAcctForm({ ...acctForm, account_number: e.target.value })} />
              <TextField label="Opening Balance (PKR)" type="number" inputProps={{ step: '0.01' }} value={acctForm.opening_balance} onChange={(e) => setAcctForm({ ...acctForm, opening_balance: e.target.value })} />
              <TextField label="Notes" multiline rows={2} value={acctForm.notes} onChange={(e) => setAcctForm({ ...acctForm, notes: e.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={creating}>{creating ? 'Saving...' : 'Create Account'}</Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Transfer Dialog */}
      <Dialog open={openTransfer} onClose={() => setOpenTransfer(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleTransfer}>
          <DialogTitle>Transfer Between Accounts</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField select required label="From Account" value={trfForm.from_account} onChange={(e) => setTrfForm({ ...trfForm, from_account: e.target.value })}>
                {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name} ({formatPKR(a.current_balance)})</MenuItem>)}
              </TextField>
              <TextField select required label="To Account" value={trfForm.to_account} onChange={(e) => setTrfForm({ ...trfForm, to_account: e.target.value })}>
                {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name} ({formatPKR(a.current_balance)})</MenuItem>)}
              </TextField>
              <TextField label="Transfer Date" type="date" InputLabelProps={{ shrink: true }} required value={trfForm.transfer_date} onChange={(e) => setTrfForm({ ...trfForm, transfer_date: e.target.value })} />
              <TextField label="Amount (PKR)" type="number" inputProps={{ step: '0.01', min: '0.01' }} required value={trfForm.amount} onChange={(e) => setTrfForm({ ...trfForm, amount: e.target.value })} />
              <TextField label="Reference" value={trfForm.reference} onChange={(e) => setTrfForm({ ...trfForm, reference: e.target.value })} />
              <TextField label="Notes" multiline rows={2} value={trfForm.notes} onChange={(e) => setTrfForm({ ...trfForm, notes: e.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenTransfer(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={transferring}>{transferring ? 'Transferring...' : 'Confirm Transfer'}</Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Manual Deposit / Withdrawal Dialog */}
      <Dialog open={Boolean(manualAcct)} onClose={() => setManualAcct(null)} maxWidth="sm" fullWidth>
        <form onSubmit={handleManual}>
          <DialogTitle>Deposit / Withdraw — {manualAcct?.name}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField select label="Transaction Type" value={manualForm.transaction_type} onChange={(e) => setManualForm({ ...manualForm, transaction_type: e.target.value })}>
                <MenuItem value="IN">Deposit (Money In)</MenuItem>
                <MenuItem value="OUT">Withdrawal (Money Out)</MenuItem>
              </TextField>
              <TextField label="Date" type="date" InputLabelProps={{ shrink: true }} required value={manualForm.transaction_date} onChange={(e) => setManualForm({ ...manualForm, transaction_date: e.target.value })} />
              <TextField label="Amount (PKR)" type="number" inputProps={{ step: '0.01', min: '0.01' }} required value={manualForm.amount} onChange={(e) => setManualForm({ ...manualForm, amount: e.target.value })} />
              <TextField label="Reference #" value={manualForm.reference_number} onChange={(e) => setManualForm({ ...manualForm, reference_number: e.target.value })} />
              <TextField label="Description" required value={manualForm.description} onChange={(e) => setManualForm({ ...manualForm, description: e.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setManualAcct(null)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={savingManual}>Record Transaction</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
