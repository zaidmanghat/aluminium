import { baseApi } from '../../services/api';

export const inventoryApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMaterialCategories: builder.query({
      query: (params) => ({ url: '/inventory/categories/', params }),
      providesTags: ['MaterialCategory'],
    }),
    createMaterialCategory: builder.mutation({
      query: (body) => ({ url: '/inventory/categories/', method: 'POST', body }),
      invalidatesTags: ['MaterialCategory'],
    }),
    getMaterials: builder.query({
      query: (params) => ({ url: '/inventory/materials/', params }),
      providesTags: ['Material'],
    }),
    createMaterial: builder.mutation({
      query: (body) => ({ url: '/inventory/materials/', method: 'POST', body }),
      invalidatesTags: ['Material', 'Dashboard'],
    }),
    updateMaterial: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/inventory/materials/${id}/`, method: 'PATCH', body }),
      invalidatesTags: ['Material'],
    }),
    deleteMaterial: builder.mutation({
      query: (id) => ({ url: `/inventory/materials/${id}/`, method: 'DELETE' }),
      invalidatesTags: ['Material'],
    }),
    getStockMovements: builder.query({
      query: (params) => ({ url: '/inventory/movements/', params }),
      providesTags: ['StockMovement'],
    }),
    getStockAdjustments: builder.query({
      query: (params) => ({ url: '/inventory/adjustments/', params }),
      providesTags: ['StockAdjustment'],
    }),
    createStockAdjustment: builder.mutation({
      query: (body) => ({ url: '/inventory/adjustments/', method: 'POST', body }),
      invalidatesTags: ['Material', 'StockMovement', 'StockAdjustment', 'Dashboard'],
    }),
    getLowStock: builder.query({
      query: () => '/inventory/low-stock/',
      providesTags: ['Material'],
    }),
    getStockValuation: builder.query({
      query: () => '/inventory/valuation/',
      providesTags: ['Material'],
    }),
  }),
});

export const {
  useGetMaterialCategoriesQuery,
  useCreateMaterialCategoryMutation,
  useGetMaterialsQuery,
  useCreateMaterialMutation,
  useUpdateMaterialMutation,
  useDeleteMaterialMutation,
  useGetStockMovementsQuery,
  useGetStockAdjustmentsQuery,
  useCreateStockAdjustmentMutation,
  useGetLowStockQuery,
  useGetStockValuationQuery,
} = inventoryApi;
