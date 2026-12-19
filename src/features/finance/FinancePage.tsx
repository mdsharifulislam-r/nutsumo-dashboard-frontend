import { useState } from "react";
import { Link } from "react-router-dom";
import { Segmented, Skeleton } from "antd";
import { AlertTriangle, Banknote, CalendarDays, Landmark, Receipt, RotateCcw, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatCard } from "@/components/ui/StatCard";
import { formatCurrency } from "@/lib/utils";
import {
  useGetFinancialOverviewQuery,
  type MoneyBucket,
} from "@/redux/features/operations/operationsApi";

const money = (n?: number) => formatCurrency(Number((n ?? 0).toFixed(2)));

const RANGES = [
  { label: "7 days", value: 7 },
  { label: "30 days", value: 30 },
  { label: "90 days", value: 90 },
];

function Row({ label, value, strong, negative, hint }: { label: string; value?: number; strong?: boolean; negative?: boolean; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
      <span className={strong ? "font-semibold text-stone-900" : "text-stone-600"}>
        {label}
        {hint ? <span className="ml-1 text-xs text-stone-400">{hint}</span> : null}
      </span>
      <span className={`tabular-nums ${strong ? "font-semibold text-stone-900" : "text-stone-800"} ${negative ? "text-rose-600" : ""}`}>
        {negative ? `− ${money(value)}` : money(value)}
      </span>
    </div>
  );
}

/** Where the money from paid bookings goes, for one period. */
function Breakdown({ title, bucket }: { title: string; bucket?: MoneyBucket }) {
  // referralDiscounts is every Nutsumo-funded discount; rewardDiscounts is the Nutsumo Rewards part of it.
  const rewardDiscounts = bucket?.rewardDiscounts ?? 0;
  const otherDiscounts = Math.max(0, Number(((bucket?.referralDiscounts ?? 0) - rewardDiscounts).toFixed(2)));
  const legacyVat = bucket?.legacyVat ?? 0;
  const nhil = bucket?.taxes?.nhil ?? 0;
  const getFund = bucket?.taxes?.getFund ?? 0;
  const taxTotal = bucket?.taxes?.total ?? 0;
  // Nutsumo no longer charges taxes: the block only appears when older bookings in the period carried some.
  const hasTaxes = nhil > 0 || getFund > 0 || taxTotal > 0 || legacyVat > 0;
  return (
    <GlassCard>
      <p className="mb-2 text-sm font-semibold text-stone-900">{title}</p>
      {!bucket ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : (
        <>
          <Row label="Job value" value={bucket.jobValue} hint={`${bucket.bookings} paid bookings`} />
          {rewardDiscounts > 0 && <Row label="Nutsumo Rewards discounts (Nutsumo-funded)" value={rewardDiscounts} negative />}
          {otherDiscounts > 0 && (
            <Row label="Legacy referral discounts (Nutsumo-funded)" value={otherDiscounts} negative />
          )}
          <Row label="Collected from customers" value={bucket.collected} strong />
          {hasTaxes && (
            <div className="my-2 rounded-lg bg-stone-50 px-3 py-1">
              <p className="pt-1 text-xs font-semibold text-stone-500">Taxes (older bookings, to remit)</p>
              {nhil > 0 && <Row label="NHIL" value={nhil} />}
              {getFund > 0 && <Row label="GETFund levy" value={getFund} />}
              {taxTotal > 0 && <Row label="Taxes total" value={taxTotal} strong />}
              {legacyVat > 0 && <Row label="VAT" value={legacyVat} hint="old bookings only" />}
            </div>
          )}
          <div className={`${hasTaxes ? "" : "mt-2 "}rounded-lg bg-stone-50 px-3 py-1`}>
            <p className="pt-1 text-xs font-semibold text-stone-500">Nutsumo</p>
            <Row label="Platform fees" value={bucket.platformFees} />
            {rewardDiscounts > 0 && <Row label="Less Nutsumo Rewards discounts" value={rewardDiscounts} negative />}
            {otherDiscounts > 0 && <Row label="Less legacy referral discounts" value={otherDiscounts} negative />}
            <Row label="Platform net earnings" value={bucket.platformNetEarnings} strong />
          </div>
          <div className="mt-2 border-t border-stone-100 pt-1">
            <Row label="Owed to workers (net)" value={bucket.artisanNet} strong />
          </div>
        </>
      )}
    </GlassCard>
  );
}

