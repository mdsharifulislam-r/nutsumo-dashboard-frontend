import { baseApi } from "../../api/baseApi";
import type { ItemResponse, ListResponse } from "../operations/operationsApi";

export interface ReferralPerson {
  _id: string;
  name?: string;
  email?: string;
  image?: string;
  role?: string;
  referralCode?: string;
}

/** A user who joined through someone's referral link. */
export interface ReferralRecord {
  _id: string;
  name: string;
  email: string;
  image?: string;
  role: string;
  status?: string;
  verified?: boolean;
  referredBy: ReferralPerson | string | null;
  referredAt?: string;
  createdAt?: string;
}

export interface ReferralStats {
  totalReferrals: number;
  referralsThisMonth: number;
  customersReferred: number;
  professionalsReferred: number;
  activeReferrers: number;
  topReferrers: { user: ReferralPerson; count: number }[];
}

export const referralsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getReferrals: builder.query<
      ListResponse<ReferralRecord>,
      { page?: number; limit?: number; searchTerm?: string; role?: string; referrer?: string } | void
    >({
      query: (params) => ({
        url: "/referral/admin",
        params: {
          page: params?.page ?? 1,
          limit: params?.limit ?? 12,
          ...(params?.searchTerm ? { searchTerm: params.searchTerm } : {}),
          ...(params?.role ? { role: params.role } : {}),
          ...(params?.referrer ? { referrer: params.referrer } : {}),
        },
      }),
      providesTags: [{ type: "Referrals", id: "LIST" }],
    }),
    getReferralStats: builder.query<ItemResponse<ReferralStats>, void>({
      query: () => ({ url: "/referral/admin/stats" }),
      providesTags: [{ type: "Referrals", id: "STATS" }],
    }),
  }),
});

export const { useGetReferralsQuery, useGetReferralStatsQuery } = referralsApi;
