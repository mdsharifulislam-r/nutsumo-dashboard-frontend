import { baseApi } from "../../api/baseApi";
import type { ItemResponse, ListResponse } from "../operations/operationsApi";
import type { RewardSettings } from "../settings/settingsApi";

export type RewardTier = "BRONZE" | "SILVER" | "GOLD";
export type RewardTxType = "EARN" | "BONUS" | "REDEEM" | "RELEASE" | "REVERSE" | "ADJUST";

export const TIER_META: Record<RewardTier, { label: string; color: string }> = {
  BRONZE: { label: "Bronze", color: "orange" },
  SILVER: { label: "Silver", color: "default" },
  GOLD: { label: "Gold", color: "gold" },
};

export const TX_TYPE_META: Record<RewardTxType, { label: string; color: string; help: string }> = {
  EARN: { label: "Earned", color: "green", help: "Points from a completed, paid-out job" },
  BONUS: { label: "Bonus", color: "magenta", help: "Welcome or promotional bonus" },
  REDEEM: { label: "Spent", color: "blue", help: "Points used as a checkout discount" },
  RELEASE: { label: "Returned", color: "cyan", help: "Held points given back (checkout changed or refunded)" },
  REVERSE: { label: "Reversed", color: "red", help: "Earned points taken back after a refund" },
  ADJUST: { label: "Adjusted", color: "purple", help: "Manual change by an admin" },
};

export interface RewardPerson {
  _id: string;
  name?: string;
  email?: string;
  image?: string;
}

export interface RewardOverview {
  members: number;
  outstandingPoints: number;
  outstandingValue: number;
  lifetimePoints: number;
  redeemedPoints: number;
  redeemedValue: number;
  byType: Partial<Record<RewardTxType, { points: number; count: number }>>;
  tiers: Record<RewardTier, number>;
  settings: RewardSettings;
}

export interface RewardAccount {
  _id: string;
  user?: RewardPerson | null;
  points: number;
  lifetimePoints: number;
  redeemedPoints: number;
  tier: RewardTier;
  pointsValue: number;
  createdAt?: string;
}

export interface RewardTransaction {
  _id: string;
  type: RewardTxType;
  /** Signed: positive adds points, negative spends or removes them. */
  points: number;
  balanceAfter: number;
  booking?: { _id: string; bookingNumber?: string } | null;
  description?: string;
  createdAt: string;
}

type ListParams = { page?: number; limit?: number; searchTerm?: string };

/** Drops empty values so they are not sent as query params. */
const clean = (params: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));

const OVERVIEW = { type: "Rewards" as const, id: "OVERVIEW" };
const ACCOUNTS = { type: "Rewards" as const, id: "LIST" };
const HISTORY = { type: "Rewards" as const, id: "HISTORY" };

export const rewardsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRewardOverview: builder.query<ItemResponse<RewardOverview>, void>({
      query: () => ({ url: "/rewards/admin/overview" }),
      providesTags: [OVERVIEW],
    }),
    getRewardAccounts: builder.query<ListResponse<RewardAccount>, ListParams>({
      query: ({ page = 1, limit = 12, ...rest }) => ({
        url: "/rewards/admin/accounts",
        params: clean({ page, limit, ...rest }),
      }),
      providesTags: [ACCOUNTS],
    }),
    getRewardHistory: builder.query<ListResponse<RewardTransaction>, { userId: string; page?: number; limit?: number }>({
      query: ({ userId, page = 1, limit = 10 }) => ({
        url: `/rewards/admin/accounts/${userId}/history`,
        params: { page, limit },
      }),
      providesTags: [HISTORY],
    }),
    adjustRewardPoints: builder.mutation<ItemResponse<unknown>, { userId: string; points: number; reason: string }>({
      query: ({ userId, ...body }) => ({ url: `/rewards/admin/accounts/${userId}/adjust`, method: "POST", body }),
      invalidatesTags: [OVERVIEW, ACCOUNTS, HISTORY],
    }),
  }),
});

export const {
  useGetRewardOverviewQuery,
  useGetRewardAccountsQuery,
  useGetRewardHistoryQuery,
  useAdjustRewardPointsMutation,
} = rewardsApi;
