import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material';
import theme from '../theme/theme';
import { store } from '../app/store';
import LoginPage from '../features/auth/LoginPage';
import { formatPKR, amountToWordsPKR } from '../utils/formatters';
import { hasModuleAccess } from '../components/common/RoleGuard';

describe('AluWorks Manager Frontend Core Tests', () => {
  it('formats PKR currency and converts amounts to words accurately', () => {
    expect(formatPKR(125450.5)).toBe('PKR 125,450.50');
    expect(amountToWordsPKR(125450.5)).toBe('Rupees One Hundred Twenty Five Thousand Four Hundred Fifty and Fifty Paisa Only');
  });

  it('enforces role-based module access rules', () => {
    expect(hasModuleAccess({ role: 'ADMIN' }, 'settings')).toBe(true);
    expect(hasModuleAccess({ role: 'STORE_MANAGER' }, 'inventory')).toBe(true);
    expect(hasModuleAccess({ role: 'STORE_MANAGER' }, 'settings')).toBe(false);
    expect(hasModuleAccess({ role: 'ACCOUNTANT' }, 'reports')).toBe(true);
    expect(hasModuleAccess({ role: 'ACCOUNTANT' }, 'settings')).toBe(false);
  });

  it('renders LoginPage and validates empty submission', async () => {
    render(
      <Provider store={store}>
        <ThemeProvider theme={theme}>
          <MemoryRouter>
            <LoginPage />
          </MemoryRouter>
        </ThemeProvider>
      </Provider>
    );
    expect(screen.getByText(/Sign in to AluWorks/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    await waitFor(() => {
      expect(screen.getByText(/Email is required/i)).toBeInTheDocument();
      expect(screen.getByText(/Password is required/i)).toBeInTheDocument();
    });
  });
});
