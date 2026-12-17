import { baseApi } from "../../api/baseApi";
import type { ItemResponse, NamedRef, PageMeta } from "../operations/operationsApi";

export type RecurringFrequency = "ONCE" | "DAILY" | "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "CUSTOM";
export type RecurringPlanStatus = "PENDING_PRO" | "ACTIVE" | "PAUSED" | "CANCELLED" | "DECLINED" | "ENDED";

export const PLAN_STATUS_META: Record<RecurringPlanStatus, { label: string; color: string; help: string }> = {
  PENDING_PRO: { label: "Waiting for pro", color: "gold", help: "The pro hasn't accepted the plan yet" },
  ACTIVE: { label: "Active", color: "green", help: "Visits are booked automatically" },
  PAUSED: { label: "Paused", color: "blue", help: "Paused by the customer, no visits are booked" },
  CANCELLED: { label: "Cancelled", color: "red", help: "Stopped by the customer, the pro or an admin" },
  DECLINED: { label: "Declined", color: "default", help: "The pro said no" },
  ENDED: { label: "Ended", color: "default", help: "Reached its end date or was a one-off" },
};

export const FREQUENCY_LABEL: Record<RecurringFrequency, string> = {
  ONCE: "One-off",
  DAILY: "Daily",
  WEEKLY: "Weekly",
  BIWEEKLY: "Every 2 weeks",
  MONTHLY: "Monthly",
  CUSTOM: "Custom",
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function scheduleText(plan: Pick<RecurringPlanRecord, "frequency" | "intervalDays" | "daysOfWeek">) {
  if (plan.frequency === "CUSTOM") return `Every ${plan.intervalDays || 7} days`;
  const label = FREQUENCY_LABEL[plan.frequency] ?? plan.frequency;
  const days = (plan.daysOfWeek ?? []).slice().sort().map((d) => WEEKDAYS[d]).filter(Boolean);
  if ((plan.frequency === "WEEKLY" || plan.frequency === "BIWEEKLY") && days.length) {
    return `${label} · ${days.join(", ")}`;
  }
  return label;
}

export interface PlanBookingRef {
  _id: string;
  bookingNumber?: string;
  status?: string;
  paymentStatus?: string;
  scheduledFor?: string;
  occurrenceNumber?: number;
}

export interface RecurringPlanRecord {
  _id: string;
  title: string;
  description?: string;
  location?: string;
  customServiceName?: string;
  customer?: NamedRef & { phone?: string };
  artisan?: NamedRef & { phone?: string };
  category?: NamedRef | string | null;
  service?: NamedRef | string | null;
  amount: number;
  rateType?: string;
  frequency: RecurringFrequency;
  intervalDays?: number | null;
  daysOfWeek?: number[];
  startDate: string;
  endDate?: string | null;
  nextRunAt?: string | null;
  status: RecurringPlanStatus;
  autoPay: boolean;
  occurrences: number;
  lastBooking?: PlanBookingRef | string | null;
  originBooking?: string | null;
  originJob?: string | null;
  notes?: string;
  respondedAt?: string | null;
  declineReason?: string;
  pausedAt?: string | null;
  cancelledAt?: string | null;
  cancelledBy?: (NamedRef & { role?: string }) | string | null;
  cancelReason?: string;
  lastPaymentError?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RecurringVisit {
  _id: string;
  bookingNumber?: string;
  status: string;
  paymentStatus?: string;
  payoutStatus?: string;
  paymentSource?: "CHECKOUT" | "AUTO";
  scheduledFor?: string;
  occurrenceNumber?: number;
  totalAmount?: number;
  amountPayable?: number | null;
  platformServiceFeeAmount?: number;
  artisanPayoutAmount?: number;
  paidAt?: string;
  createdAt?: string;
  job?: NamedRef | string;
}

export interface SavedCard {
  brand?: string;
  last4?: string;
  expMonth?: number;
  expYear?: number;
}

export interface RecurringPlanDetail extends RecurringPlanRecord {
  visits: RecurringVisit[];
  savedCard?: SavedCard | null;
}

export interface RecurringSummary {
  total: number;
  byStatus: Partial<Record<RecurringPlanStatus, number>>;
  paidVisits: number;
  autoPaidVisits: number;
  collected: number;
  platformFees: number;
  paymentIssues: number;
}

export interface RecurringListResponse {
  success: boolean;
  message: string;
  data: { plans: RecurringPlanRecord[]; summary: RecurringSummary };
  pagination?: PageMeta;
}

export interface RecurringListParams {
  page?: number;
  limit?: number;
  searchTerm?: string;
  status?: string;
  frequency?: string;
  autoPay?: "true" | "false";
  paymentIssue?: boolean;
}

export const recurringApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRecurringPlans: builder.query<RecurringListResponse, RecurringListParams | void>({
      query: (params) => ({
        url: "/recurring/admin/all",
        params: {
          page: params?.page ?? 1,
          limit: params?.limit ?? 12,
          ...(params?.searchTerm ? { searchTerm: params.searchTerm } : {}),
          ...(params?.status ? { status: params.status } : {}),
          ...(params?.frequency ? { frequency: params.frequency } : {}),
          ...(params?.autoPay ? { autoPay: params.autoPay } : {}),
          ...(params?.paymentIssue ? { paymentIssue: "true" } : {}),
        },
      }),
      providesTags: [{ type: "Recurring", id: "LIST" }],
    }),
    getRecurringPlan: builder.query<ItemResponse<RecurringPlanDetail>, string>({
      query: (id) => ({ url: `/recurring/admin/${id}` }),
      providesTags: (_r, _e, id) => [{ type: "Recurring", id }],
    }),
    cancelRecurringPlan: builder.mutation<ItemResponse<RecurringPlanRecord>, { id: string; reason: string }>({
      query: ({ id, reason }) => ({
        url: `/recurring/admin/${id}/cancel`,
        method: "PATCH",
        body: { reason },
      }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: "Recurring", id: "LIST" },
        { type: "Recurring", id },
        { type: "Bookings", id: "LIST" },
      ],
    }),
  }),
});

export const { useGetRecurringPlansQuery, useGetRecurringPlanQuery, useCancelRecurringPlanMutation } = recurringApi;
