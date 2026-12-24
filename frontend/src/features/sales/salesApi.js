import { baseApi } from '../../services/api';

export const salesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Quotations
    getQuotations: builder.query({
      query: (params) => ({ url: '/quotations/', params }),
      providesTags: ['Quotation'],
    }),
    createQuotation: builder.mutation({
      query: (body) => ({ url: '/quotations/', method: 'POST', body }),
      invalidatesTags: ['Quotation'],
    }),
    updateQuotation: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/quotations/${id}/`, method: 'PATCH', body }),
      invalidatesTags: ['Quotation'],
    }),
    convertQuotationToProject: builder.mutation({
      query: (id) => ({ url: `/quotations/${id}/convert-to-project/`, method: 'POST' }),
      invalidatesTags: ['Quotation', 'Project', 'Dashboard'],
    }),

    // Projects
    getProjects: builder.query({
      query: (params) => ({ url: '/projects/', params }),
      providesTags: ['Project'],
    }),
    getProject: builder.query({
      query: (id) => `/projects/${id}/`,
      providesTags: (r, e, id) => [{ type: 'Project', id }],
    }),
    createProject: builder.mutation({
      query: (body) => ({ url: '/projects/', method: 'POST', body }),
      invalidatesTags: ['Project', 'Dashboard'],
    }),
    updateProject: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/projects/${id}/`, method: 'PATCH', body }),
      invalidatesTags: (r, e, { id }) => ['Project', { type: 'Project', id }, 'Dashboard'],
    }),
    getProjectConsumptions: builder.query({
      query: (id) => `/projects/${id}/consumptions/`,
      providesTags: (r, e, id) => [{ type: 'Project', id }],
    }),
    addProjectConsumption: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/projects/${id}/consumptions/`, method: 'POST', body }),
      invalidatesTags: (r, e, { id }) => [{ type: 'Project', id }, 'Material', 'StockMovement', 'Dashboard'],
    }),
    getProjectProfitability: builder.query({
      query: (id) => `/projects/${id}/profitability/`,
      providesTags: (r, e, id) => [{ type: 'Project', id }],
    }),

    // Challans
    getChallans: builder.query({
      query: (params) => ({ url: '/challans/', params }),
      providesTags: ['Challan'],
    }),
    createChallan: builder.mutation({
      query: (body) => ({ url: '/challans/', method: 'POST', body }),
      invalidatesTags: ['Challan', 'Material', 'StockMovement', 'Dashboard'],
    }),
    dispatchChallan: builder.mutation({
      query: (id) => ({ url: `/challans/${id}/dispatch_goods/`, method: 'POST' }),
      invalidatesTags: ['Challan', 'Material', 'StockMovement', 'Dashboard'],
    }),
    deliverChallan: builder.mutation({
      query: ({ id, receiver_name }) => ({ url: `/challans/${id}/deliver/`, method: 'POST', body: { receiver_name } }),
      invalidatesTags: ['Challan', 'Dashboard'],
    }),
    returnChallanItem: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/challans/${id}/return-item/`, method: 'POST', body }),
      invalidatesTags: ['Challan', 'Material', 'StockMovement'],
    }),

    // Invoices
    getInvoices: builder.query({
      query: (params) => ({ url: '/invoices/', params }),
      providesTags: ['Invoice'],
    }),
    createInvoice: builder.mutation({
      query: (body) => ({ url: '/invoices/', method: 'POST', body }),
      invalidatesTags: ['Invoice', 'Client', 'ClientLedger', 'Dashboard'],
    }),
    finalizeInvoice: builder.mutation({
      query: (id) => ({ url: `/invoices/${id}/finalize/`, method: 'POST' }),
      invalidatesTags: ['Invoice', 'Client', 'ClientLedger', 'Dashboard'],
    }),
    cancelInvoice: builder.mutation({
      query: ({ id, reason }) => ({ url: `/invoices/${id}/cancel/`, method: 'POST', body: { reason } }),
      invalidatesTags: ['Invoice', 'Client', 'ClientLedger', 'Dashboard'],
    }),

    // Payments
    getPayments: builder.query({
      query: (params) => ({ url: '/payments/', params }),
      providesTags: ['Payment'],
    }),
    createPayment: builder.mutation({
      query: (body) => ({ url: '/payments/', method: 'POST', body }),
      invalidatesTags: [
        'Payment', 'Invoice', 'Purchase', 'Client', 'ClientLedger',
        'Vendor', 'VendorLedger', 'Account', 'AccountTransaction', 'Income', 'Expense', 'Dashboard',
      ],
    }),

    // Income & Expenses
    getIncomes: builder.query({
      query: (params) => ({ url: '/finance/income/', params }),
      providesTags: ['Income'],
    }),
    createIncome: builder.mutation({
      query: (body) => ({ url: '/finance/income/', method: 'POST', body }),
      invalidatesTags: ['Income', 'Account', 'AccountTransaction', 'CashBook', 'Dashboard'],
    }),
    getExpenses: builder.query({
      query: (params) => ({ url: '/finance/expenses/', params }),
      providesTags: ['Expense'],
    }),
    createExpense: builder.mutation({
      query: (body) => ({ url: '/finance/expenses/', method: 'POST', body }),
      invalidatesTags: ['Expense', 'Account', 'AccountTransaction', 'CashBook', 'Project', 'Client', 'ClientLedger', 'Dashboard'],
    }),
  }),
});

export const {
  useGetQuotationsQuery,
  useCreateQuotationMutation,
  useUpdateQuotationMutation,
  useConvertQuotationToProjectMutation,
  useGetProjectsQuery,
  useGetProjectQuery,
  useCreateProjectMutation,
  useUpdateProjectMutation,
  useGetProjectConsumptionsQuery,
  useAddProjectConsumptionMutation,
  useGetProjectProfitabilityQuery,
  useGetChallansQuery,
  useCreateChallanMutation,
  useDispatchChallanMutation,
  useDeliverChallanMutation,
  useReturnChallanItemMutation,
  useGetInvoicesQuery,
  useCreateInvoiceMutation,
  useFinalizeInvoiceMutation,
  useCancelInvoiceMutation,
  useGetPaymentsQuery,
  useCreatePaymentMutation,
  useGetIncomesQuery,
  useCreateIncomeMutation,
  useGetExpensesQuery,
  useCreateExpenseMutation,
} = salesApi;
