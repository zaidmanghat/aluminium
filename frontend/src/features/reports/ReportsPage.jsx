import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Grid2 as Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import dayjs from 'dayjs';
import PageHeader from '../../components/common/PageHeader';
import KpiCard from '../../components/common/KpiCard';
import DataTable from '../../components/common/DataTable';
import { useGetReportQuery } from './reportsApi';
import { useGetCompanySettingsQuery } from '../settings/settingsApi';
import { formatPKR } from '../../utils/formatters';
import { exportToExcel, generateTablePDF } from '../../utils/exportUtils';

const REPORT_LIST = [
  { id: 'profit-loss', label: '1. Profit & Loss Statement' },
  { id: 'income-statement', label: '2. Income Statement' },
  { id: 'expense-summary', label: '3. Expense Summary' },
  { id: 'client-receivables', label: '4. Client Receivables' },
  { id: 'receivables-aging', label: '5. Receivables Aging (0-30 / 31-60 / 60+)' },
  { id: 'vendor-payables', label: '6. Vendor Payables' },
  { id: 'stock-report', label: '7. Stock Report' },
  { id: 'stock-valuation', label: '8. Stock Valuation' },
  { id: 'sales-by-customer', label: '9. Sales by Customer' },
  { id: 'sales-by-product', label: '10. Sales by Product' },
  { id: 'worker-salary', label: '11. Worker Salary Report' },
  { id: 'project-profitability', label: '12. Project-Wise Profitability' },
  { id: 'cash-book', label: '13. Daily Cash Book' },
  { id: 'bank-book', label: '14. Bank Book' },
];

export default function ReportsPage() {
  const [reportType, setReportType] = useState('profit-loss');
  const [dates, setDates] = useState({
    start_date: dayjs().startOf('month').format('YYYY-MM-DD'),
    end_date: dayjs().format('YYYY-MM-DD'),
  });
  const [search, setSearch] = useState('');

  const { data, isLoading } = useGetReportQuery({
    reportType,
    start_date: dates.start_date,
    end_date: dates.end_date,
  });
  const { data: company } = useGetCompanySettingsQuery();

  const rawRows = data?.rows || [];
  const rows = search.trim()
    ? rawRows.filter((r) => JSON.stringify(r).toLowerCase().includes(search.toLowerCase()))
    : rawRows;

  const keys = rows.length > 0 ? Object.keys(rows[0]) : [];
  const columns = keys.map((k) => ({
    id: k,
    label: k.replace(/_/g, ' ').toUpperCase(),
    align: typeof rows[0]?.[k] === 'number' ? 'right' : 'left',
    render: (r) => {
      const val = r[k];
      if (typeof val === 'number' && !['age_days', 'project_id', 'items', 'quantity', 'current_stock', 'minimum_stock'].includes(k)) {
        return formatPKR(val);
      }
      return String(val ?? '—');
    },
  }));

  const handlePDF = () => {
    generateTablePDF({
      title: data?.report || reportType,
      subtitle: `Period: ${dates.start_date} to ${dates.end_date}`,
      company,
      orientation: keys.length > 6 ? 'landscape' : 'portrait',
      filename: `${reportType}-${dates.start_date}.pdf`,
      columns: keys.map((k) => ({ header: k.replace(/_/g, ' ').toUpperCase(), accessor: k })),
      rows,
      summaryRows: Object.entries(data?.summary || {}).map(([k, v]) => ({
        label: k.replace(/_/g, ' ').toUpperCase(),
        value: typeof v === 'number' ? formatPKR(v) : String(v),
      })),
    });
  };

  const handleExcel = () => {
    exportToExcel({
      filename: `${reportType}-${dates.start_date}.xlsx`,
      sheetName: data?.report || 'Report',
      columns: keys.map((k) => ({ header: k.replace(/_/g, ' ').toUpperCase(), accessor: k })),
      rows,
    });
  };

  return (
    <Box>
      <PageHeader
        title="Reports Centre"
        subtitle="14 real-time financial, party, inventory, payroll, and project profitability reports."
        breadcrumbs={[{ label: 'Reports' }]}
        secondaryActions={
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<FileDown size={15} />} onClick={handlePDF} disabled={rows.length === 0}>Export PDF</Button>
            <Button variant="outlined" startIcon={<FileSpreadsheet size={15} />} onClick={handleExcel} disabled={rows.length === 0}>Export Excel</Button>
            <Button variant="outlined" startIcon={<Printer size={15} />} onClick={() => window.print()}>Print</Button>
          </Stack>
        }
      />

      <Card sx={{ mb: 2.5 }} className="no-print">
        <CardContent sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
          <TextField select label="Select Report" value={reportType} onChange={(e) => setReportType(e.target.value)} sx={{ minWidth: 290 }}>
            {REPORT_LIST.map((r) => <MenuItem key={r.id} value={r.id}>{r.label}</MenuItem>)}
          </TextField>
          <TextField label="Start Date" type="date" InputLabelProps={{ shrink: true }} value={dates.start_date} onChange={(e) => setDates({ ...dates, start_date: e.target.value })} />
          <TextField label="End Date" type="date" InputLabelProps={{ shrink: true }} value={dates.end_date} onChange={(e) => setDates({ ...dates, end_date: e.target.value })} />
          <TextField placeholder="Filter rows..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ flex: 1, minWidth: 180 }} />
        </CardContent>
      </Card>

      {data?.summary && (
        <Grid container spacing={2} sx={{ mb: 2.5 }}>
          {Object.entries(data.summary).map(([k, v]) => (
            <Grid key={k} size={{ xs: 6, sm: 4, md: 3 }}>
              <KpiCard
                title={k.replace(/_/g, ' ')}
                value={typeof v === 'number' && k !== 'items' ? formatPKR(v) : String(v)}
                loading={isLoading}
              />
            </Grid>
          ))}
        </Grid>
      )}

      <DataTable
        loading={isLoading}
        rows={rows.map((r, idx) => ({ ...r, _rowId: idx }))}
        rowKey={(r) => r._rowId}
        columns={columns.length > 0 ? columns : [{ id: 'empty', label: 'Report Data' }]}
        emptyTitle={`No data for ${data?.report || 'this report'}`}
        emptySubtitle="Try widening the date range."
      />
    </Box>
  );
}
