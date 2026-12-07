import React, { useState } from 'react';
import { Box, Button, Card, CardContent, Grid2 as Grid, Stack, TextField, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import { FileDown, FileSpreadsheet, MessageCircle, Printer } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import KpiCard from '../../components/common/KpiCard';
import DataTable from '../../components/common/DataTable';
import { useGetClientLedgerQuery } from './clientsApi';
import { useGetCompanySettingsQuery } from '../settings/settingsApi';
import { buildWhatsAppUrl, formatDate, formatPKR } from '../../utils/formatters';
import { exportToExcel, generateTablePDF } from '../../utils/exportUtils';

export default function ClientDetailPage() {
  const { id } = useParams();
  const [dates, setDates] = useState({ start_date: '', end_date: '' });
  const { data, isLoading } = useGetClientLedgerQuery({
    id,
    start_date: dates.start_date || undefined,
    end_date: dates.end_date || undefined,
  });
  const { data: company } = useGetCompanySettingsQuery();

  const client = data?.client;
  const summary = data?.summary;
  const entries = data?.entries || [];

  const handleExportPDF = () => {
    generateTablePDF({
      title: `Client Ledger Statement — ${client?.name || ''}`,
      subtitle: `${client?.company_name || ''} | Phone: ${client?.phone || ''}`,
      company,
      filename: `Client-Statement-${client?.name || id}.pdf`,
      columns: [
        { header: 'Date', accessor: (r) => formatDate(r.entry_date) },
        { header: 'Ref #', accessor: 'reference_number' },
        { header: 'Description', accessor: 'description' },
        { header: 'Debit', accessor: (r) => formatPKR(r.debit) },
        { header: 'Credit', accessor: (r) => formatPKR(r.credit) },
        { header: 'Balance', accessor: (r) => formatPKR(r.running_balance) },
      ],
      rows: entries,
      summaryRows: [
        { label: 'Total Billed', value: formatPKR(summary?.total_billed) },
        { label: 'Total Received', value: formatPKR(summary?.total_received) },
        { label: 'Remaining Balance', value: formatPKR(summary?.remaining_balance) },
      ],
    });
  };

  const handleExportExcel = () => {
    exportToExcel({
      filename: `Client-Statement-${client?.name || id}.xlsx`,
      sheetName: 'Client Ledger',
      columns: [
        { header: 'Date', accessor: 'entry_date' },
        { header: 'Reference', accessor: 'reference_number' },
        { header: 'Description', accessor: 'description' },
        { header: 'Debit (PKR)', accessor: 'debit' },
        { header: 'Credit (PKR)', accessor: 'credit' },
        { header: 'Running Balance (PKR)', accessor: 'running_balance' },
      ],
      rows: entries,
    });
  };

  const handleWhatsApp = () => {
    const phone = client?.whatsapp_number || client?.phone;
    const msg = `Dear ${client?.name}, your current account statement summary with ${company?.company_name || 'AluWorks'}: Total Billed ${formatPKR(summary?.total_billed)}, Received ${formatPKR(summary?.total_received)}, Remaining Balance ${formatPKR(summary?.remaining_balance)}.`;
    window.open(buildWhatsAppUrl(phone, msg), '_blank');
  };

  return (
    <Box>
      <PageHeader
        title={client?.name || 'Client Ledger'}
        subtitle={[client?.company_name, client?.phone, client?.city].filter(Boolean).join(' • ')}
        breadcrumbs={[{ label: 'Clients', to: '/clients' }, { label: client?.name || `#${id}` }]}
        secondaryActions={
          <Stack direction="row" spacing={1} flexWrap="wrap">
            <Button variant="outlined" startIcon={<FileDown size={15} />} onClick={handleExportPDF}>PDF Statement</Button>
            <Button variant="outlined" startIcon={<FileSpreadsheet size={15} />} onClick={handleExportExcel}>Excel</Button>
            <Button variant="outlined" startIcon={<Printer size={15} />} onClick={() => window.print()}>Print</Button>
            {(client?.whatsapp_number || client?.phone) && (
              <Button variant="contained" color="success" startIcon={<MessageCircle size={15} />} onClick={handleWhatsApp}>
                WhatsApp
              </Button>
            )}
          </Stack>
        }
      />

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Total Billed" value={formatPKR(summary?.total_billed)} loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Total Received" value={formatPKR(summary?.total_received)} loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Remaining Receivable" value={formatPKR(summary?.remaining_balance)} loading={isLoading} /></Grid>
      </Grid>

      <Card sx={{ mb: 2.5 }} className="no-print">
        <CardContent sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
          <TextField label="From Date" type="date" InputLabelProps={{ shrink: true }} value={dates.start_date} onChange={(e) => setDates({ ...dates, start_date: e.target.value })} />
          <TextField label="To Date" type="date" InputLabelProps={{ shrink: true }} value={dates.end_date} onChange={(e) => setDates({ ...dates, end_date: e.target.value })} />
          <Button variant="text" onClick={() => setDates({ start_date: '', end_date: '' })}>Reset</Button>
        </CardContent>
      </Card>

      <DataTable
        loading={isLoading}
        rows={entries}
        emptyTitle="No ledger transactions yet"
        columns={[
          { id: 'entry_date', label: 'Date', render: (r) => formatDate(r.entry_date) },
          { id: 'reference_number', label: 'Reference' },
          { id: 'description', label: 'Description' },
          { id: 'debit', label: 'Debit (Billed)', align: 'right', render: (r) => (Number(r.debit) > 0 ? formatPKR(r.debit) : '—') },
          { id: 'credit', label: 'Credit (Received)', align: 'right', render: (r) => (Number(r.credit) > 0 ? formatPKR(r.credit) : '—') },
          { id: 'running_balance', label: 'Running Balance', align: 'right', render: (r) => <Typography fontWeight={700}>{formatPKR(r.running_balance)}</Typography> },
        ]}
      />
    </Box>
  );
}
