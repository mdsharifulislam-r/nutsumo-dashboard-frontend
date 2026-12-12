import { Link, useSearchParams } from "react-router-dom";
import { Tabs } from "antd";
import { PageHeader } from "@/components/ui/PageHeader";
import { useGetRewardOverviewQuery } from "@/redux/features/rewards/rewardsApi";
import { RewardsOverviewTab } from "./RewardsOverviewTab";
import { MembersTab } from "./MembersTab";

const TABS = ["overview", "members"] as const;
type TabKey = (typeof TABS)[number];

export default function RewardsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get("tab");
  const tab: TabKey = (TABS as readonly string[]).includes(raw ?? "") ? (raw as TabKey) : "overview";

  const { data, isLoading } = useGetRewardOverviewQuery();
  const overview = data?.data;

  const openTab = (key: string) => {
    const next = new URLSearchParams();
    if (key !== "overview") next.set("tab", key);
    setSearchParams(next, { replace: true });
  };

  return (
    <div>
      <PageHeader
        description="Customers earn points on every completed, paid-out job and spend them as a checkout discount. Nutsumo pays the discount; the professional's payout never changes. Higher tiers (by lifetime points) earn faster."
        actions={
          <Link to="/settings" className="text-sm font-semibold text-primary">
            Rewards settings →
          </Link>
        }
      />
      <Tabs
        activeKey={tab}
        onChange={openTab}
        destroyOnHidden
        items={[
          {
            key: "overview",
            label: "Overview",
            children: <RewardsOverviewTab overview={overview} loading={isLoading} onOpenTab={openTab} />,
          },
          { key: "members", label: "Members", children: <MembersTab /> },
        ]}
      />
    </div>
  );
}
