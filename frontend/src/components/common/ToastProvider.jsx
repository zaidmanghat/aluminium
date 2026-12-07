import React from 'react';
import { Snackbar, Alert } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { hideToast } from '../../features/ui/uiSlice';

export default function ToastProvider() {
  const dispatch = useDispatch();
  const toast = useSelector((state) => state.ui.toast);

  return (
    <Snackbar
      open={toast.open}
      autoHideDuration={4000}
      onClose={() => dispatch(hideToast())}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
    >
      <Alert
        onClose={() => dispatch(hideToast())}
        severity={toast.severity || 'success'}
        variant="filled"
        sx={{ width: '100%', borderRadius: 2 }}
      >
        {toast.message}
      </Alert>
    </Snackbar>
  );
}
