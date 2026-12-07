import React from 'react';
import { Box, Typography, Button, Breadcrumbs, Link as MuiLink, Stack } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export default function PageHeader({ title, subtitle, breadcrumbs = [], action, secondaryActions }) {
  return (
    <Box sx={{ mb: 3 }}>
      {breadcrumbs.length > 0 && (
        <Breadcrumbs
          separator={<ChevronRight size={14} color="#8DA9C4" />}
          sx={{ mb: 0.75, fontSize: '0.78rem' }}
        >
          <MuiLink component={RouterLink} to="/" underline="hover" color="text.secondary">
            Home
          </MuiLink>
          {breadcrumbs.map((bc, idx) =>
            bc.to ? (
              <MuiLink key={idx} component={RouterLink} to={bc.to} underline="hover" color="text.secondary">
                {bc.label}
              </MuiLink>
            ) : (
              <Typography key={idx} fontSize="0.78rem" color="text.primary" fontWeight={600}>
                {bc.label}
              </Typography>
            )
          )}
        </Breadcrumbs>
      )}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ lineHeight: 1.2 }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="body2" sx={{ mt: 0.5, color: 'text.secondary' }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap">
          {secondaryActions}
          {action && (
            <Button
              variant="contained"
              color="primary"
              startIcon={action.icon}
              onClick={action.onClick}
              disabled={action.disabled}
            >
              {action.label}
            </Button>
          )}
        </Stack>
      </Box>
    </Box>
  );
}
