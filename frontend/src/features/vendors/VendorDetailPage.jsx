import React, { useState } from 'react';
import { Box, Button, Card, CardContent, Grid2 as Grid, Stack, TextField, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import KpiCard from '../../components/common/KpiCard';
import DataTable from '../../components/common/DataTable';
import { useGetVendorLedgerQuery } from './vendorsApi';
import { useGetCompanySettingsQuery } from '../settings/settingsApi';
import { formatDate, formatPKR } from '../../utils/formatters';
import { exportToExcel, generateTablePDF } from '../../utils/exportUtils';

export default function VendorDetailPage() {
  const { id } = useParams();
  const [dates, setDates] = useState({ start_date: '', end_date: '' });
  const { data, isLoading } = useGetVendorLedgerQuery({
    id,
    start_date: dates.start_date || undefined,
    end_date: dates.end_date || undefined,
  });
  const { data: company } = useGetCompanySettingsQuery();

  const vendor = data?.vendor;
  const summary = data?.summary;
  const entries = data?.entries || [];

  const handlePDF = () => {
    generateTablePDF({
      title: `Vendor Ledger Statement — ${vendor?.name || ''}`,
      subtitle: `${vendor?.vendor_type_display || ''} | Phone: ${vendor?.phone || ''}`,
      company,
      filename: `Vendor-Statement-${vendor?.name || id}.pdf`,
      columns: [
        { header: 'Date', accessor: (r) => formatDate(r.entry_date) },
        { header: 'Ref #', accessor: 'reference_number' },
        { header: 'Description', accessor: 'description' },
        { header: 'Debit (Paid/Ret)', accessor: (r) => formatPKR(r.debit) },
        { header: 'Credit (Purchased)', accessor: (r) => formatPKR(r.credit) },
        { header: 'Payable Bal', accessor: (r) => formatPKR(r.running_balance) },
      ],
      rows: entries,
      summaryRows: [
        { label: 'Total Purchased', value: formatPKR(summary?.total_purchased) },
        { label: 'Total Paid', value: formatPKR(summary?.total_paid) },
        { label: 'Remaining Payable', value: formatPKR(summary?.remaining_payable) },
      ],
    });
  };

  const handleExcel = () => {
    exportToExcel({
      filename: `Vendor-Statement-${vendor?.name || id}.xlsx`,
      sheetName: 'Vendor Ledger',
      columns: [
        { header: 'Date', accessor: 'entry_date' },
        { header: 'Ref #', accessor: 'reference_number' },
        { header: 'Description', accessor: 'description' },
        { header: 'Debit (PKR)', accessor: 'debit' },
        { header: 'Credit (PKR)', accessor: 'credit' },
        { header: 'Running Balance (PKR)', accessor: 'running_balance' },
      ],
      rows: entries,
    });
  };

  return (
    <Box>
      <PageHeader
        title={vendor?.name || 'Vendor Ledger'}
        subtitle={[vendor?.vendor_type_display, vendor?.phone].filter(Boolean).join(' • ')}
        breadcrumbs={[{ label: 'Vendors', to: '/vendors' }, { label: vendor?.name || `#${id}` }]}
        secondaryActions={
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<FileDown size={15} />} onClick={handlePDF}>PDF</Button>
            <Button variant="outlined" startIcon={<FileSpreadsheet size={15} />} onClick={handleExcel}>Excel</Button>
            <Button variant="outlined" startIcon={<Printer size={15} />} onClick={() => window.print()}>Print</Button>
          </Stack>
        }
      />

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Total Purchased" value={formatPKR(summary?.total_purchased)} loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Total Paid / Returns" value={formatPKR(summary?.total_paid)} loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Remaining Payable" value={formatPKR(summary?.remaining_payable)} loading={isLoading} /></Grid>
      </Grid>

      <Card sx={{ mb: 2.5 }} className="no-print">
        <CardContent sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <TextField label="From Date" type="date" InputLabelProps={{ shrink: true }} value={dates.start_date} onChange={(e) => setDates({ ...dates, start_date: e.target.value })} />
          <TextField label="To Date" type="date" InputLabelProps={{ shrink: true }} value={dates.end_date} onChange={(e) => setDates({ ...dates, end_date: e.target.value })} />
        </CardContent>
      </Card>

      <DataTable
        loading={isLoading}
        rows={entries}
        columns={[
          { id: 'entry_date', label: 'Date', render: (r) => formatDate(r.entry_date) },
          { id: 'reference_number', label: 'Reference' },
          { id: 'description', label: 'Description' },
          { id: 'debit', label: 'Debit (Paid)', align: 'right', render: (r) => (Number(r.debit) > 0 ? formatPKR(r.debit) : '—') },
          { id: 'credit', label: 'Credit (Purchased)', align: 'right', render: (r) => (Number(r.credit) > 0 ? formatPKR(r.credit) : '—') },
          { id: 'running_balance', label: 'Running Payable', align: 'right', render: (r) => <Typography fontWeight={700}>{formatPKR(r.running_balance)}</Typography> },
        ]}
      />
    </Box>
  );
}
