import React, { useState } from 'react';
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard,
  Users,
  Truck,
  Package,
  ShoppingCart,
  FileSpreadsheet,
  Briefcase,
  ClipboardList,
  FileText,
  CreditCard,
  TrendingUp,
  TrendingDown,
  Landmark,
  HardHat,
  BarChart3,
  Settings,
  Menu as MenuIcon,
  ChevronLeft,
  ChevronRight,
  Search,
  Bell,
  LogOut,
  UserCircle,
  Layers,
} from 'lucide-react';
import { toggleSidebar, setMobileOpen } from '../features/ui/uiSlice';
import { logoutState } from '../features/auth/authSlice';
import { useLogoutMutation } from '../features/auth/authApi';
import { hasModuleAccess } from '../components/common/RoleGuard';
import ToastProvider from '../components/common/ToastProvider';

const DRAWER_WIDTH = 256;
const COLLAPSED_WIDTH = 72;

const NAV_GROUPS = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', path: '/', icon: LayoutDashboard, module: 'dashboard' },
    ],
  },
  {
    title: 'Parties',
    items: [
      { label: 'Clients', path: '/clients', icon: Users, module: 'clients' },
      { label: 'Vendors', path: '/vendors', icon: Truck, module: 'vendors' },
    ],
  },
  {
    title: 'Inventory & Buying',
    items: [
      { label: 'Inventory & Stock', path: '/inventory', icon: Package, module: 'inventory' },
      { label: 'Purchases', path: '/purchases', icon: ShoppingCart, module: 'purchases' },
    ],
  },
  {
    title: 'Sales & Projects',
    items: [
      { label: 'Quotations', path: '/quotations', icon: FileSpreadsheet, module: 'quotations' },
      { label: 'Projects & Jobs', path: '/projects', icon: Briefcase, module: 'projects' },
      { label: 'Delivery Challans', path: '/challans', icon: ClipboardList, module: 'challans' },
      { label: 'Invoices', path: '/invoices', icon: FileText, module: 'invoices' },
      { label: 'Payments', path: '/payments', icon: CreditCard, module: 'payments' },
    ],
  },
  {
    title: 'Finance & HR',
    items: [
      { label: 'Income', path: '/income', icon: TrendingUp, module: 'income' },
      { label: 'Expenses', path: '/expenses', icon: TrendingDown, module: 'expenses' },
      { label: 'Cash & Bank', path: '/accounts', icon: Landmark, module: 'accounts' },
      { label: 'Workers & Payroll', path: '/workers', icon: HardHat, module: 'workers' },
    ],
  },
  {
    title: 'Analytics & System',
    items: [
      { label: 'Reports Centre', path: '/reports', icon: BarChart3, module: 'reports' },
      { label: 'Settings', path: '/settings', icon: Settings, module: 'settings' },
    ],
  },
];

