import { baseApi } from '../../services/api';

export const vendorsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getVendors: builder.query({
      query: (params) => ({ url: '/vendors/', params }),
      providesTags: ['Vendor'],
    }),
    getVendor: builder.query({
      query: (id) => `/vendors/${id}/`,
      providesTags: (r, e, id) => [{ type: 'Vendor', id }],
    }),
    getVendorLedger: builder.query({
      query: ({ id, ...params }) => ({ url: `/vendors/${id}/ledger/`, params }),
      providesTags: (r, e, { id }) => [{ type: 'VendorLedger', id }, 'VendorLedger'],
    }),
    createVendor: builder.mutation({
      query: (body) => ({ url: '/vendors/', method: 'POST', body }),
      invalidatesTags: ['Vendor', 'Dashboard'],
    }),
    updateVendor: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/vendors/${id}/`, method: 'PATCH', body }),
      invalidatesTags: (r, e, { id }) => ['Vendor', { type: 'Vendor', id }],
    }),
    deleteVendor: builder.mutation({
      query: (id) => ({ url: `/vendors/${id}/`, method: 'DELETE' }),
      invalidatesTags: ['Vendor'],
    }),
  }),
});

export const {
  useGetVendorsQuery,
  useGetVendorQuery,
  useGetVendorLedgerQuery,
  useCreateVendorMutation,
  useUpdateVendorMutation,
  useDeleteVendorMutation,
} = vendorsApi;
