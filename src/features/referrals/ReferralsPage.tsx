import { Link, useSearchParams } from "react-router-dom";
import { Badge, Tabs } from "antd";
import { PageHeader } from "@/components/ui/PageHeader";
import { useGetReferralStatsQuery } from "@/redux/features/referrals/referralsApi";
import { OverviewTab } from "./OverviewTab";
import { ReferralsTab } from "./ReferralsTab";
import { RewardsTab } from "./RewardsTab";
import { WithdrawalsTab } from "./WithdrawalsTab";
import { CampaignsTab } from "./CampaignsTab";

const TABS = ["overview", "referrals", "rewards", "withdrawals", "campaigns"] as const;
type TabKey = (typeof TABS)[number];

function TabLabel({ label, count }: { label: string; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {label}
      {count ? <Badge count={count} size="small" color="#f59e0b" /> : null}
    </span>
  );
}

export default function ReferralsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get("tab");
  const tab: TabKey = (TABS as readonly string[]).includes(raw ?? "") ? (raw as TabKey) : "overview";

  const { data: statsRes, isLoading: statsLoading } = useGetReferralStatsQuery();
  const stats = statsRes?.data;

  const openTab = (key: string, extra?: Record<string, string>) => {
    const next = new URLSearchParams();
    if (key !== "overview") next.set("tab", key);
    Object.entries(extra ?? {}).forEach(([k, v]) => next.set(k, v));
    setSearchParams(next, { replace: true });
  };

  return (
    <div>
      <PageHeader
        description="Every customer and professional can refer anyone. Rewards are a share of Nutsumo's platform fee on the new user's first qualifying job (verified, paid through escrow, completed and paid out), held for the refund window, then paid into a separate referral wallet. Signing up alone earns nothing."
        actions={
          <Link to="/settings" className="text-sm font-semibold text-primary">
            Referral settings →
          </Link>
        }
      />
      <Tabs
        activeKey={tab}
        onChange={(key) => openTab(key)}
        destroyOnHidden
        items={[
          {
            key: "overview",
            label: "Overview",
            children: <OverviewTab stats={stats} loading={statsLoading} onOpenTab={openTab} />,
          },
          {
            key: "referrals",
            label: <TabLabel label="Referrals" count={stats?.flagged} />,
            children: <ReferralsTab />,
          },
          {
            key: "rewards",
            label: <TabLabel label="Rewards" count={stats?.rewards.underReview.count} />,
            children: <RewardsTab />,
          },
          {
            key: "withdrawals",
            label: <TabLabel label="Withdrawals" count={stats?.rewards.withdrawalsRequested.count} />,
            children: <WithdrawalsTab />,
          },
          { key: "campaigns", label: "Campaigns", children: <CampaignsTab /> },
        ]}
      />
    </div>
  );
}
