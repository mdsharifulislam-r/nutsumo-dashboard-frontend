import { Table, Tag, type TableProps } from "antd";
import {
  AlertTriangle,
  BadgeCheck,
  Briefcase,
  CalendarPlus,
  Gift,
  Percent,
  Send,
  UserPlus,
  Users,
  Trophy,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatCard } from "@/components/ui/StatCard";
import type { ReferralStats } from "@/redux/features/referrals/referralsApi";
import { PersonCell, RoleTag, money } from "./shared";

type TopReferrer = ReferralStats["topReferrers"][number];

function MoneyRow({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: string }) {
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

export function OverviewTab({
  stats,
  loading,
  onOpenTab,
}: {
  stats?: ReferralStats;
  loading: boolean;
  onOpenTab: (tab: string, extra?: Record<string, string>) => void;
}) {
  const r = stats?.rewards;

  const columns: TableProps<TopReferrer>["columns"] = [
    {
      title: "Referrer",
      key: "user",
      render: (_, row) => <PersonCell person={row.user} />,
    },
    { title: "Role", key: "role", width: 130, render: (_, row) => <RoleTag role={row.user.role} /> },
    {
      title: "Code",
      key: "code",
      width: 120,
      render: (_, row) => (row.user.referralCode ? <Tag className="font-mono">{row.user.referralCode}</Tag> : "—"),
    },
    { title: "Registrations", dataIndex: "registrations", width: 120, align: "right" },
    { title: "Qualified", dataIndex: "qualified", width: 100, align: "right" },
    { title: "Earned", dataIndex: "earned", width: 130, align: "right", render: (v: number) => money(v) },
  ];

  return (
    <div>
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
        <StatCard title="Total referrals" value={stats?.totalReferrals ?? 0} icon={<Gift size={18} />} loading={loading} />
        <StatCard title="This month" value={stats?.referralsThisMonth ?? 0} icon={<CalendarPlus size={18} />} loading={loading} />
        <StatCard title="Customers referred" value={stats?.customersReferred ?? 0} icon={<UserPlus size={18} />} loading={loading} />
        <StatCard title="Job seekers referred" value={stats?.jobSeekersReferred ?? 0} icon={<Briefcase size={18} />} loading={loading} />
        <StatCard
          title="First job done (qualified)"
          value={stats?.qualified ?? 0}
          subtitle={`${stats?.registered ?? 0} waiting · ${stats?.rejected ?? 0} rejected`}
          icon={<BadgeCheck size={18} />}
          loading={loading}
        />
        <StatCard
          title="Conversion rate"
          value={`${Number(stats?.conversionRate ?? 0).toFixed(1)}%`}
          subtitle="Referrals that completed a first job"
          icon={<Percent size={18} />}
          loading={loading}
        />
        <StatCard title="Invites sent" value={stats?.invitesSent ?? 0} icon={<Send size={18} />} loading={loading} />
        <StatCard title="Active referrers" value={stats?.activeReferrers ?? 0} icon={<Users size={18} />} loading={loading} />
        <StatCard
          title="Flagged for fraud"
          value={stats?.flagged ?? 0}
          icon={<AlertTriangle size={18} />}
          accentColor="bg-red-50 text-red-600"
          loading={loading}
          onClick={() => onOpenTab("referrals", { flagged: "1" })}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[360px_1fr]">
        <GlassCard>
          <p className="mb-1 text-sm font-semibold text-stone-900">Rewards</p>
          <p className="mb-3 text-xs text-stone-500">
            Rewards are a share of Nutsumo&apos;s platform fee on the referred user&apos;s first qualifying job, paid into a
            separate referral wallet.
          </p>
          <div className="divide-y divide-stone-100">
            <MoneyRow label="Issued (available)" value={money(r?.issued)} tone="text-emerald-700" />
            <MoneyRow label="Pending (hold period)" value={money(r?.pending)} />
            <button type="button" className="block w-full cursor-pointer text-left" onClick={() => onOpenTab("rewards")}>
              <MoneyRow
                label="Under review"
                hint={`${r?.underReview.count ?? 0} rewards`}
                value={money(r?.underReview.amount)}
                tone="text-amber-700"
              />
            </button>
            <MoneyRow label="Rejected" value={money(r?.rejected)} tone="text-stone-500" />
            <MoneyRow label="Reversed" value={money(r?.reversed)} tone="text-red-600" />
            <button type="button" className="block w-full cursor-pointer text-left" onClick={() => onOpenTab("withdrawals")}>
              <MoneyRow
                label="Withdrawals requested"
                hint={`${r?.withdrawalsRequested.count ?? 0} waiting`}
                value={money(r?.withdrawalsRequested.amount)}
                tone="text-amber-700"
              />
            </button>
            <MoneyRow label="Withdrawals paid" value={money(r?.withdrawalsPaid)} />
          </div>
        </GlassCard>

        <GlassCard>
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <Trophy size={16} className="text-primary" /> Top referrers
          </p>
          <Table
            rowKey={(row) => row.user._id}
            size="small"
            loading={loading}
            columns={columns}
            dataSource={stats?.topReferrers ?? []}
            pagination={false}
            scroll={{ x: 760 }}
            locale={{ emptyText: "No one has referred anyone yet" }}
          />
        </GlassCard>
      </div>
    </div>
  );
}
