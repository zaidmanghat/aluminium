import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import MainLayout from '../layouts/MainLayout';
import RoleGuard from '../components/common/RoleGuard';
import LoginPage from '../features/auth/LoginPage';

const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage'));
const ProfilePage = lazy(() => import('../features/auth/ProfilePage'));
const ClientsPage = lazy(() => import('../features/clients/ClientsPage'));
const ClientDetailPage = lazy(() => import('../features/clients/ClientDetailPage'));
const VendorsPage = lazy(() => import('../features/vendors/VendorsPage'));
const VendorDetailPage = lazy(() => import('../features/vendors/VendorDetailPage'));
const InventoryPage = lazy(() => import('../features/inventory/InventoryPage'));
const PurchasesPage = lazy(() => import('../features/purchases/PurchasesPage'));
const QuotationsPage = lazy(() => import('../features/quotations/QuotationsPage'));
const ProjectsPage = lazy(() => import('../features/projects/ProjectsPage'));
const ProjectDetailPage = lazy(() => import('../features/projects/ProjectDetailPage'));
const ChallansPage = lazy(() => import('../features/challans/ChallansPage'));
const InvoicesPage = lazy(() => import('../features/invoices/InvoicesPage'));
const PaymentsPage = lazy(() => import('../features/payments/PaymentsPage'));
const IncomePage = lazy(() => import('../features/finance/IncomePage'));
const ExpensesPage = lazy(() => import('../features/finance/ExpensesPage'));
const AccountsPage = lazy(() => import('../features/finance/AccountsPage'));
const WorkersPage = lazy(() => import('../features/workers/WorkersPage'));
const ReportsPage = lazy(() => import('../features/reports/ReportsPage'));
const SettingsPage = lazy(() => import('../features/settings/SettingsPage'));

const Loader = () => (
  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
    <CircularProgress size={32} />
  </Box>
);

export default function AppRouter() {
  return (
    <Suspense fallback={<Loader />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <RoleGuard>
              <MainLayout />
            </RoleGuard>
          }
        >
          <Route index element={<RoleGuard moduleName="dashboard"><DashboardPage /></RoleGuard>} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="clients" element={<RoleGuard moduleName="clients"><ClientsPage /></RoleGuard>} />
          <Route path="clients/:id" element={<RoleGuard moduleName="clients"><ClientDetailPage /></RoleGuard>} />
          <Route path="vendors" element={<RoleGuard moduleName="vendors"><VendorsPage /></RoleGuard>} />
          <Route path="vendors/:id" element={<RoleGuard moduleName="vendors"><VendorDetailPage /></RoleGuard>} />
          <Route path="inventory" element={<RoleGuard moduleName="inventory"><InventoryPage /></RoleGuard>} />
          <Route path="purchases" element={<RoleGuard moduleName="purchases"><PurchasesPage /></RoleGuard>} />
          <Route path="quotations" element={<RoleGuard moduleName="quotations"><QuotationsPage /></RoleGuard>} />
          <Route path="projects" element={<RoleGuard moduleName="projects"><ProjectsPage /></RoleGuard>} />
          <Route path="projects/:id" element={<RoleGuard moduleName="projects"><ProjectDetailPage /></RoleGuard>} />
          <Route path="challans" element={<RoleGuard moduleName="challans"><ChallansPage /></RoleGuard>} />
          <Route path="invoices" element={<RoleGuard moduleName="invoices"><InvoicesPage /></RoleGuard>} />
          <Route path="payments" element={<RoleGuard moduleName="payments"><PaymentsPage /></RoleGuard>} />
          <Route path="income" element={<RoleGuard moduleName="income"><IncomePage /></RoleGuard>} />
          <Route path="expenses" element={<RoleGuard moduleName="expenses"><ExpensesPage /></RoleGuard>} />
          <Route path="accounts" element={<RoleGuard moduleName="accounts"><AccountsPage /></RoleGuard>} />
          <Route path="workers" element={<RoleGuard moduleName="workers"><WorkersPage /></RoleGuard>} />
          <Route path="reports" element={<RoleGuard moduleName="reports"><ReportsPage /></RoleGuard>} />
          <Route path="settings" element={<RoleGuard moduleName="settings"><SettingsPage /></RoleGuard>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
