import { baseApi } from "../../api/baseApi";
import type { ItemResponse, NamedRef } from "../operations/operationsApi";

/**
 * Nutsumo no longer charges taxes: the server always returns nhilRate and
 * getFundRate as 0 and ignores them on update. Only the platform fee is set here.
 */
export interface FeeSettings {
  nhilRate?: number;
  getFundRate?: number;
  platformFeeRate: number;
}

/** Referral programme: rewards are a share of the platform fee on the referred user's first qualifying job. */
export interface ReferralRewardSettings {
  enabled: boolean;
  /** % of the platform fee paid to the person who shared the link. */
  referrerRewardPercent: number;
  /** % of the platform fee paid to the new user (welcome reward). */
  refereeRewardPercent: number;
  /** Cap on referrer + referee; the server rejects anything above 20. */
  maxCombinedPercent: number;
  /** Refund/dispute window before a reward becomes available (whole days, 0–365). */
  holdDays: number;
  autoApprove: boolean;
  requireVerification: boolean;
  minimumJobAmount: number;
  minimumWithdrawal: number;
  /** Rewarded referrals per referrer per month; 0 = no limit. */
  monthlyReferralLimit: number;
}

/** Nutsumo Rewards: customer loyalty points, spent as a Nutsumo-funded checkout discount. */
export interface RewardSettings {
  enabled: boolean;
  /** Points earned per GH₵1 of job value (before the tier multiplier). */
  pointsPerCedi: number;
  /** GH₵ value of one point when spent. */
  pointValue: number;
  /** Fewest points that can be spent at once (whole number). */
  minRedeemPoints: number;
  /** Largest share of a booking that points can pay for, 0–100. */
  maxRedeemPercent: number;
  /** One-off points the first time an account is opened (whole number). */
  welcomeBonusPoints: number;
  /** Lifetime points needed for Silver / Gold (gold must be higher). */
  silverThreshold: number;
  goldThreshold: number;
  /** Earning multipliers, 1–10 (gold at least silver). */
  silverMultiplier: number;
  goldMultiplier: number;
}

export interface PayoutSettings {
  minimumWithdrawal: number;
  maximumWithdrawal: number;
  withdrawalFeeFlat: number;
  withdrawalFeeRate: number;
}

export interface PaymentSettings {
  checkoutCurrency: "usd" | "ghs";
  /** Admin switch: offer Stripe card checkout. */
  stripeEnabled: boolean;
  /** Admin switch: offer Paystack (mobile money + card) checkout and payouts. */
  paystackEnabled: boolean;
}

/** Read-only: whether the server has the gateway's secret key set. */
export interface PaymentGatewayStatus {
  stripeConfigured?: boolean;
  paystackConfigured?: boolean;
}

export type SettingsUpdate = {
  fees?: Partial<FeeSettings>;
  referral?: Partial<ReferralRewardSettings>;
  payouts?: Partial<PayoutSettings>;
  payments?: Partial<PaymentSettings>;
  rewards?: Partial<RewardSettings>;
};

export interface SettingsChange {
  changedBy?: NamedRef | string | null;
  changedAt: string;
  changes: Record<string, { from: unknown; to: unknown }>;
}

export interface PlatformSettings {
  _id: string;
  fees: FeeSettings;
  referral: ReferralRewardSettings;
  payouts: PayoutSettings;
  payments: PaymentSettings & PaymentGatewayStatus;
  rewards?: RewardSettings;
  updatedBy?: NamedRef | string | null;
  updatedAt?: string;
  changeLog?: SettingsChange[];
}

export const settingsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSettings: builder.query<ItemResponse<PlatformSettings>, void>({
      query: () => ({ url: "/settings" }),
      providesTags: [{ type: "Settings", id: "GLOBAL" }],
    }),
    updateSettings: builder.mutation<
      ItemResponse<PlatformSettings>,
      SettingsUpdate
    >({
      query: (body) => ({ url: "/settings", method: "PATCH", body }),
      // Rewards overview and accounts carry values derived from the reward settings.
      invalidatesTags: [{ type: "Settings", id: "GLOBAL" }, { type: "Rewards", id: "OVERVIEW" }, { type: "Rewards", id: "LIST" }],
    }),
  }),
});

export const { useGetSettingsQuery, useUpdateSettingsMutation } = settingsApi;
