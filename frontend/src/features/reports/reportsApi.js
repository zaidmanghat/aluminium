import { baseApi } from '../../services/api';

export const reportsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDashboard: builder.query({
      query: (params) => ({ url: '/reports/dashboard/', params }),
      providesTags: ['Dashboard'],
    }),
    getReport: builder.query({
      query: ({ reportType, ...params }) => ({ url: `/reports/${reportType}/`, params }),
      providesTags: ['Report'],
    }),
  }),
});

export const { useGetDashboardQuery, useGetReportQuery } = reportsApi;
