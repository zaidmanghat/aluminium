import { baseApi } from '../../services/api';

export const accountsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAccounts: builder.query({
      query: (params) => ({ url: '/accounts/', params }),
      providesTags: ['Account'],
    }),
    createAccount: builder.mutation({
      query: (body) => ({ url: '/accounts/', method: 'POST', body }),
      invalidatesTags: ['Account', 'AccountTransaction', 'CashBook', 'Dashboard'],
    }),
    updateAccount: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/accounts/${id}/`, method: 'PATCH', body }),
      invalidatesTags: ['Account'],
    }),
    manualAccountEntry: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/accounts/${id}/manual_entry/`, method: 'POST', body }),
      invalidatesTags: ['Account', 'AccountTransaction', 'CashBook', 'Dashboard'],
    }),
    getAccountTransactions: builder.query({
      query: (params) => ({ url: '/accounts/transactions/', params }),
      providesTags: ['AccountTransaction'],
    }),
    getAccountTransfers: builder.query({
      query: (params) => ({ url: '/accounts/transfers/', params }),
      providesTags: ['AccountTransfer'],
    }),
    createAccountTransfer: builder.mutation({
      query: (body) => ({ url: '/accounts/transfers/', method: 'POST', body }),
      invalidatesTags: ['Account', 'AccountTransaction', 'AccountTransfer', 'CashBook'],
    }),
    getCashBook: builder.query({
      query: (params) => ({ url: '/accounts/cash-book/', params }),
      providesTags: ['CashBook', 'AccountTransaction'],
    }),
  }),
});

export const {
  useGetAccountsQuery,
  useCreateAccountMutation,
  useUpdateAccountMutation,
  useManualAccountEntryMutation,
  useGetAccountTransactionsQuery,
  useGetAccountTransfersQuery,
  useCreateAccountTransferMutation,
  useGetCashBookQuery,
} = accountsApi;
