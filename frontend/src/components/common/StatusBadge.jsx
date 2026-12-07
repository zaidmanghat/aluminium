import React from 'react';
import { Chip } from '@mui/material';

const STATUS_MAP = {
  ACTIVE: { bg: '#E6F4EC', color: '#16794F' },
  INACTIVE: { bg: '#F1F5F9', color: '#475569' },
  PAID: { bg: '#E6F4EC', color: '#16794F' },
  COMPLETED: { bg: '#E6F4EC', color: '#16794F' },
  DELIVERED: { bg: '#E6F4EC', color: '#16794F' },
  APPROVED: { bg: '#EEF4ED', color: '#134074' },
  CONFIRMED: { bg: '#EEF4ED', color: '#134074' },
  PRESENT: { bg: '#E6F4EC', color: '#16794F' },
  IN: { bg: '#E6F4EC', color: '#16794F' },
  IN_STOCK: { bg: '#E6F4EC', color: '#16794F' },
  PARTIALLY_PAID: { bg: '#FEF3C7', color: '#B45309' },
  IN_PROGRESS: { bg: '#E0F2FE', color: '#0369A1' },
  DISPATCHED: { bg: '#E0F2FE', color: '#0369A1' },
  HALF_DAY: { bg: '#FEF3C7', color: '#B45309' },
  LEAVE: { bg: '#EDE9FE', color: '#6D28D9' },
  LOW_STOCK: { bg: '#FEF3C7', color: '#B45309' },
  DRAFT: { bg: '#F1F5F9', color: '#475569' },
  QUOTATION: { bg: '#EEF4ED', color: '#13315C' },
  UNPAID: { bg: '#FEE2E2', color: '#C81E1E' },
  OUT_OF_STOCK: { bg: '#FEE2E2', color: '#C81E1E' },
  ABSENT: { bg: '#FEE2E2', color: '#C81E1E' },
  CANCELLED: { bg: '#FEE2E2', color: '#C81E1E' },
  RETURNED: { bg: '#FEF3C7', color: '#B45309' },
  OUT: { bg: '#FEE2E2', color: '#C81E1E' },
  ADMIN: { bg: '#13315C', color: '#FFFFFF' },
  ACCOUNTANT: { bg: '#EEF4ED', color: '#134074' },
  STORE_MANAGER: { bg: '#E0F2FE', color: '#0369A1' },
  STAFF: { bg: '#F1F5F9', color: '#475569' },
};

export default function StatusBadge({ status, label }) {
  const key = String(status || '').toUpperCase().replace(/\s+/g, '_');
  const style = STATUS_MAP[key] || { bg: '#EEF4ED', color: '#134074' };
  const text = label || String(status || '—').replace(/_/g, ' ');
  return (
    <Chip
      label={text}
      size="small"
      sx={{
        bgcolor: style.bg,
        color: style.color,
        fontWeight: 600,
        fontSize: '0.72rem',
        height: 24,
        textTransform: 'capitalize',
      }}
    />
  );
}
