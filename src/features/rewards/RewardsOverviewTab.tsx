import { Award, Coins, Gift, Users } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatCard } from "@/components/ui/StatCard";
import {
  TIER_META,
  TX_TYPE_META,
  type RewardOverview,
  type RewardTier,
  type RewardTxType,
} from "@/redux/features/rewards/rewardsApi";
import { money } from "../referrals/shared";
import { points } from "./format";

const TIER_BAR: Record<RewardTier, string> = {
  BRONZE: "bg-orange-400",
  SILVER: "bg-stone-400",
  GOLD: "bg-amber-400",
};

function Line({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="text-sm text-stone-600">
        {label}
        {hint ? <span className="ml-1.5 text-xs text-stone-400">{hint}</span> : null}
      </span>
      <span className={`text-sm font-semibold tabular-nums ${tone ?? "text-stone-900"}`}>{value}</span>
    </div>
  );
}

export function RewardsOverviewTab({
  overview,
  loading,
  onOpenTab,
}: {
  overview?: RewardOverview;
  loading: boolean;
  onOpenTab: (tab: string) => void;
}) {
  const tiers = overview?.tiers ?? { BRONZE: 0, SILVER: 0, GOLD: 0 };
  const tierTotal = Math.max(1, tiers.BRONZE + tiers.SILVER + tiers.GOLD);
  const s = overview?.settings;

  return (
    <div>
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Members"
          value={points(overview?.members)}
          subtitle="Customers with a rewards account"
          icon={<Users size={18} />}
          loading={loading}
          onClick={() => onOpenTab("members")}
        />
        <StatCard
          title="Outstanding points"
          value={points(overview?.outstandingPoints)}
          subtitle={`Worth ${money(overview?.outstandingValue)} if all spent`}
          icon={<Coins size={18} />}
          accentColor="bg-amber-50 text-amber-700"
          loading={loading}
        />
        <StatCard
          title="Points redeemed"
          value={points(overview?.redeemedPoints)}
          subtitle={`${money(overview?.redeemedValue)} in discounts (Nutsumo-funded)`}
          icon={<Gift size={18} />}
          accentColor="bg-emerald-50 text-emerald-700"
          loading={loading}
        />
        <StatCard
          title="Lifetime points issued"
          value={points(overview?.lifetimePoints)}
          subtitle={s ? (s.enabled ? "Programme on" : "Programme off") : undefined}
          icon={<Award size={18} />}
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <GlassCard>
          <p className="mb-1 text-sm font-semibold text-stone-900">Tier distribution</p>
          <p className="mb-3 text-xs text-stone-500">Members by lifetime points.</p>
          <div className="mb-4 flex h-3 overflow-hidden rounded-full bg-stone-100">
            {(Object.keys(TIER_META) as RewardTier[]).map((t) =>
              tiers[t] ? (
                <div key={t} className={TIER_BAR[t]} style={{ width: `${(tiers[t] / tierTotal) * 100}%` }} />
              ) : null,
            )}
          </div>
          <div className="divide-y divide-stone-100">
            {(Object.keys(TIER_META) as RewardTier[]).map((t) => {
              const threshold = !s ? undefined : t === "BRONZE" ? 0 : t === "SILVER" ? s.silverThreshold : s.goldThreshold;
              const multiplier = !s ? undefined : t === "BRONZE" ? 1 : t === "SILVER" ? s.silverMultiplier : s.goldMultiplier;
              return (
                <div key={t} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="flex items-center gap-2 text-stone-700">
                    <span className={`inline-block h-2.5 w-2.5 rounded-full ${TIER_BAR[t]}`} />
                    {TIER_META[t].label}
                    {threshold !== undefined ? (
                      <span className="text-xs text-stone-400">
                        {points(threshold)}+ lifetime pts · ×{multiplier}
                      </span>
                    ) : null}
                  </span>
                  <span className="font-semibold tabular-nums text-stone-900">
                    {points(tiers[t])}
                    <span className="ml-1.5 text-xs font-normal text-stone-400">
                      {Math.round((tiers[t] / tierTotal) * 100)}%
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </GlassCard>

        <GlassCard>
          <p className="mb-1 text-sm font-semibold text-stone-900">Points activity</p>
          <p className="mb-3 text-xs text-stone-500">All-time totals by transaction type.</p>
          <div className="divide-y divide-stone-100">
            {(Object.keys(TX_TYPE_META) as RewardTxType[]).map((type) => {
              const row = overview?.byType?.[type];
              return (
                <Line
                  key={type}
                  label={TX_TYPE_META[type].label}
                  hint={`${row?.count ?? 0} transactions`}
                  value={`${(row?.points ?? 0) > 0 ? "+" : ""}${points(row?.points)} pts`}
                  tone={(row?.points ?? 0) < 0 ? "text-rose-600" : undefined}
                />
              );
            })}
          </div>
          {s ? (
            <p className="mt-3 rounded-lg bg-stone-50 p-3 text-xs text-stone-600">
              {s.pointsPerCedi} point{s.pointsPerCedi === 1 ? "" : "s"} per GH₵1 · 1 point = GH₵ {s.pointValue} · spend
              from {points(s.minRedeemPoints)} points, up to {s.maxRedeemPercent}% of a booking · welcome bonus{" "}
              {points(s.welcomeBonusPoints)} points.
            </p>
          ) : null}
        </GlassCard>
      </div>
    </div>
  );
}
