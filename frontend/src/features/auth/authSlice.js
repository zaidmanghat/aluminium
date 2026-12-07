import { createSlice } from '@reduxjs/toolkit';

const loadStoredAuth = () => {
  try {
    const raw = localStorage.getItem('aluworks_auth');
    return raw ? JSON.parse(raw) : { user: null, access: null, refresh: null };
  } catch {
    return { user: null, access: null, refresh: null };
  }
};

const initialState = loadStoredAuth();

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { user, access, refresh } = action.payload;
      if (user !== undefined) state.user = user;
      if (access !== undefined) state.access = access;
      if (refresh !== undefined) state.refresh = refresh;
      localStorage.setItem('aluworks_auth', JSON.stringify(state));
    },
    logoutState: (state) => {
      state.user = null;
      state.access = null;
      state.refresh = null;
      localStorage.removeItem('aluworks_auth');
    },
  },
});

export const { setCredentials, logoutState } = authSlice.actions;
export default authSlice.reducer;
