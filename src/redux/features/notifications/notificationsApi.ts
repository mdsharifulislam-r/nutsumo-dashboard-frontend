import { baseApi } from "../../api/baseApi";

export interface AppNotification {
  _id: string;
  title: string;
  message?: string;
  path?: string;
  refId?: string;
  type?: string;
  seen?: boolean;
  createdAt: string;
  sender?: { _id: string; name?: string; email?: string; image?: string } | string | null;
}

interface NotificationsResponse {
  success: boolean;
  message: string;
  data: { unreadCount: number; data: AppNotification[] };
  pagination?: { total: number; page: number; limit: number; totalPage?: number; totalPages?: number };
}

export const notificationsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** The signed-in admin's own notifications, newest first, with the unread count. */
    getNotifications: builder.query<NotificationsResponse, { limit?: number } | void>({
      query: (params) => ({
        url: "/notification",
        params: { page: 1, limit: params?.limit ?? 20, sort: "-createdAt" },
      }),
      providesTags: [{ type: "Notifications", id: "LIST" }],
    }),
    markNotificationRead: builder.mutation<unknown, string>({
      query: (id) => ({ url: `/notification/${id}`, method: "PATCH" }),
      invalidatesTags: [{ type: "Notifications", id: "LIST" }],
    }),
    markAllNotificationsRead: builder.mutation<unknown, void>({
      query: () => ({ url: "/notification", method: "PATCH" }),
      invalidatesTags: [{ type: "Notifications", id: "LIST" }],
    }),
  }),
});

export const {
  useGetNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
} = notificationsApi;
