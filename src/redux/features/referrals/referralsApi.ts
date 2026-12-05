import { baseApi } from "../../api/baseApi";
import type { ItemResponse, ListResponse } from "../operations/operationsApi";

export type MemberRole = "USER" | "ARTISAN";

export interface ReferralPerson {
  _id: string;
  name?: string;
  email?: string;
  image?: string;
  role?: string;
  referralCode?: string;
  phone?: string;
}

export type ReferralStatus = "REGISTERED" | "QUALIFIED" | "REJECTED";
export type EarningStatus = "PENDING" | "UNDER_REVIEW" | "AVAILABLE" | "REJECTED" | "REVERSED";
export type EarningKind = "REFERRER_REWARD" | "WELCOME_REWARD" | "MILESTONE_BONUS" | "CAMPAIGN_BONUS";
export type WithdrawalStatus = "REQUESTED" | "PAID" | "REJECTED";
export type WithdrawalMethod = "MOMO" | "BANK" | "NUTSUMO_BALANCE";
export type CampaignType = "MILESTONE" | "PROMOTION";
export type CampaignAudience = "ALL" | "USER" | "ARTISAN";

export const FRAUD_FLAG_LABELS: Record<string, string> = {
  SAME_DEVICE_AS_REFERRER: "Same device as referrer",
  SAME_IP_AS_REFERRER: "Same IP as referrer",
  SAME_PHONE_AS_REFERRER: "Same phone as referrer",
  DEVICE_SHARED_WITH_OTHER_ACCOUNTS: "Device used by other accounts",
  JOB_WITH_REFERRER: "First job was with the referrer",
  MONTHLY_LIMIT_REACHED: "Over monthly referral limit",
};

export interface ReferralStats {
  totalReferrals: number;
  referralsThisMonth: number;
  customersReferred: number;
  jobSeekersReferred: number;
  registered: number;
  qualified: number;
  rejected: number;
  flagged: number;
  invitesSent: number;
  conversionRate: number;
  activeReferrers: number;
  rewards: {
    issued: number;
    pending: number;
    underReview: { count: number; amount: number };
    rejected: number;
    reversed: number;
    withdrawalsRequested: { count: number; amount: number };
    withdrawalsPaid: number;
  };
  topReferrers: {
    user: ReferralPerson;
    registrations: number;
    qualified: number;
    earned: number;
  }[];
}

export interface AdminReferral {
  _id: string;
  referrer?: ReferralPerson | null;
  referredUser?:
    | (ReferralPerson & {
        status?: string;
        verified?: boolean;
        identityStatus?: string;
        createdAt?: string;
      })
    | null;
  referrerRole: MemberRole;
  referredRole: MemberRole;
  status: ReferralStatus;
  flags: string[];
  signupIp?: string | null;
  signupDeviceId?: string | null;
  qualifiedAt?: string | null;
  qualifyingBooking?: { _id: string; bookingNumber?: string; totalAmount?: number } | null;
  platformFeeAmount?: number | null;
  rejectionReason?: string | null;
  updatedBy?: { _id: string; name?: string } | null;
  createdAt: string;
}

export interface AdminEarning {
  _id: string;
  kind: EarningKind;
  amount: number;
  percent?: number | null;
  platformFeeAmount?: number | null;
  status: EarningStatus;
  availableAt?: string | null;
  releasedAt?: string | null;
  reviewNote?: string | null;
  description?: string | null;
  createdAt: string;
  user?: ReferralPerson | null;
  flags?: string[];
  referral?: {
    _id: string;
    referrer?: ReferralPerson | null;
    referredUser?: ReferralPerson | null;
    status?: ReferralStatus;
    flags?: string[];
    signupIp?: string | null;
  } | null;
  campaign?: { _id: string; title?: string; type?: CampaignType } | null;
  booking?: { _id: string; bookingNumber?: string; totalAmount?: number } | null;
  reviewedBy?: { _id: string; name?: string } | null;
  reviewedAt?: string | null;
}

export interface WithdrawalDestination {
  accountName?: string;
  bankName?: string;
  accountNumber?: string;
  momoNetwork?: "MTN" | "VODAFONE" | "AIRTELTIGO";
  momoNumber?: string;
}

export interface AdminReferralWithdrawal {
  _id: string;
  amount: number;
  method: WithdrawalMethod;
  destination?: WithdrawalDestination | null;
  status: WithdrawalStatus;
  reference?: string | null;
  note?: string | null;
  processedAt?: string | null;
  createdAt: string;
  user?: ReferralPerson | null;
  processedBy?: { _id: string; name?: string } | null;
}

export interface ReferralCampaign {
  _id: string;
  title: string;
  description?: string;
  type: CampaignType;
  threshold?: number;
  bonusAmount: number;
  audience: CampaignAudience;
  startsAt?: string | null;
  endsAt?: string | null;
  active: boolean;
  bonusesIssued?: number;
  amountIssued?: number;
  createdAt?: string;
}

