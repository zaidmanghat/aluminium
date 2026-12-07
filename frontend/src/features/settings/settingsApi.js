import { baseApi } from '../../services/api';

export const settingsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCompanySettings: builder.query({
      query: () => '/settings/company/',
      providesTags: ['CompanySetting'],
    }),
    updateCompanySettings: builder.mutation({
      query: (body) => ({ url: '/settings/company/', method: 'PATCH', body }),
      invalidatesTags: ['CompanySetting', 'AuditLog'],
    }),
    getIncomeCategories: builder.query({
      query: (params) => ({ url: '/settings/income-categories/', params }),
      providesTags: ['IncomeCategory'],
    }),
    createIncomeCategory: builder.mutation({
      query: (body) => ({ url: '/settings/income-categories/', method: 'POST', body }),
      invalidatesTags: ['IncomeCategory'],
    }),
    deleteIncomeCategory: builder.mutation({
      query: (id) => ({ url: `/settings/income-categories/${id}/`, method: 'DELETE' }),
      invalidatesTags: ['IncomeCategory'],
    }),
    getExpenseCategories: builder.query({
      query: (params) => ({ url: '/settings/expense-categories/', params }),
      providesTags: ['ExpenseCategory'],
    }),
    createExpenseCategory: builder.mutation({
      query: (body) => ({ url: '/settings/expense-categories/', method: 'POST', body }),
      invalidatesTags: ['ExpenseCategory'],
    }),
    deleteExpenseCategory: builder.mutation({
      query: (id) => ({ url: `/settings/expense-categories/${id}/`, method: 'DELETE' }),
      invalidatesTags: ['ExpenseCategory'],
    }),
    getAuditLogs: builder.query({
      query: (params) => ({ url: '/audit-logs/', params }),
      providesTags: ['AuditLog'],
    }),
  }),
});

export const {
  useGetCompanySettingsQuery,
  useUpdateCompanySettingsMutation,
  useGetIncomeCategoriesQuery,
  useCreateIncomeCategoryMutation,
  useDeleteIncomeCategoryMutation,
  useGetExpenseCategoriesQuery,
  useCreateExpenseCategoryMutation,
  useDeleteExpenseCategoryMutation,
  useGetAuditLogsQuery,
} = settingsApi;
