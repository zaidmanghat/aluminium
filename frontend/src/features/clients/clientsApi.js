import { baseApi } from '../../services/api';

export const clientsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getClients: builder.query({
      query: (params) => ({ url: '/clients/', params }),
      providesTags: ['Client'],
    }),
    getClient: builder.query({
      query: (id) => `/clients/${id}/`,
      providesTags: (r, e, id) => [{ type: 'Client', id }],
    }),
    getClientLedger: builder.query({
      query: ({ id, ...params }) => ({ url: `/clients/${id}/ledger/`, params }),
      providesTags: (r, e, { id }) => [{ type: 'ClientLedger', id }, 'ClientLedger'],
    }),
    createClient: builder.mutation({
      query: (body) => ({ url: '/clients/', method: 'POST', body }),
      invalidatesTags: ['Client', 'Dashboard'],
    }),
    updateClient: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/clients/${id}/`, method: 'PATCH', body }),
      invalidatesTags: (r, e, { id }) => ['Client', { type: 'Client', id }],
    }),
    deleteClient: builder.mutation({
      query: (id) => ({ url: `/clients/${id}/`, method: 'DELETE' }),
      invalidatesTags: ['Client'],
    }),
  }),
});

export const {
  useGetClientsQuery,
  useGetClientQuery,
  useGetClientLedgerQuery,
  useCreateClientMutation,
  useUpdateClientMutation,
  useDeleteClientMutation,
} = clientsApi;
