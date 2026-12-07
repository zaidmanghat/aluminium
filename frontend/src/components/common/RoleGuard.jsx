import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Box, Paper, Typography, Button } from '@mui/material';
import { ShieldAlert } from 'lucide-react';

export const ROLE_MODULES = {
  ADMIN: [
    'dashboard', 'clients', 'vendors', 'inventory', 'purchases', 'projects',
    'quotations', 'challans', 'invoices', 'payments', 'income', 'expenses',
    'accounts', 'workers', 'reports', 'settings',
  ],
  ACCOUNTANT: [
    'dashboard', 'clients', 'vendors', 'inventory', 'purchases', 'projects',
    'quotations', 'invoices', 'payments', 'income', 'expenses', 'accounts',
    'workers', 'reports',
  ],
  STORE_MANAGER: ['dashboard', 'vendors', 'inventory', 'purchases', 'projects', 'challans'],
  STAFF: ['dashboard', 'clients', 'projects', 'quotations', 'challans'],
};

export function hasModuleAccess(user, moduleName) {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  if (!moduleName) return true;
  const defaults = ROLE_MODULES[user.role] || [];
  if (defaults.includes(moduleName)) return true;
  if (user.role === 'STAFF' && user.custom_permissions?.[moduleName]?.view) return true;
  return false;
}

export default function RoleGuard({ moduleName, children }) {
  const { user, access } = useSelector((state) => state.auth);
  const navigate = useNavigate();

  if (!access || !user) {
    return <Navigate to="/login" replace />;
  }

  if (moduleName && !hasModuleAccess(user, moduleName)) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <Paper sx={{ p: 5, textAlign: 'center', maxWidth: 420 }}>
          <ShieldAlert size={44} color="#C81E1E" />
          <Typography variant="h6" sx={{ mt: 2 }}>
            Access Restricted
          </Typography>
          <Typography variant="body2" sx={{ mt: 1, mb: 3 }}>
            Your role ({user.role}) does not have permission to view this module.
          </Typography>
          <Button variant="contained" onClick={() => navigate('/')}>
            Back to Dashboard
          </Button>
        </Paper>
      </Box>
    );
  }

  return children;
}
