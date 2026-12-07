import { baseApi } from '../../services/api';

export const purchasesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPurchases: builder.query({
      query: (params) => ({ url: '/purchases/', params }),
      providesTags: ['Purchase'],
    }),
    createPurchase: builder.mutation({
      query: (body) => ({ url: '/purchases/', method: 'POST', body }),
      invalidatesTags: ['Purchase', 'Material', 'StockMovement', 'Vendor', 'VendorLedger', 'Account', 'AccountTransaction', 'Dashboard'],
    }),
    confirmPurchase: builder.mutation({
      query: (id) => ({ url: `/purchases/${id}/confirm/`, method: 'POST' }),
      invalidatesTags: ['Purchase', 'Material', 'StockMovement', 'Vendor', 'VendorLedger', 'Account', 'Dashboard'],
    }),
    getPurchaseReturns: builder.query({
      query: (params) => ({ url: '/purchases/returns/', params }),
      providesTags: ['PurchaseReturn'],
    }),
    createPurchaseReturn: builder.mutation({
      query: (body) => ({ url: '/purchases/returns/', method: 'POST', body }),
      invalidatesTags: ['PurchaseReturn', 'Purchase', 'Material', 'StockMovement', 'Vendor', 'VendorLedger', 'Account', 'Dashboard'],
    }),
  }),
});

export const {
  useGetPurchasesQuery,
  useCreatePurchaseMutation,
  useConfirmPurchaseMutation,
  useGetPurchaseReturnsQuery,
  useCreatePurchaseReturnMutation,
} = purchasesApi;
