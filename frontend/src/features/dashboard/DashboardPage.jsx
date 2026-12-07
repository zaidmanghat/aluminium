import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid2 as Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Users,
  Truck,
  Package,
  ClipboardList,
  FileText,
  Plus,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import KpiCard from '../../components/common/KpiCard';
import StatusBadge from '../../components/common/StatusBadge';
import { useGetDashboardQuery } from '../reports/reportsApi';
import { formatDate, formatPKR } from '../../utils/formatters';

const CHART_COLORS = ['#134074', '#8DA9C4', '#0B2545', '#16794F', '#B45309', '#64748B'];

export default function DashboardPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState('month');
  const [customDates, setCustomDates] = useState({ start_date: '', end_date: '' });

  const queryParams =
    period === 'custom'
      ? { start_date: customDates.start_date || undefined, end_date: customDates.end_date || undefined }
      : { period };

  const { data, isLoading } = useGetDashboardQuery(queryParams);
  const kpis = data?.kpis || {};
  const charts = data?.charts || {};
  const widgets = data?.widgets || {};

  return (
    <Box>
      <PageHeader
        title="Executive Dashboard"
        subtitle="Real-time financial performance, inventory health, and fabrication operations."
        secondaryActions={
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <TextField select size="small" value={period} onChange={(e) => setPeriod(e.target.value)} sx={{ minWidth: 145, bgcolor: '#FFFFFF' }}>
              <MenuItem value="today">Today</MenuItem>
              <MenuItem value="week">This Week</MenuItem>
              <MenuItem value="month">This Month</MenuItem>
              <MenuItem value="year">This Year</MenuItem>
              <MenuItem value="custom">Custom Range</MenuItem>
            </TextField>
            {period === 'custom' && (
              <>
                <TextField size="small" type="date" value={customDates.start_date} onChange={(e) => setCustomDates({ ...customDates, start_date: e.target.value })} />
                <TextField size="small" type="date" value={customDates.end_date} onChange={(e) => setCustomDates({ ...customDates, end_date: e.target.value })} />
              </>
            )}
            <Button variant="contained" size="small" startIcon={<Plus size={15} />} onClick={() => navigate('/invoices')}>
              New Invoice
            </Button>
          </Stack>
        }
      />

      {/* Quick Actions Bar */}
      <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mb: 2.5, gap: 1 }}>
        {[
          { label: 'Receive Payment', to: '/payments' },
          { label: 'New Purchase', to: '/purchases' },
          { label: 'Create Quotation', to: '/quotations' },
          { label: 'Dispatch Challan', to: '/challans' },
          { label: 'Record Expense', to: '/expenses' },
          { label: 'Reports Centre', to: '/reports' },
        ].map((q) => (
          <Chip
            key={q.to}
            label={q.label}
            onClick={() => navigate(q.to)}
            sx={{ bgcolor: '#EEF4ED', color: '#13315C', fontWeight: 600, cursor: 'pointer', '&:hover': { bgcolor: '#8DA9C4', color: '#FFFFFF' } }}
          />
        ))}
      </Stack>

      {/* 11 KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><KpiCard title="Today's Income" value={formatPKR(kpis.today_income)} icon={<TrendingUp size={19} />} accentColor="#16794F" loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><KpiCard title="Today's Expenses" value={formatPKR(kpis.today_expenses)} icon={<TrendingDown size={19} />} accentColor="#C81E1E" loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><KpiCard title="Today's Net Profit" value={formatPKR(kpis.today_net_profit)} icon={<Wallet size={19} />} loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><KpiCard title="Period Income" value={formatPKR(kpis.monthly_income)} icon={<TrendingUp size={19} />} accentColor="#16794F" loading={isLoading} /></Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}><KpiCard title="Period Expenses" value={formatPKR(kpis.monthly_expenses)} icon={<TrendingDown size={19} />} accentColor="#C81E1E" loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><KpiCard title="Period Net Profit" value={formatPKR(kpis.monthly_net_profit)} icon={<Wallet size={19} />} loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><KpiCard title="Customer Receivables" value={formatPKR(kpis.total_receivables)} icon={<Users size={19} />} loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><KpiCard title="Supplier Payables" value={formatPKR(kpis.total_payables)} icon={<Truck size={19} />} accentColor="#B45309" loading={isLoading} /></Grid>

        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Total Stock Value" value={formatPKR(kpis.total_stock_value)} icon={<Package size={19} />} loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Pending Deliveries" value={kpis.pending_deliveries ?? 0} subtitle="Draft & dispatched challans" icon={<ClipboardList size={19} />} loading={isLoading} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Unpaid Invoices" value={kpis.unpaid_invoices ?? 0} subtitle="Awaiting full settlement" icon={<FileText size={19} />} accentColor="#C81E1E" loading={isLoading} /></Grid>
      </Grid>

      {/* Charts Row 1 */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Card sx={{ height: 340 }}>
            <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Typography variant="h6" sx={{ mb: 1.5 }}>Monthly Income vs Expenses</Typography>
              <Box sx={{ flex: 1, minHeight: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.monthly_trend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4EAF0" />
                    <XAxis dataKey="month" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip formatter={(v) => formatPKR(v)} />
                    <Legend />
                    <Bar dataKey="income" name="Income" fill="#134074" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill="#8DA9C4" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 5 }}>
          <Card sx={{ height: 340 }}>
            <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Typography variant="h6" sx={{ mb: 1.5 }}>Expenses by Category</Typography>
              <Box sx={{ flex: 1, minHeight: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={charts.expenses_by_category || []} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={3}>
                      {(charts.expenses_by_category || []).map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatPKR(v)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Charts Row 2 */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: 300 }}>
            <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Typography variant="h6" sx={{ mb: 1.5 }}>Monthly Profit & Sales Trend</Typography>
              <Box sx={{ flex: 1, minHeight: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={charts.monthly_trend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4EAF0" />
                    <XAxis dataKey="month" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip formatter={(v) => formatPKR(v)} />
                    <Legend />
                    <Line type="monotone" dataKey="sales" name="Invoiced Sales" stroke="#134074" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="profit" name="Net Profit" stroke="#16794F" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: 300 }}>
            <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Typography variant="h6" sx={{ mb: 1.5 }}>Top Customers by Sales</Typography>
              <Box sx={{ flex: 1, minHeight: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.top_customers || []} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4EAF0" />
                    <XAxis type="number" fontSize={12} />
                    <YAxis type="category" dataKey="name" width={120} fontSize={12} />
                    <Tooltip formatter={(v) => formatPKR(v)} />
                    <Bar dataKey="total_sales" name="Sales" fill="#13315C" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Operational Widgets */}
      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Typography variant="h6">Low Stock Alerts</Typography>
                <AlertTriangle size={18} color="#B45309" />
              </Stack>
              <Stack spacing={1.25}>
                {(widgets.low_stock_alerts || []).length === 0 ? (
                  <Typography variant="body2">All materials are above minimum stock levels.</Typography>
                ) : (
                  widgets.low_stock_alerts.map((m) => (
                    <Box key={m.id} sx={{ p: 1.25, borderRadius: 2, bgcolor: '#FEF3C7', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography fontSize="0.82rem" fontWeight={600}>{m.name}</Typography>
                        <Typography variant="caption">{m.sku} • Min: {m.minimum_stock} {m.unit}</Typography>
                      </Box>
                      <Typography fontWeight={700} color="#B45309">{m.current_stock} {m.unit}</Typography>
                    </Box>
                  ))
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 1.5 }}>Pending & Overdue Invoices</Typography>
              <Stack spacing={1.25}>
                {(widgets.pending_invoices || []).length === 0 ? (
                  <Typography variant="body2">No unpaid invoices.</Typography>
                ) : (
                  widgets.pending_invoices.map((inv) => (
                    <Box key={inv.id} sx={{ p: 1.25, borderRadius: 2, bgcolor: '#F8FAFC', border: '1px solid #E4EAF0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography fontSize="0.82rem" fontWeight={600}>{inv.number} — {inv.client}</Typography>
                        <Typography variant="caption">Due: {formatDate(inv.due_date)}</Typography>
                      </Box>
                      <Typography fontWeight={700} color="#C81E1E">{formatPKR(inv.remaining)}</Typography>
                    </Box>
                  ))
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 1.5 }}>Recent Projects</Typography>
              <Stack spacing={1.25}>
                {(widgets.recent_projects || []).length === 0 ? (
                  <Typography variant="body2">No active projects yet.</Typography>
                ) : (
                  widgets.recent_projects.map((p) => (
                    <Box
                      key={p.id}
                      onClick={() => navigate(`/projects/${p.id}`)}
                      sx={{ p: 1.25, borderRadius: 2, bgcolor: '#F8FAFC', border: '1px solid #E4EAF0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', '&:hover': { borderColor: '#8DA9C4' } }}
                    >
                      <Box>
                        <Typography fontSize="0.82rem" fontWeight={600}>{p.job_number} — {p.client}</Typography>
                        <Typography variant="caption">{formatPKR(p.estimated_revenue)}</Typography>
                      </Box>
                      <StatusBadge status={p.status} />
                    </Box>
                  ))
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
