import React from 'react';
import { Box, Card, CardContent, Typography, Skeleton } from '@mui/material';

export default function KpiCard({ title, value, subtitle, icon, accentColor = '#134074', loading = false }) {
  return (
    <Card sx={{ height: '100%', transition: 'border-color 0.2s ease', '&:hover': { borderColor: '#8DA9C4' } }}>
      <CardContent sx={{ p: 2.25, '&:last-child': { pb: 2.25 } }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5 }}>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="subtitle2" sx={{ fontSize: '0.76rem', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              {title}
            </Typography>
            {loading ? (
              <Skeleton width="75%" height={34} sx={{ mt: 0.5 }} />
            ) : (
              <Typography
                variant="h5"
                sx={{ mt: 0.75, fontWeight: 700, color: '#172B45', wordBreak: 'break-word' }}
              >
                {value}
              </Typography>
            )}
            {subtitle && (
              <Typography variant="body2" sx={{ mt: 0.5, fontSize: '0.75rem' }}>
                {subtitle}
              </Typography>
            )}
          </Box>
          {icon && (
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2.5,
                bgcolor: '#EEF4ED',
                color: accentColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {icon}
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