export interface CampaignInput {
  title: string;
  description?: string;
  type: CampaignType;
  threshold?: number;
  bonusAmount: number;
  audience?: CampaignAudience;
  startsAt?: string | null;
  endsAt?: string | null;
  active?: boolean;
}

type ListParams = { page?: number; limit?: number; searchTerm?: string };

/** Drops empty values so they are not sent as query params. */
const clean = (params: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== false),
  );

const STATS = { type: "Referrals" as const, id: "STATS" };
const REFERRALS = { type: "Referrals" as const, id: "LIST" };
const EARNINGS = { type: "ReferralRewards" as const, id: "LIST" };
const WITHDRAWALS = { type: "ReferralWithdrawals" as const, id: "LIST" };
const CAMPAIGNS = { type: "ReferralCampaigns" as const, id: "LIST" };

export const referralsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getReferralStats: builder.query<ItemResponse<ReferralStats>, void>({
      query: () => ({ url: "/referral/admin/stats" }),
      providesTags: [STATS],
    }),

    getAdminReferrals: builder.query<
      ListResponse<AdminReferral>,
      ListParams & { role?: MemberRole; status?: ReferralStatus; flagged?: boolean; referrer?: string }
    >({
      query: ({ page = 1, limit = 12, flagged, ...rest }) => ({
        url: "/referral/admin/referrals",
        params: clean({ page, limit, ...rest, flagged: flagged ? "true" : undefined }),
      }),
      providesTags: [REFERRALS],
    }),
    updateAdminReferral: builder.mutation<
      ItemResponse<AdminReferral>,
      { id: string; action: "REJECT" | "RESTORE" | "CLEAR_FLAGS"; note?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/referral/admin/referrals/${id}`, method: "PATCH", body }),
      invalidatesTags: [REFERRALS, EARNINGS, STATS],
    }),

    getAdminEarnings: builder.query<
      ListResponse<AdminEarning>,
      ListParams & { status?: EarningStatus; kind?: EarningKind; flagged?: boolean; user?: string }
    >({
      query: ({ page = 1, limit = 12, flagged, ...rest }) => ({
        url: "/referral/admin/earnings",
        params: clean({ page, limit, ...rest, flagged: flagged ? "true" : undefined }),
      }),
      providesTags: [EARNINGS],
    }),
    updateAdminEarning: builder.mutation<
      ItemResponse<AdminEarning>,
      { id: string; action: "APPROVE" | "REJECT" | "REVIEW" | "REVERSE"; note?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/referral/admin/earnings/${id}`, method: "PATCH", body }),
      invalidatesTags: [EARNINGS, STATS],
    }),

    getAdminReferralWithdrawals: builder.query<
      ListResponse<AdminReferralWithdrawal>,
      ListParams & { status?: WithdrawalStatus }
    >({
      query: ({ page = 1, limit = 12, ...rest }) => ({
        url: "/referral/admin/withdrawals",
        params: clean({ page, limit, ...rest }),
      }),
      providesTags: [WITHDRAWALS],
    }),
    updateAdminReferralWithdrawal: builder.mutation<
      ItemResponse<AdminReferralWithdrawal>,
      { id: string; action: "PAID" | "REJECT"; reference?: string; note?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/referral/admin/withdrawals/${id}`, method: "PATCH", body }),
      invalidatesTags: [WITHDRAWALS, STATS],
    }),

    getReferralCampaigns: builder.query<ItemResponse<ReferralCampaign[]>, void>({
      query: () => ({ url: "/referral/admin/campaigns" }),
      providesTags: [CAMPAIGNS],
    }),
    createReferralCampaign: builder.mutation<ItemResponse<ReferralCampaign>, CampaignInput>({
      query: (body) => ({ url: "/referral/admin/campaigns", method: "POST", body }),
      invalidatesTags: [CAMPAIGNS],
    }),
    updateReferralCampaign: builder.mutation<
      ItemResponse<ReferralCampaign>,
      { id: string } & Partial<CampaignInput>
    >({
      query: ({ id, ...body }) => ({ url: `/referral/admin/campaigns/${id}`, method: "PATCH", body }),
      invalidatesTags: [CAMPAIGNS],
    }),
    deleteReferralCampaign: builder.mutation<ItemResponse<unknown>, string>({
      query: (id) => ({ url: `/referral/admin/campaigns/${id}`, method: "DELETE" }),
      invalidatesTags: [CAMPAIGNS],
    }),
  }),
});

export const {
  useGetReferralStatsQuery,
  useGetAdminReferralsQuery,
  useUpdateAdminReferralMutation,
  useGetAdminEarningsQuery,
  useUpdateAdminEarningMutation,
  useGetAdminReferralWithdrawalsQuery,
  useUpdateAdminReferralWithdrawalMutation,
  useGetReferralCampaignsQuery,
  useCreateReferralCampaignMutation,
  useUpdateReferralCampaignMutation,
  useDeleteReferralCampaignMutation,
} = referralsApi;
