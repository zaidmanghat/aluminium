import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid2 as Grid,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
} from 'lucide-react';
import dayjs from 'dayjs';
import { useDispatch } from 'react-redux';
import KpiCard from '../../components/common/KpiCard';
import StatusBadge from '../../components/common/StatusBadge';
import { useGetMonthlyAttendanceQuery, useMarkAttendanceMutation } from './workersApi';
import { exportToExcel } from '../../utils/exportUtils';
import { extractApiError, formatDate } from '../../utils/formatters';
import { showToast } from '../ui/uiSlice';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const STATUS_STYLE = {
  PRESENT: { code: 'P', label: 'Present', bg: '#E6F4EC', color: '#16794F' },
  HALF_DAY: { code: 'H', label: 'Half Day', bg: '#FEF3C7', color: '#B45309' },
  ABSENT: { code: 'A', label: 'Absent', bg: '#FEE2E2', color: '#C81E1E' },
  LEAVE: { code: 'L', label: 'Leave', bg: '#EDE9FE', color: '#6D28D9' },
};

export default function MonthlyAttendanceSheet({ allWorkers = [], period, setPeriod }) {
  const dispatch = useDispatch();
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [cellMenu, setCellMenu] = useState({ anchorEl: null, worker: null, dateStr: null });

  const queryParams = useMemo(() => {
    const p = { month: period.month, year: period.year };
    if (selectedWorkerId) p.worker = selectedWorkerId;
    if (statusFilter) p.status = statusFilter;
    return p;
  }, [period.month, period.year, selectedWorkerId, statusFilter]);

  const { data, isLoading, isFetching, error } = useGetMonthlyAttendanceQuery(queryParams);
  const [markAttendance] = useMarkAttendanceMutation();

  const daysInMonth = data?.days_in_month || dayjs(`${period.year}-${period.month}-01`).daysInMonth();
  const workerRows = data?.workers || [];
  const totals = data?.totals || {
    present_days: 0,
    half_days: 0,
    absent_days: 0,
    leave_days: 0,
    total_overtime_hours: 0,
  };

  const daysList = useMemo(() => {
    const arr = [];
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateObj = dayjs(`${period.year}-${String(period.month).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
      arr.push({
        day: d,
        dateStr: dateObj.format('YYYY-MM-DD'),
        weekday: dateObj.format('ddd'),
        weekdayShort: dateObj.format('dd').slice(0, 1),
        isSunday: dateObj.day() === 0,
      });
    }
    return arr;
  }, [period.year, period.month, daysInMonth]);

  const shiftMonth = (delta) => {
    const next = dayjs(`${period.year}-${String(period.month).padStart(2, '0')}-01`).add(delta, 'month');
    setPeriod({ month: next.month() + 1, year: next.year() });
  };

  const handleMarkStatus = async (workerId, dateStr, newStatus) => {
    setCellMenu({ anchorEl: null, worker: null, dateStr: null });
    try {
      await markAttendance({ worker: workerId, attendance_date: dateStr, status: newStatus }).unwrap();
      dispatch(showToast({ message: `Marked ${newStatus.replace('_', ' ')} for ${formatDate(dateStr)}.` }));
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleExportExcel = () => {
    if (selectedWorkerId && workerRows.length === 1) {
      const w = workerRows[0];
      exportToExcel({
        filename: `Attendance-${w.worker_name}-${MONTHS[period.month - 1]}-${period.year}.xlsx`,
        sheetName: `${MONTHS[period.month - 1]} ${period.year}`,
        columns: [
          { header: 'Date', accessor: 'date' },
          { header: 'Day', accessor: 'day' },
          { header: 'Status', accessor: 'status' },
          { header: 'Overtime (Hrs)', accessor: 'overtime' },
          { header: 'Notes', accessor: 'notes' },
        ],
        rows: daysList.map((d) => {
          const rec = w.days?.[d.dateStr];
          return {
            date: d.dateStr,
            day: d.weekday,
            status: rec ? STATUS_STYLE[rec.status]?.label || rec.status : 'Not Marked',
            overtime: rec?.overtime_hours ?? 0,
            notes: rec?.notes || '',
          };
        }),
      });
      return;
    }

    exportToExcel({
      filename: `Monthly-Attendance-${MONTHS[period.month - 1]}-${period.year}.xlsx`,
      sheetName: `${MONTHS[period.month - 1]} ${period.year}`,
      columns: [
        { header: 'Worker', accessor: 'worker_name' },
        { header: 'Role', accessor: 'worker_role' },
        { header: 'Status', accessor: 'worker_status' },
        ...daysList.map((d) => ({
          header: String(d.day),
          accessor: (r) => {
            const st = r.days?.[d.dateStr]?.status;
            return st ? STATUS_STYLE[st]?.code || st : '';
          },
        })),
        { header: 'Present', accessor: (r) => r.summary?.present_days ?? 0 },
        { header: 'Half Day', accessor: (r) => r.summary?.half_days ?? 0 },
        { header: 'Absent', accessor: (r) => r.summary?.absent_days ?? 0 },
        { header: 'Leave', accessor: (r) => r.summary?.leave_days ?? 0 },
        { header: 'OT Hours', accessor: (r) => r.summary?.total_overtime_hours ?? 0 },
      ],
      rows: workerRows,
    });
  };

  const singleWorker = selectedWorkerId && workerRows.length === 1 ? workerRows[0] : null;
  const monthLabel = `${MONTHS[period.month - 1]} ${period.year}`;

  return (
    <Box>
      {/* Controls Bar */}
      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <IconButton size="small" onClick={() => shiftMonth(-1)} title="Previous Month">
              <ChevronLeft size={18} />
            </IconButton>
            <TextField
              select
              label="Month"
              size="small"
              sx={{ minWidth: 140 }}
              value={period.month}
              onChange={(e) => setPeriod({ ...period, month: Number(e.target.value) })}
            >
              {MONTHS.map((m, idx) => (
                <MenuItem key={m} value={idx + 1}>{m}</MenuItem>
              ))}
            </TextField>
            <TextField
              label="Year"
              type="number"
              size="small"
              sx={{ width: 96 }}
              value={period.year}
              onChange={(e) => setPeriod({ ...period, year: Number(e.target.value) })}
            />
            <IconButton size="small" onClick={() => shiftMonth(1)} title="Next Month">
              <ChevronRight size={18} />
            </IconButton>

            <TextField
              select
              label="Worker"
              size="small"
              sx={{ minWidth: 200 }}
              value={selectedWorkerId}
              onChange={(e) => setSelectedWorkerId(e.target.value)}
            >
              <MenuItem value="">All Workers (Full Sheet)</MenuItem>
              {allWorkers.map((w) => (
                <MenuItem key={w.id} value={String(w.id)}>
                  {w.name} {w.status === 'INACTIVE' ? '(Inactive)' : ''}
                </MenuItem>
              ))}
            </TextField>

            {!selectedWorkerId && (
              <TextField
                select
                label="Employee Status"
                size="small"
                sx={{ minWidth: 150 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <MenuItem value="">All Relevant</MenuItem>
                <MenuItem value="ACTIVE">Active Only</MenuItem>
                <MenuItem value="INACTIVE">Inactive Only</MenuItem>
              </TextField>
            )}
          </Stack>

          <Button
            variant="outlined"
            size="small"
            startIcon={<FileSpreadsheet size={15} />}
            onClick={handleExportExcel}
            disabled={workerRows.length === 0}
          >
            Export Excel
          </Button>
        </CardContent>
      </Card>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {extractApiError(error, 'Failed to load monthly attendance.')}
        </Alert>
      )}

      {/* Summary KPIs */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 6, sm: 3 }}>
          <KpiCard
            title="Total Present"
            value={singleWorker ? singleWorker.summary.present_days : totals.present_days}
            subtitle={monthLabel}
            accentColor="#16794F"
            loading={isLoading}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <KpiCard
            title="Total Half Days"
            value={singleWorker ? singleWorker.summary.half_days : totals.half_days}
            subtitle={`OT: ${singleWorker ? singleWorker.summary.total_overtime_hours : totals.total_overtime_hours} hrs`}
            accentColor="#B45309"
            loading={isLoading}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <KpiCard
            title="Total Absent"
            value={singleWorker ? singleWorker.summary.absent_days : totals.absent_days}
            subtitle={monthLabel}
            accentColor="#C81E1E"
            loading={isLoading}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <KpiCard
            title="Total Leave"
            value={singleWorker ? singleWorker.summary.leave_days : totals.leave_days}
            subtitle={singleWorker ? `${singleWorker.summary.unmarked_days} unmarked day(s)` : `${workerRows.length} worker(s)`}
            accentColor="#6D28D9"
            loading={isLoading}
          />
        </Grid>
      </Grid>

      {/* Legend Bar */}
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mb: 1.5, gap: 0.75 }}>
        <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ mr: 0.5 }}>
          Legend:
        </Typography>
        {Object.entries(STATUS_STYLE).map(([key, st]) => (
          <Chip
            key={key}
            size="small"
            label={`${st.code} = ${st.label}`}
            sx={{ bgcolor: st.bg, color: st.color, fontWeight: 600, fontSize: '0.72rem', height: 24 }}
          />
        ))}
        {!singleWorker && (
          <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
            Tip: Click a worker name for their individual monthly sheet, or click any day cell (for active workers) to mark/update attendance.
          </Typography>
        )}
      </Stack>

      {/* Individual Worker Monthly Detail View */}
      {singleWorker ? (
        <Paper sx={{ borderRadius: 3, overflow: 'hidden' }}>
          <Box sx={{ px: 2.5, py: 2, borderBottom: '1px solid #E4EAF0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Button size="small" variant="outlined" startIcon={<ArrowLeft size={14} />} onClick={() => setSelectedWorkerId('')}>
                All Workers
              </Button>
              <Box>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="h6" fontWeight={700}>{singleWorker.worker_name}</Typography>
                  <StatusBadge status={singleWorker.worker_status} />
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  {singleWorker.worker_role} • Complete Attendance for {monthLabel}
                </Typography>
              </Box>
            </Stack>
            <Typography variant="body2" fontWeight={600}>
              Present: {singleWorker.summary.present_days} • Half: {singleWorker.summary.half_days} • Absent: {singleWorker.summary.absent_days} • Leave: {singleWorker.summary.leave_days}
            </Typography>
          </Box>

          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Day</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Overtime (Hrs)</TableCell>
                  <TableCell>Notes</TableCell>
                  {singleWorker.worker_status === 'ACTIVE' && <TableCell align="right">Update Status</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {daysList.map((d) => {
                  const rec = singleWorker.days?.[d.dateStr];
                  return (
                    <TableRow key={d.dateStr} sx={{ bgcolor: d.isSunday ? '#F8FAFC' : 'inherit' }}>
                      <TableCell sx={{ fontWeight: 500 }}>{formatDate(d.dateStr)}</TableCell>
                      <TableCell>{d.weekday}</TableCell>
                      <TableCell>
                        {rec ? (
                          <StatusBadge status={rec.status} />
                        ) : (
                          <Typography variant="caption" color="text.secondary">Not marked</Typography>
                        )}
                      </TableCell>
                      <TableCell align="right">{rec?.overtime_hours ?? '—'}</TableCell>
                      <TableCell>{rec?.notes || '—'}</TableCell>
                      {singleWorker.worker_status === 'ACTIVE' && (
                        <TableCell align="right">
                          <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                            <Button size="small" color="success" variant={rec?.status === 'PRESENT' ? 'contained' : 'outlined'} onClick={() => handleMarkStatus(singleWorker.worker_id, d.dateStr, 'PRESENT')}>P</Button>
                            <Button size="small" color="warning" variant={rec?.status === 'HALF_DAY' ? 'contained' : 'outlined'} onClick={() => handleMarkStatus(singleWorker.worker_id, d.dateStr, 'HALF_DAY')}>H</Button>
                            <Button size="small" color="error" variant={rec?.status === 'ABSENT' ? 'contained' : 'outlined'} onClick={() => handleMarkStatus(singleWorker.worker_id, d.dateStr, 'ABSENT')}>A</Button>
                            <Button size="small" variant={rec?.status === 'LEAVE' ? 'contained' : 'outlined'} onClick={() => handleMarkStatus(singleWorker.worker_id, d.dateStr, 'LEAVE')}>L</Button>
                          </Stack>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      ) : (
        /* Full-Month Matrix Grid for All Workers */
        <Paper sx={{ borderRadius: 3, overflow: 'hidden', opacity: isFetching ? 0.75 : 1, transition: 'opacity 0.2s' }}>
          <TableContainer sx={{ maxWidth: '100%', overflowX: 'auto' }}>
            <Table size="small" sx={{ borderCollapse: 'separate', borderSpacing: 0 }}>
              <TableHead>
                <TableRow>
                  <TableCell
                    sx={{
                      position: 'sticky',
                      left: 0,
                      zIndex: 3,
                      bgcolor: '#F8FAFC',
                      minWidth: 190,
                      borderRight: '1px solid #E4EAF0',
                    }}
                  >
                    Worker
                  </TableCell>
                  {daysList.map((d) => (
                    <TableCell
                      key={d.dateStr}
                      align="center"
                      sx={{
                        px: 0.4,
                        py: 0.75,
                        minWidth: 32,
                        bgcolor: d.isSunday ? '#EEF2F6' : '#F8FAFC',
                        fontSize: '0.7rem',
                        lineHeight: 1.2,
                      }}
                    >
                      <Box fontWeight={700}>{d.day}</Box>
                      <Box sx={{ fontSize: '0.62rem', color: d.isSunday ? '#C81E1E' : 'text.secondary' }}>
                        {d.weekdayShort}
                      </Box>
                    </TableCell>
                  ))}
                  <TableCell align="center" sx={{ bgcolor: '#E6F4EC', color: '#16794F', minWidth: 48, borderLeft: '1px solid #E4EAF0', fontWeight: 700 }}>P</TableCell>
                  <TableCell align="center" sx={{ bgcolor: '#FEF3C7', color: '#B45309', minWidth: 48, fontWeight: 700 }}>H</TableCell>
                  <TableCell align="center" sx={{ bgcolor: '#FEE2E2', color: '#C81E1E', minWidth: 48, fontWeight: 700 }}>A</TableCell>
                  <TableCell align="center" sx={{ bgcolor: '#EDE9FE', color: '#6D28D9', minWidth: 48, fontWeight: 700 }}>L</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <TableRow key={idx}>
                      <TableCell colSpan={daysList.length + 5}>
                        <Skeleton height={26} />
                      </TableCell>
                    </TableRow>
                  ))
                ) : workerRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={daysList.length + 5} align="center" sx={{ py: 6 }}>
                      <Typography variant="subtitle1">No workers to display for {monthLabel}</Typography>
                      <Typography variant="body2">Try changing the month, worker, or status filter.</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  workerRows.map((w) => (
                    <TableRow key={w.worker_id} hover>
                      <TableCell
                        sx={{
                          position: 'sticky',
                          left: 0,
                          zIndex: 2,
                          bgcolor: '#FFFFFF',
                          borderRight: '1px solid #E4EAF0',
                          cursor: 'pointer',
                          '&:hover': { bgcolor: '#F8FAFC' },
                        }}
                        onClick={() => setSelectedWorkerId(String(w.worker_id))}
                      >
                        <Stack direction="row" spacing={0.75} alignItems="center">
                          <Typography fontWeight={600} fontSize="0.82rem" color="primary.main" noWrap>
                            {w.worker_name}
                          </Typography>
                          {w.worker_status === 'INACTIVE' && (
                            <Chip size="small" label="Off" sx={{ height: 18, fontSize: '0.62rem', bgcolor: '#F1F5F9', color: '#475569' }} />
                          )}
                        </Stack>
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {w.worker_role}
                        </Typography>
                      </TableCell>
                      {daysList.map((d) => {
                        const rec = w.days?.[d.dateStr];
                        const st = rec ? STATUS_STYLE[rec.status] : null;
                        const isEditable = w.worker_status === 'ACTIVE';
                        return (
                          <TableCell
                            key={d.dateStr}
                            align="center"
                            onClick={
                              isEditable
                                ? (e) => setCellMenu({ anchorEl: e.currentTarget, worker: w, dateStr: d.dateStr })
                                : undefined
                            }
                            sx={{
                              px: 0.25,
                              py: 0.5,
                              bgcolor: st ? st.bg : d.isSunday ? '#F8FAFC' : 'transparent',
                              color: st ? st.color : '#94A3B8',
                              fontWeight: st ? 700 : 400,
                              fontSize: '0.72rem',
                              cursor: isEditable ? 'pointer' : 'default',
                              borderLeft: '1px solid #F1F5F9',
                              '&:hover': isEditable ? { outline: '2px solid #134074', outlineOffset: -2 } : undefined,
                            }}
                          >
                            <Tooltip
                              title={`${w.worker_name} — ${formatDate(d.dateStr)}: ${st ? st.label : 'Not marked'}${rec?.overtime_hours > 0 ? ` (OT: ${rec.overtime_hours}h)` : ''}`}
                              arrow
                            >
                              <span>{st ? st.code : '·'}</span>
                            </Tooltip>
                          </TableCell>
                        );
                      })}
                      <TableCell align="center" sx={{ fontWeight: 700, color: '#16794F', borderLeft: '1px solid #E4EAF0', bgcolor: '#F6FCF8' }}>
                        {w.summary.present_days}
                      </TableCell>
                      <TableCell align="center" sx={{ fontWeight: 700, color: '#B45309', bgcolor: '#FFFDF5' }}>
                        {w.summary.half_days}
                      </TableCell>
                      <TableCell align="center" sx={{ fontWeight: 700, color: '#C81E1E', bgcolor: '#FFF8F8' }}>
                        {w.summary.absent_days}
                      </TableCell>
                      <TableCell align="center" sx={{ fontWeight: 700, color: '#6D28D9', bgcolor: '#FAF8FF' }}>
                        {w.summary.leave_days}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {/* Quick Cell Status Popover Menu */}
      <Menu
        anchorEl={cellMenu.anchorEl}
        open={Boolean(cellMenu.anchorEl)}
        onClose={() => setCellMenu({ anchorEl: null, worker: null, dateStr: null })}
      >
        <Box sx={{ px: 2, py: 0.75, borderBottom: '1px solid #E4EAF0' }}>
          <Typography variant="caption" fontWeight={700}>
            {cellMenu.worker?.worker_name}
          </Typography>
          <Typography variant="caption" display="block" color="text.secondary">
            {cellMenu.dateStr ? formatDate(cellMenu.dateStr) : ''}
          </Typography>
        </Box>
        {Object.entries(STATUS_STYLE).map(([statusKey, st]) => (
          <MenuItem
            key={statusKey}
            onClick={() => handleMarkStatus(cellMenu.worker.worker_id, cellMenu.dateStr, statusKey)}
          >
            <Chip size="small" label={st.code} sx={{ bgcolor: st.bg, color: st.color, fontWeight: 700, mr: 1.5, width: 28, height: 22 }} />
            {st.label}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}

