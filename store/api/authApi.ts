import type { ApiSuccessResponse } from '@/lib/api/response';
import type { UserAvailability } from '@/models/User';
import { baseApi } from '@/store/api/baseApi';

export interface UserProfileDto {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  jobTitle?: string;
  timezone: string;
  emailVerifiedAt: string | null;
  status: string;
  availability: UserAvailability;
  availabilityMessage?: string;
  lastActiveAt: string | null;
  lastWorkspaceId: string | null;
  hasPassword: boolean;
  oauthProviders: string[];
  createdAt: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  organizationName?: string;
  workspaceName?: string;
}

export interface RegisterResponse {
  user: { id: string; name: string; email: string };
  organization: { id: string; name: string; slug: string };
  workspace: { id: string; name: string; slug: string };
}

export interface UpdateProfileRequest {
  name?: string;
  avatarUrl?: string;
  jobTitle?: string;
  timezone?: string;
  availability?: UserAvailability;
  availabilityMessage?: string;
}

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAuthProviders: builder.query<{ google: boolean }, void>({
      query: () => '/auth/oauth-providers',
      transformResponse: (res: ApiSuccessResponse<{ google: boolean }>) => res.data,
    }),
    register: builder.mutation<RegisterResponse, RegisterRequest>({
      query: (body) => ({
        url: '/auth/register',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<RegisterResponse>) => res.data,
    }),
    getCurrentUser: builder.query<UserProfileDto, void>({
      query: () => '/users/me',
      transformResponse: (res: ApiSuccessResponse<UserProfileDto>) => res.data,
      providesTags: ['User'],
    }),
    updateProfile: builder.mutation<UserProfileDto, UpdateProfileRequest>({
      query: (body) => ({
        url: '/users/me',
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<UserProfileDto>) => res.data,
      invalidatesTags: ['User'],
    }),
    changePassword: builder.mutation<
      { changed: boolean },
      { currentPassword: string; newPassword: string }
    >({
      query: (body) => ({
        url: '/users/me/change-password',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<{ changed: boolean }>) => res.data,
    }),
    deactivateAccount: builder.mutation<
      { deactivated: boolean },
      { password?: string; confirmation: 'DEACTIVATE' }
    >({
      query: (body) => ({
        url: '/users/me/deactivate',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<{ deactivated: boolean }>) => res.data,
    }),
    deleteAccount: builder.mutation<
      { deleted: boolean },
      { password?: string; confirmation: 'DELETE' }
    >({
      query: (body) => ({
        url: '/users/me',
        method: 'DELETE',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<{ deleted: boolean }>) => res.data,
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetAuthProvidersQuery,
  useRegisterMutation,
  useGetCurrentUserQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useDeactivateAccountMutation,
  useDeleteAccountMutation,
} = authApi;
