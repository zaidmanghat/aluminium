import React from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  TextField,
  Typography,
  Stack,
} from '@mui/material';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Layers, Lock } from 'lucide-react';
import { useLoginMutation } from './authApi';
import { setCredentials } from './authSlice';
import { extractApiError } from '../../utils/formatters';

const schema = yup.object({
  email: yup.string().email('Enter a valid email').required('Email is required'),
  password: yup.string().required('Password is required'),
});

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [login, { isLoading, error }] = useLoginMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    try {
      const res = await login(values).unwrap();
      dispatch(setCredentials({ user: res.user, access: res.access, refresh: res.refresh }));
      navigate('/', { replace: true });
    } catch {
      // handled via RTK error
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        bgcolor: '#F5F7FA',
      }}
    >
      {/* Left Brand Panel */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flex: 1,
          bgcolor: '#0B2545',
          color: '#FFFFFF',
          p: 6,
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 2.5,
              bgcolor: '#134074',
              border: '1px solid #8DA9C4',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Layers size={24} color="#EEF4ED" />
          </Box>
          <Box>
            <Typography variant="h5" sx={{ color: '#FFFFFF', fontWeight: 700 }}>
              AluWorks Manager
            </Typography>
            <Typography sx={{ fontSize: '0.78rem', color: '#8DA9C4', letterSpacing: '0.08em' }}>
              ALUMINIUM & GLASS WORKS ERP
            </Typography>
          </Box>
        </Box>

        <Box sx={{ maxWidth: 460 }}>
          <Typography variant="h4" sx={{ color: '#FFFFFF', mb: 2, fontSize: '2rem', lineHeight: 1.25 }}>
            Complete Fabrication, Inventory & Financial Control
          </Typography>
          <Typography sx={{ color: '#8DA9C4', fontSize: '0.95rem', lineHeight: 1.7 }}>
            Manage aluminium sections, glass sheets, hardware inventory, quotations, job costing,
            delivery challans, invoices, client & vendor ledgers, and worker payroll in one unified ERP.
          </Typography>
        </Box>

        <Typography sx={{ fontSize: '0.78rem', color: '#8DA9C4' }}>
          AluWorks Manager ERP • Production Accounting & Inventory Suite (PKR)
        </Typography>
      </Box>

      {/* Right Login Form */}
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: 3,
        }}
      >
        <Card sx={{ width: '100%', maxWidth: 420, p: 1.5 }}>
          <CardContent>
            <Box sx={{ mb: 3 }}>
              <Typography variant="h5" fontWeight={700}>
                Sign in to AluWorks
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                Enter your registered company credentials to continue.
              </Typography>
            </Box>

            {error && (
              <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2 }}>
                {extractApiError(error, 'Invalid email or password.')}
              </Alert>
            )}

            <form onSubmit={handleSubmit(onSubmit)} noValidate>
              <Stack spacing={2.25}>
                <TextField
                  label="Email Address"
                  type="email"
                  fullWidth
                  autoFocus
                  {...register('email')}
                  error={Boolean(errors.email)}
                  helperText={errors.email?.message}
                />
                <TextField
                  label="Password"
                  type="password"
                  fullWidth
                  {...register('password')}
                  error={Boolean(errors.password)}
                  helperText={errors.password?.message}
                />
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  fullWidth
                  disabled={isLoading}
                  startIcon={<Lock size={17} />}
                  sx={{ py: 1.25 }}
                >
                  {isLoading ? 'Signing in...' : 'Sign In'}
                </Button>
              </Stack>
            </form>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
