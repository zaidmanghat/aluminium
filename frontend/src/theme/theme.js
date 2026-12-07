import { createTheme } from '@mui/material/styles';

export const BRAND_COLORS = {
  regalNavy: '#134074',
  oxfordNavy: '#13315C',
  prussianBlue: '#0B2545',
  powderBlue: '#8DA9C4',
  mintCream: '#EEF4ED',
  white: '#FFFFFF',
  surface: '#FFFFFF',
  pageBackground: '#F5F7FA',
  border: '#E4EAF0',
  textPrimary: '#172B45',
  textSecondary: '#64748B',
};

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: BRAND_COLORS.regalNavy,
      dark: BRAND_COLORS.prussianBlue,
      light: BRAND_COLORS.powderBlue,
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: BRAND_COLORS.powderBlue,
      dark: BRAND_COLORS.oxfordNavy,
      light: BRAND_COLORS.mintCream,
      contrastText: BRAND_COLORS.prussianBlue,
    },
    background: {
      default: BRAND_COLORS.pageBackground,
      paper: BRAND_COLORS.surface,
    },
    text: {
      primary: BRAND_COLORS.textPrimary,
      secondary: BRAND_COLORS.textSecondary,
    },
    divider: BRAND_COLORS.border,
    success: {
      main: '#16794F',
      light: '#E6F4EC',
    },
    warning: {
      main: '#B45309',
      light: '#FEF3C7',
    },
    error: {
      main: '#C81E1E',
      light: '#FEE2E2',
    },
    info: {
      main: BRAND_COLORS.regalNavy,
      light: BRAND_COLORS.mintCream,
    },
  },
  typography: {
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    h4: { fontWeight: 700, fontSize: '1.5rem', letterSpacing: '-0.02em', color: BRAND_COLORS.textPrimary },
    h5: { fontWeight: 700, fontSize: '1.25rem', letterSpacing: '-0.01em', color: BRAND_COLORS.textPrimary },
    h6: { fontWeight: 600, fontSize: '1rem', color: BRAND_COLORS.textPrimary },
    subtitle1: { fontWeight: 600, fontSize: '0.9375rem' },
    subtitle2: { fontWeight: 600, fontSize: '0.8125rem', color: BRAND_COLORS.textSecondary },
    body1: { fontSize: '0.875rem' },
    body2: { fontSize: '0.8125rem', color: BRAND_COLORS.textSecondary },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  shape: {
    borderRadius: 10,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          padding: '7px 16px',
          boxShadow: 'none',
          '&:hover': { boxShadow: 'none' },
        },
        containedPrimary: {
          backgroundColor: BRAND_COLORS.regalNavy,
          '&:hover': { backgroundColor: BRAND_COLORS.prussianBlue },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          border: `1px solid ${BRAND_COLORS.border}`,
          boxShadow: '0 1px 3px rgba(11, 37, 69, 0.04)',
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          border: `1px solid ${BRAND_COLORS.border}`,
          boxShadow: '0 1px 3px rgba(11, 37, 69, 0.04)',
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          backgroundColor: '#F8FAFC',
          color: BRAND_COLORS.textSecondary,
          fontWeight: 600,
          fontSize: '0.75rem',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          borderBottom: `1px solid ${BRAND_COLORS.border}`,
          padding: '11px 14px',
        },
        body: {
          fontSize: '0.8375rem',
          borderBottom: `1px solid ${BRAND_COLORS.border}`,
          padding: '11px 14px',
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        size: 'small',
        variant: 'outlined',
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          fontSize: '0.75rem',
          borderRadius: 6,
        },
      },
    },
  },
});

export default theme;
