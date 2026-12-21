import { baseApi } from "../../api/baseApi";

export interface SupportChatUser {
  _id: string;
  name?: string;
  email?: string;
  image?: string;
  role?: "USER" | "ARTISAN" | string;
  phone?: string;
  status?: string;
}

/** A conversation between the Nutsumo team and one customer or worker. */
export interface SupportConversation {
  _id: string;
  user?: SupportChatUser | null;
  lastMessage?: string;
  lastMessageAt?: string;
  /** Whether the last message was sent by staff. */
  lastFromTeam?: boolean;
  /** Messages from the person the team has not read yet. */
  unreadCount: number;
  createdAt: string;
}

export interface SupportMessage {
  _id: string;
  conversation: string;
  sender?: { _id: string; name?: string; image?: string; role?: string } | null;
  text?: string;
  images?: string[];
  /** true = sent by a staff member, false = the customer or worker. */
  fromTeam: boolean;
  readBy?: string[];
  createdAt: string;
}

export interface SupportConversationsParams {
  search?: string;
  unread?: boolean;
  page?: number;
  limit?: number;
}

export interface SupportMessagesParams {
  id: string;
  before?: string;
  limit?: number;
}

export interface SendSupportMessagePayload {
  id: string;
  text?: string;
  images?: File[];
}

export const supportChatApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSupportConversations: builder.query<
      {
        success: boolean;
        data: SupportConversation[];
        pagination?: { page: number; limit: number; total: number; totalPage: number };
      },
      SupportConversationsParams
    >({
      query: ({ search, unread, page, limit }) => ({
        url: "/chat/admin/conversations",
        method: "GET",
        params: {
          ...(search?.trim() ? { search: search.trim() } : {}),
          ...(unread ? { unread: true } : {}),
          page,
          limit,
        },
      }),
      providesTags: [{ type: "SupportChat", id: "LIST" }],
    }),

    openSupportConversation: builder.mutation<{ success: boolean; data: SupportConversation }, { userId: string }>({
      query: (body) => ({ url: "/chat/admin/conversations", method: "POST", body }),
      invalidatesTags: [{ type: "SupportChat", id: "LIST" }],
    }),

    getSupportConversation: builder.query<{ success: boolean; data: SupportConversation }, string>({
      query: (id) => ({ url: `/chat/admin/conversations/${id}`, method: "GET" }),
      providesTags: (_res, _err, id) => [{ type: "SupportChat", id }],
    }),

    getSupportMessages: builder.query<
      { success: boolean; data: { messages: SupportMessage[]; hasMore: boolean } },
      SupportMessagesParams
    >({
      query: ({ id, before, limit = 40 }) => ({
        url: `/chat/admin/conversations/${id}/messages`,
        method: "GET",
        params: { limit, ...(before ? { before } : {}) },
      }),
      providesTags: (_res, _err, { id }) => [{ type: "SupportChat", id: `MESSAGES-${id}` }],
    }),

    sendSupportMessage: builder.mutation<{ success: boolean; data: SupportMessage }, SendSupportMessagePayload>({
      query: ({ id, text, images }) => {
        if (images?.length) {
          const form = new FormData();
          if (text) form.append("text", text);
          images.forEach((file) => form.append("images", file));
          return { url: `/chat/admin/conversations/${id}/messages`, method: "POST", body: form };
        }
        return { url: `/chat/admin/conversations/${id}/messages`, method: "POST", body: { text } };
      },
      invalidatesTags: (_res, _err, { id }) => [
        { type: "SupportChat", id: `MESSAGES-${id}` },
        { type: "SupportChat", id: "LIST" },
      ],
    }),

    markSupportConversationRead: builder.mutation<{ success: boolean }, string>({
      query: (id) => ({ url: `/chat/admin/conversations/${id}/read`, method: "PATCH" }),
      invalidatesTags: [
        { type: "SupportChat", id: "LIST" },
        { type: "SupportChat", id: "UNREAD" },
      ],
    }),

    /** Customers and workers to start a chat with (works without People access). */
    searchSupportPeople: builder.query<{ success: boolean; data: SupportChatUser[] }, { search: string; limit?: number }>({
      query: (params) => ({ url: "/chat/admin/people", method: "GET", params }),
    }),

    getSupportUnreadCount: builder.query<{ success: boolean; data: { total: number; conversations: number } }, void>({
      query: () => ({ url: "/chat/admin/unread-count", method: "GET" }),
      providesTags: [{ type: "SupportChat", id: "UNREAD" }],
    }),
  }),
});

export const {
  useSearchSupportPeopleQuery,
  useGetSupportConversationsQuery,
  useOpenSupportConversationMutation,
  useGetSupportConversationQuery,
  useGetSupportMessagesQuery,
  useLazyGetSupportMessagesQuery,
  useSendSupportMessageMutation,
  useMarkSupportConversationReadMutation,
  useGetSupportUnreadCountQuery,
} = supportChatApi;
