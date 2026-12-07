import { createSlice } from '@reduxjs/toolkit';

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    sidebarCollapsed: false,
    mobileOpen: false,
    toast: { open: false, message: '', severity: 'success' },
  },
  reducers: {
    toggleSidebar: (state) => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setMobileOpen: (state, action) => {
      state.mobileOpen = action.payload;
    },
    showToast: (state, action) => {
      state.toast = {
        open: true,
        message: action.payload.message || action.payload,
        severity: action.payload.severity || 'success',
      };
    },
    hideToast: (state) => {
      state.toast.open = false;
    },
  },
});

export const { toggleSidebar, setMobileOpen, showToast, hideToast } = uiSlice.actions;
export default uiSlice.reducer;