export default function FinancePage() {
  const [days, setDays] = useState(30);
  const { data, isLoading } = useGetFinancialOverviewQuery({ days });
  const f = data?.data;
  const maxCollected = Math.max(1, ...(f?.daily ?? []).map((d) => d.collected));

  return (
    <div>
      <PageHeader
        description="Revenue from paid bookings (escrow held or paid). Nutsumo no longer charges taxes; tax lines appear only for older bookings that carried them. Amounts in GH₵."
        actions={
          <Segmented options={RANGES} value={days} onChange={(value) => setDays(Number(value))} />
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Collected today"
          value={money(f?.today.collected)}
          subtitle={`${f?.today.bookings ?? 0} paid bookings`}
          icon={<CalendarDays size={18} />}
          loading={isLoading}
        />
        <StatCard
          title="Collected this month"
          value={money(f?.thisMonth.collected)}
          subtitle={`Platform net ${money(f?.thisMonth.platformNetEarnings)}`}
          icon={<TrendingUp size={18} />}
          loading={isLoading}
        />
        <StatCard
          title="Total collected (all time)"
          value={money(f?.total.collected)}
          subtitle={`${f?.total.bookings ?? 0} paid bookings`}
          icon={<Receipt size={18} />}
          loading={isLoading}
        />
        <StatCard
          title="Platform net earnings (all time)"
          value={money(f?.total.platformNetEarnings)}
          subtitle="Platform fees minus Nutsumo-funded discounts (rewards and legacy referrals)"
          icon={<Landmark size={18} />}
          accentColor="bg-emerald-50 text-emerald-700"
          loading={isLoading}
        />
      </div>

      <GlassCard className="mb-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-stone-900">Daily collected, last {days} days</p>
          <p className="text-xs text-stone-500">Hover a bar for the day&apos;s split</p>
        </div>
        {isLoading || !f ? (
          <Skeleton active paragraph={{ rows: 4 }} />
        ) : (
          <div className="flex h-40 items-end gap-[2px]" role="img" aria-label={`Daily collected amounts for the last ${days} days`}>
            {f.daily.map((d) => (
              <div
                key={d.date}
                className="group relative flex-1 rounded-t bg-primary/70 hover:bg-primary"
                style={{ height: `${Math.max(d.collected > 0 ? 4 : 1, (d.collected / maxCollected) * 100)}%` }}
                title={`${d.date}: collected ${money(d.collected)} · ${d.bookings} bookings${d.taxes > 0 ? ` · taxes (older bookings) ${money(d.taxes)}` : ""} · platform fees ${money(d.platformFees)} · net ${money(d.platformNetEarnings)}`}
              />
            ))}
          </div>
        )}
        {f?.daily.length ? (
          <div className="mt-1 flex justify-between text-[11px] text-stone-400">
            <span>{f.daily[0].date}</span>
            <span>{f.daily[f.daily.length - 1].date}</span>
          </div>
        ) : null}
      </GlassCard>

      <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Breakdown title="Today" bucket={f?.today} />
        <Breakdown title="This month" bucket={f?.thisMonth} />
        <Breakdown title="All time" bucket={f?.total} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <GlassCard>
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <Banknote size={16} className="text-primary" /> Worker payouts
          </p>
          {!f ? (
            <Skeleton active paragraph={{ rows: 4 }} />
          ) : (
            <>
              <Row label="Held in escrow (work not confirmed)" value={f.payouts.inEscrow} />
              <Row label="Awaiting approval" value={f.payouts.awaitingApproval} />
              <Row label="Approved, not released" value={f.payouts.approved} />
              <Row label="Released to worker wallets" value={f.payouts.released} strong />
              <Link to="/bookings" className="mt-3 inline-block text-sm font-semibold text-primary">
                Approve and release payouts →
              </Link>
            </>
          )}
        </GlassCard>

        <GlassCard>
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <AlertTriangle size={16} className="text-primary" /> Disputes and refunds
          </p>
          {!f ? (
            <Skeleton active paragraph={{ rows: 3 }} />
          ) : (
            <>
              <div className="flex items-center justify-between py-1.5 text-sm">
                <span className="text-stone-600">Open disputes</span>
                <span className="font-semibold text-stone-900">{f.openDisputes}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 text-sm">
                <span className="flex items-center gap-1.5 text-stone-600">
                  <RotateCcw size={14} /> Refunded bookings
                </span>
                <span className="font-semibold text-stone-900">
                  {f.refunds.count} · {money(f.refunds.amount)}
                </span>
              </div>
              <Link to="/bookings?status=DISPUTED" className="mt-3 inline-block text-sm font-semibold text-primary">
                Review disputed bookings →
              </Link>
            </>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
