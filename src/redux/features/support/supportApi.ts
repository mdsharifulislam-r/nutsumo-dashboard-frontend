import { baseApi } from "../../api/baseApi";
import type { ItemResponse, NamedRef, PageMeta } from "../operations/operationsApi";

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
export type TicketPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
export type TicketCategory = "REFUND" | "DISPUTE" | "PAYMENT" | "ACCOUNT" | "JOB" | "OTHER";

export interface TicketNote {
  _id: string;
  author?: NamedRef | string | null;
  message: string;
  internal: boolean;
  createdAt: string;
}

export interface SupportTicket {
  _id: string;
  reference: string;
  user?: (NamedRef & { role?: string }) | string | null;
  email: string;
  name?: string;
  category: TicketCategory;
  subject: string;
  description: string;
  booking?: {
    _id: string;
    bookingNumber?: string;
    status?: string;
    paymentStatus?: string;
    totalAmount?: number;
    disputeStatus?: string;
  } | string | null;
  status: TicketStatus;
  priority: TicketPriority;
  assignedTo?: NamedRef | string | null;
  notes?: TicketNote[];
  resolvedAt?: string | null;
  source?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface TicketListResponse {
  success: boolean;
  message: string;
  data: { tickets: SupportTicket[]; counts: Record<TicketStatus, number> };
  pagination?: PageMeta;
}

export interface TicketUpdate {
  status?: TicketStatus;
  priority?: TicketPriority;
  assignToMe?: boolean;
  /** Internal note, visible only to admins. */
  note?: string;
  /** Message emailed to the requester (and sent as a notification). */
  reply?: string;
}

export const supportApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTickets: builder.query<
      TicketListResponse,
      {
        page?: number;
        limit?: number;
        status?: TicketStatus;
        category?: TicketCategory;
        priority?: TicketPriority;
        searchTerm?: string;
      } | void
    >({
      query: (params) => ({
        url: "/assistant/tickets",
        params: {
          page: params?.page ?? 1,
          limit: params?.limit ?? 12,
          ...(params?.status ? { status: params.status } : {}),
          ...(params?.category ? { category: params.category } : {}),
          ...(params?.priority ? { priority: params.priority } : {}),
          ...(params?.searchTerm ? { searchTerm: params.searchTerm } : {}),
        },
      }),
      providesTags: [{ type: "Tickets", id: "LIST" }],
    }),
    getTicket: builder.query<ItemResponse<SupportTicket>, string>({
      query: (id) => ({ url: `/assistant/tickets/${id}` }),
      providesTags: (_r, _e, id) => [{ type: "Tickets", id }],
    }),
    updateTicket: builder.mutation<ItemResponse<SupportTicket>, { id: string } & TicketUpdate>({
      query: ({ id, ...body }) => ({ url: `/assistant/tickets/${id}`, method: "PATCH", body }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: "Tickets", id: "LIST" },
        { type: "Tickets", id },
      ],
    }),
  }),
});

export const { useGetTicketsQuery, useGetTicketQuery, useUpdateTicketMutation } = supportApi;
