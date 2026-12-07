import React from 'react';
import { Box, Button, Card, CardContent, Grid2 as Grid, Stack, TextField, Typography } from '@mui/material';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { useUpdateProfileMutation, useChangePasswordMutation } from './authApi';
import { setCredentials } from './authSlice';
import { showToast } from '../ui/uiSlice';
import { extractApiError } from '../../utils/formatters';

export default function ProfilePage() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const [updateProfile, { isLoading: savingProfile }] = useUpdateProfileMutation();
  const [changePassword, { isLoading: savingPwd }] = useChangePasswordMutation();

  const profileForm = useForm({
    defaultValues: { full_name: user?.full_name || '', phone: user?.phone || '' },
  });
  const pwdForm = useForm({
    defaultValues: { old_password: '', new_password: '' },
  });

  const onSaveProfile = async (values) => {
    try {
      const updated = await updateProfile(values).unwrap();
      dispatch(setCredentials({ user: updated }));
      dispatch(showToast({ message: 'Profile updated successfully.' }));
    } catch (e) {
      dispatch(showToast({ message: extractApiError(e), severity: 'error' }));
    }
  };

  const onChangePwd = async (values) => {
    try {
      await changePassword(values).unwrap();
      pwdForm.reset();
      dispatch(showToast({ message: 'Password changed successfully.' }));
    } catch (e) {
      dispatch(showToast({ message: extractApiError(e), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader title="My Profile" subtitle="Manage your personal information and account security." />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6">Account Details</Typography>
                <StatusBadge status={user?.role} />
              </Box>
              <form onSubmit={profileForm.handleSubmit(onSaveProfile)}>
                <Stack spacing={2}>
                  <TextField label="Email" value={user?.email || ''} disabled fullWidth />
                  <TextField label="Full Name" fullWidth {...profileForm.register('full_name', { required: true })} />
                  <TextField label="Phone" fullWidth {...profileForm.register('phone')} />
                  <Button type="submit" variant="contained" disabled={savingProfile}>
                    {savingProfile ? 'Saving...' : 'Save Changes'}
                  </Button>
                </Stack>
              </form>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>Change Password</Typography>
              <form onSubmit={pwdForm.handleSubmit(onChangePwd)}>
                <Stack spacing={2}>
                  <TextField label="Current Password" type="password" fullWidth {...pwdForm.register('old_password', { required: true })} />
                  <TextField label="New Password (min 8 chars)" type="password" fullWidth {...pwdForm.register('new_password', { required: true, minLength: 8 })} />
                  <Button type="submit" variant="contained" disabled={savingPwd}>
                    {savingPwd ? 'Updating...' : 'Update Password'}
                  </Button>
                </Stack>
              </form>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
