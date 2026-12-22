import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { logoutState, setCredentials } from '../features/auth/authSlice';

const BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'https://aluminium-ij8q.vercel.app/api/v1'
).replace(/\/+$/, '');

const rawBaseQuery = fetchBaseQuery({
  baseUrl: BASE_URL,
  prepareHeaders: (headers, { getState }) => {
    const token = getState().auth?.access;
    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }
    return headers;
  },
});

const baseQueryWithReauth = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);
  if (result.error && result.error.status === 401) {
    const refresh = api.getState().auth?.refresh;
    if (refresh) {
      const refreshResult = await rawBaseQuery(
        { url: '/auth/refresh/', method: 'POST', body: { refresh } },
        api,
        extraOptions
      );
      if (refreshResult.data?.access) {
        api.dispatch(
          setCredentials({
            access: refreshResult.data.access,
            refresh: refreshResult.data.refresh || refresh,
          })
        );
        result = await rawBaseQuery(args, api, extraOptions);
      } else {
        api.dispatch(logoutState());
      }
    } else {
      api.dispatch(logoutState());
    }
  }
  return result;
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    'Auth', 'Users', 'CompanySetting', 'IncomeCategory', 'ExpenseCategory', 'AuditLog',
    'Account', 'AccountTransaction', 'AccountTransfer', 'CashBook',
    'Client', 'ClientLedger', 'Vendor', 'VendorLedger',
    'MaterialCategory', 'Material', 'StockMovement', 'StockAdjustment',
    'Purchase', 'PurchaseReturn',
    'Quotation', 'Project', 'Challan', 'Invoice', 'Payment',
    'Income', 'Expense',
    'Worker', 'Attendance', 'WorkerAdvance', 'SalarySheet',
    'Dashboard', 'Report',
  ],
  endpoints: () => ({}),
});
