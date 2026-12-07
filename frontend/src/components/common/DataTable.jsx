import React from 'react';
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
  Skeleton,
  Alert,
} from '@mui/material';
import { Inbox } from 'lucide-react';

export default function DataTable({
  columns = [],
  rows = [],
  loading = false,
  error = null,
  emptyTitle = 'No records found',
  emptySubtitle = 'Try adjusting your filters or create a new record.',
  totalCount,
  page = 0,
  rowsPerPage = 20,
  onPageChange,
  onRowsPerPageChange,
  onRowClick,
  rowKey = (row) => row.id,
}) {
  if (error) {
    return (
      <Alert severity="error" sx={{ borderRadius: 2 }}>
        {typeof error === 'string' ? error : 'Failed to load data. Please try again.'}
      </Alert>
    );
  }

  return (
    <Paper sx={{ width: '100%', overflow: 'hidden', borderRadius: 3 }}>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              {columns.map((col, idx) => (
                <TableCell key={col.id || idx} align={col.align || 'left'} sx={{ whiteSpace: 'nowrap', ...col.headerSx }}>
                  {col.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              Array.from({ length: 6 }).map((_, rIdx) => (
                <TableRow key={rIdx}>
                  {columns.map((_, cIdx) => (
                    <TableCell key={cIdx}>
                      <Skeleton variant="text" height={22} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} align="center" sx={{ py: 7 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: 'text.secondary' }}>
                    <Box
                      sx={{
                        width: 48,
                        height: 48,
                        borderRadius: '50%',
                        bgcolor: '#EEF4ED',
                        color: '#134074',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        mb: 1.5,
                      }}
                    >
                      <Inbox size={22} />
                    </Box>
                    <Typography variant="subtitle1" color="text.primary">
                      {emptyTitle}
                    </Typography>
                    <Typography variant="body2" sx={{ mt: 0.25 }}>
                      {emptySubtitle}
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow
                  key={rowKey(row)}
                  hover
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  sx={{
                    cursor: onRowClick ? 'pointer' : 'default',
                    '&:hover': { bgcolor: '#F8FAFC' },
                    '&:last-child td': { borderBottom: 0 },
                  }}
                >
                  {columns.map((col, cIdx) => (
                    <TableCell key={col.id || cIdx} align={col.align || 'left'} sx={col.cellSx}>
                      {col.render ? col.render(row) : row[col.id] ?? '—'}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {onPageChange && (
        <TablePagination
          component="div"
          count={totalCount ?? rows.length}
          page={page}
          onPageChange={(_, newPage) => onPageChange(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => onRowsPerPageChange && onRowsPerPageChange(parseInt(e.target.value, 10))}
          rowsPerPageOptions={[10, 20, 50, 100]}
        />
      )}
    </Paper>
  );
}
