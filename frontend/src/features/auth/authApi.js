import { baseApi } from '../../services/api';

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation({
      query: (body) => ({ url: '/auth/login/', method: 'POST', body }),
    }),
    logout: builder.mutation({
      query: (body) => ({ url: '/auth/logout/', method: 'POST', body }),
    }),
    getMe: builder.query({
      query: () => '/auth/me/',
      providesTags: ['Auth'],
    }),
    updateProfile: builder.mutation({
      query: (body) => ({ url: '/auth/me/', method: 'PUT', body }),
      invalidatesTags: ['Auth'],
    }),
    changePassword: builder.mutation({
      query: (body) => ({ url: '/auth/change-password/', method: 'POST', body }),
    }),
    getRolesSummary: builder.query({
      query: () => '/auth/roles/',
    }),
    getUsers: builder.query({
      query: (params) => ({ url: '/auth/users/', params }),
      providesTags: ['Users'],
    }),
    createUser: builder.mutation({
      query: (body) => ({ url: '/auth/users/', method: 'POST', body }),
      invalidatesTags: ['Users', 'AuditLog'],
    }),
    updateUser: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/auth/users/${id}/`, method: 'PATCH', body }),
      invalidatesTags: ['Users', 'AuditLog'],
    }),
    deactivateUser: builder.mutation({
      query: (id) => ({ url: `/auth/users/${id}/`, method: 'DELETE' }),
      invalidatesTags: ['Users', 'AuditLog'],
    }),
  }),
});

export const {
  useLoginMutation,
  useLogoutMutation,
  useGetMeQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useGetRolesSummaryQuery,
  useGetUsersQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeactivateUserMutation,
} = authApi;