export default function MainLayout() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, refresh } = useSelector((state) => state.auth);
  const { sidebarCollapsed, mobileOpen } = useSelector((state) => state.ui);
  const [logoutApi] = useLogoutMutation();

  const [anchorEl, setAnchorEl] = useState(null);
  const [notifEl, setNotifEl] = useState(null);
  const [globalSearch, setGlobalSearch] = useState('');

  const drawerWidth = isMobile ? DRAWER_WIDTH : sidebarCollapsed ? COLLAPSED_WIDTH : DRAWER_WIDTH;

  const handleLogout = async () => {
    setAnchorEl(null);
    try {
      if (refresh) await logoutApi({ refresh }).unwrap();
    } catch {
      // ignore network error on logout
    }
    dispatch(logoutState());
    navigate('/login');
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && globalSearch.trim()) {
      const q = globalSearch.trim().toLowerCase();
      if (q.startsWith('inv')) navigate(`/invoices?search=${encodeURIComponent(globalSearch.trim())}`);
      else if (q.startsWith('dc')) navigate(`/challans?search=${encodeURIComponent(globalSearch.trim())}`);
      else if (q.startsWith('job')) navigate(`/projects?search=${encodeURIComponent(globalSearch.trim())}`);
      else navigate(`/clients?search=${encodeURIComponent(globalSearch.trim())}`);
    }
  };

  const drawerContent = (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: '#13315C',
        color: '#FFFFFF',
      }}
    >
      {/* Brand header */}
      <Box
        sx={{
          height: 64,
          px: sidebarCollapsed && !isMobile ? 1.5 : 2.25,
          display: 'flex',
          alignItems: 'center',
          justifyContent: sidebarCollapsed && !isMobile ? 'center' : 'space-between',
          borderBottom: '1px solid rgba(141, 169, 196, 0.18)',
        }}
      >
        <Box
          onClick={() => navigate('/')}
          sx={{ display: 'flex', alignItems: 'center', gap: 1.25, cursor: 'pointer', overflow: 'hidden' }}
        >
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: 2,
              bgcolor: '#134074',
              border: '1px solid rgba(141, 169, 196, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Layers size={18} color="#EEF4ED" />
          </Box>
          {(!sidebarCollapsed || isMobile) && (
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 700, fontSize: '0.98rem', color: '#FFFFFF', lineHeight: 1.15 }} noWrap>
                AluWorks
              </Typography>
              <Typography sx={{ fontSize: '0.68rem', color: '#8DA9C4', letterSpacing: '0.06em' }} noWrap>
                ERP MANAGER
              </Typography>
            </Box>
          )}
        </Box>
        {!isMobile && !sidebarCollapsed && (
          <IconButton size="small" onClick={() => dispatch(toggleSidebar())} sx={{ color: '#8DA9C4' }}>
            <ChevronLeft size={18} />
          </IconButton>
        )}
      </Box>

      {/* Navigation */}
      <Box sx={{ flex: 1, overflowY: 'auto', py: 1.5, px: 1 }}>
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => hasModuleAccess(user, item.module));
          if (visibleItems.length === 0) return null;
          return (
            <Box key={group.title} sx={{ mb: 1.5 }}>
              {(!sidebarCollapsed || isMobile) && (
                <Typography
                  sx={{
                    px: 1.5,
                    py: 0.5,
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: '#8DA9C4',
                  }}
                >
                  {group.title}
                </Typography>
              )}
              <List disablePadding>
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.path === '/'
                      ? location.pathname === '/'
                      : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
                  const button = (
                    <ListItemButton
                      key={item.path}
                      onClick={() => {
                        navigate(item.path);
                        if (isMobile) dispatch(setMobileOpen(false));
                      }}
                      sx={{
                        borderRadius: 2,
                        mb: 0.35,
                        px: sidebarCollapsed && !isMobile ? 1.5 : 1.5,
                        py: 0.9,
                        justifyContent: sidebarCollapsed && !isMobile ? 'center' : 'flex-start',
                        bgcolor: active ? '#EEF4ED' : 'transparent',
                        color: active ? '#0B2545' : 'rgba(255, 255, 255, 0.85)',
                        '&:hover': {
                          bgcolor: active ? '#EEF4ED' : 'rgba(255, 255, 255, 0.08)',
                        },
                      }}
                    >
                      <ListItemIcon
                        sx={{
                          minWidth: sidebarCollapsed && !isMobile ? 0 : 34,
                          color: active ? '#134074' : '#8DA9C4',
                        }}
                      >
                        <Icon size={18} />
                      </ListItemIcon>
                      {(!sidebarCollapsed || isMobile) && (
                        <ListItemText
                          primary={item.label}
                          primaryTypographyProps={{
                            fontSize: '0.84rem',
                            fontWeight: active ? 600 : 500,
                            noWrap: true,
                          }}
                        />
                      )}
                    </ListItemButton>
                  );
                  return sidebarCollapsed && !isMobile ? (
                    <Tooltip key={item.path} title={item.label} placement="right">
                      {button}
                    </Tooltip>
                  ) : (
                    button
                  );
                })}
              </List>
            </Box>
          );
        })}
      </Box>

      {/* Expand button when collapsed */}
      {!isMobile && sidebarCollapsed && (
        <Box sx={{ p: 1, display: 'flex', justifyContent: 'center', borderTop: '1px solid rgba(141, 169, 196, 0.18)' }}>
          <IconButton size="small" onClick={() => dispatch(toggleSidebar())} sx={{ color: '#8DA9C4' }}>
            <ChevronRight size={18} />
          </IconButton>
        </Box>
      )}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#F5F7FA' }}>
      {/* Sidebar Drawer */}
      <Box component="nav" sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 }, transition: 'width 0.2s ease' }} className="no-print">
        {isMobile ? (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={() => dispatch(setMobileOpen(false))}
            ModalProps={{ keepMounted: true }}
            sx={{ '& .MuiDrawer-paper': { width: DRAWER_WIDTH, border: 0 } }}
          >
            {drawerContent}
          </Drawer>
        ) : (
          <Drawer
            variant="permanent"
            open
            sx={{
              '& .MuiDrawer-paper': {
                width: drawerWidth,
                border: 0,
                transition: 'width 0.2s ease',
                overflowX: 'hidden',
              },
            }}
          >
            {drawerContent}
          </Drawer>
        )}
      </Box>

      {/* Main Content Wrapper */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Top AppBar */}
        <AppBar
          position="sticky"
          elevation={0}
          className="no-print"
          sx={{
            bgcolor: '#FFFFFF',
            color: '#172B45',
            borderBottom: '1px solid #E4EAF0',
            borderTop: 0,
            borderLeft: 0,
            borderRight: 0,
          }}
        >
          <Toolbar sx={{ height: 64, justifyContent: 'space-between', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, maxWidth: 460 }}>
              {isMobile && (
                <IconButton onClick={() => dispatch(setMobileOpen(true))}>
                  <MenuIcon size={20} />
                </IconButton>
              )}
              <TextField
                fullWidth
                size="small"
                placeholder="Search clients, INV-, DC-, JOB- (Press Enter)..."
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} color="#64748B" />
                    </InputAdornment>
                  ),
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    bgcolor: '#F5F7FA',
                    borderRadius: 2,
                    '& fieldset': { borderColor: '#E4EAF0' },
                  },
                }}
              />
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Tooltip title="Notifications">
                <IconButton onClick={(e) => setNotifEl(e.currentTarget)}>
                  <Badge color="primary" variant="dot">
                    <Bell size={19} color="#172B45" />
                  </Badge>
                </IconButton>
              </Tooltip>

              <Box
                onClick={(e) => setAnchorEl(e.currentTarget)}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.25,
                  cursor: 'pointer',
                  px: 1.25,
                  py: 0.5,
                  borderRadius: 2,
                  '&:hover': { bgcolor: '#F5F7FA' },
                }}
              >
                <Avatar sx={{ width: 32, height: 32, bgcolor: '#134074', fontSize: '0.82rem', fontWeight: 700 }}>
                  {(user?.full_name || 'U').slice(0, 2).toUpperCase()}
                </Avatar>
                <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                  <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, lineHeight: 1.15 }}>
                    {user?.full_name || 'User'}
                  </Typography>
                  <Typography sx={{ fontSize: '0.7rem', color: '#64748B' }}>
                    {user?.role || 'STAFF'}
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Toolbar>
        </AppBar>

        {/* Notification Menu */}
        <Menu anchorEl={notifEl} open={Boolean(notifEl)} onClose={() => setNotifEl(null)} PaperProps={{ sx: { width: 300, p: 1 } }}>
          <Typography variant="subtitle2" sx={{ px: 1.5, py: 0.75, color: '#172B45' }}>
            Quick Alerts
          </Typography>
          <Divider />
          <MenuItem onClick={() => { setNotifEl(null); navigate('/inventory'); }}>
            <Typography variant="body2">Check low-stock raw materials</Typography>
          </MenuItem>
          <MenuItem onClick={() => { setNotifEl(null); navigate('/invoices'); }}>
            <Typography variant="body2">Review unpaid & overdue invoices</Typography>
          </MenuItem>
          <MenuItem onClick={() => { setNotifEl(null); navigate('/challans'); }}>
            <Typography variant="body2">View pending delivery challans</Typography>
          </MenuItem>
        </Menu>

        {/* Profile Menu */}
        <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)} PaperProps={{ sx: { width: 210 } }}>
          <Box sx={{ px: 2, py: 1 }}>
            <Typography variant="subtitle2" color="text.primary">{user?.full_name}</Typography>
            <Typography variant="caption" color="text.secondary">{user?.email}</Typography>
          </Box>
          <Divider />
          <MenuItem onClick={() => { setAnchorEl(null); navigate('/profile'); }}>
            <ListItemIcon><UserCircle size={16} /></ListItemIcon>
            My Profile
          </MenuItem>
          <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
            <ListItemIcon><LogOut size={16} color="#C81E1E" /></ListItemIcon>
            Logout
          </MenuItem>
        </Menu>

        {/* Page Content */}
        <Box component="main" sx={{ flex: 1, p: { xs: 2, sm: 3 }, maxWidth: 1600, width: '100%', mx: 'auto' }}>
          <Outlet />
        </Box>
      </Box>
      <ToastProvider />
    </Box>
  );
}
