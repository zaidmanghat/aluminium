import { baseApi } from '../../services/api';

export const workersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getWorkers: builder.query({
      query: (params) => ({ url: '/workers/', params }),
      providesTags: ['Worker'],
    }),
    createWorker: builder.mutation({
      query: (body) => ({ url: '/workers/', method: 'POST', body }),
      invalidatesTags: ['Worker'],
    }),
    getAttendance: builder.query({
      query: (params) => ({ url: '/workers/attendance/', params }),
      providesTags: ['Attendance'],
    }),
    markAttendance: builder.mutation({
      query: (body) => ({ url: '/workers/attendance/', method: 'POST', body }),
      invalidatesTags: ['Attendance'],
    }),
    getWorkerAdvances: builder.query({
      query: (params) => ({ url: '/workers/advances/', params }),
      providesTags: ['WorkerAdvance'],
    }),
    createWorkerAdvance: builder.mutation({
      query: (body) => ({ url: '/workers/advances/', method: 'POST', body }),
      invalidatesTags: ['WorkerAdvance', 'Worker', 'Account', 'AccountTransaction'],
    }),
    getSalarySheets: builder.query({
      query: (params) => ({ url: '/workers/salaries/', params }),
      providesTags: ['SalarySheet'],
    }),
    generateSalarySheets: builder.mutation({
      query: (body) => ({ url: '/workers/salaries/generate/', method: 'POST', body }),
      invalidatesTags: ['SalarySheet'],
    }),
    approveSalarySheet: builder.mutation({
      query: (id) => ({ url: `/workers/salaries/${id}/approve/`, method: 'POST' }),
      invalidatesTags: ['SalarySheet'],
    }),
    paySalarySheet: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/workers/salaries/${id}/pay/`, method: 'POST', body }),
      invalidatesTags: ['SalarySheet', 'Worker', 'WorkerAdvance', 'Expense', 'Account', 'AccountTransaction', 'Dashboard'],
    }),
  }),
});

export const {
  useGetWorkersQuery,
  useCreateWorkerMutation,
  useGetAttendanceQuery,
  useMarkAttendanceMutation,
  useGetWorkerAdvancesQuery,
  useCreateWorkerAdvanceMutation,
  useGetSalarySheetsQuery,
  useGenerateSalarySheetsMutation,
  useApproveSalarySheetMutation,
  usePaySalarySheetMutation,
} = workersApi;
