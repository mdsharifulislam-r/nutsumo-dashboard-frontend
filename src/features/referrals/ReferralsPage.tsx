import { useState } from "react";
import { Link } from "react-router-dom";
import { Avatar, Input, Segmented, Table, Tag, type TableProps } from "antd";
import { CalendarPlus, Gift, Trophy, UserPlus, Users } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatCard } from "@/components/ui/StatCard";
import { formatDate, getInitials } from "@/lib/utils";
import { getImageUrl } from "@/lib/getImageUrl";
import {
  useGetReferralStatsQuery,
  useGetReferralsQuery,
  type ReferralPerson,
  type ReferralRecord,
} from "@/redux/features/referrals/referralsApi";

const ROLE_FILTERS = [
  { label: "All", value: "ALL" },
  { label: "Customers", value: "USER" },
  { label: "Artisans", value: "ARTISAN" },
];

function roleTag(role?: string) {
  if (role === "ARTISAN") return <Tag color="magenta">Artisan</Tag>;
  return <Tag color="blue">Customer</Tag>;
}

function PersonCell({ person }: { person?: ReferralPerson | null }) {
  if (!person) return <span className="text-stone-400">—</span>;
  return (
    <Link to={`/users/${person._id}`} className="flex items-center gap-2.5">
      <Avatar size={32} src={person.image ? getImageUrl(person.image) : undefined}>
        {getInitials(person.name || "?")}
      </Avatar>
      <div className="min-w-0">
        <p className="truncate font-medium text-stone-900">{person.name || "—"}</p>
        <p className="truncate text-xs text-stone-500">{person.email}</p>
      </div>
    </Link>
  );
}

export default function ReferralsPage() {
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [role, setRole] = useState("ALL");
  const [referrer, setReferrer] = useState<ReferralPerson | null>(null);

  const { data: statsRes, isLoading: statsLoading } = useGetReferralStatsQuery();
  const stats = statsRes?.data;

  const { data, isLoading, isFetching } = useGetReferralsQuery({
    page,
    limit: 12,
    searchTerm: searchTerm || undefined,
    role: role === "ALL" ? undefined : role,
    referrer: referrer?._id,
  });

  const columns: TableProps<ReferralRecord>["columns"] = [
    {
      title: "Joined user",
      dataIndex: "name",
      render: (_: string, row) => <PersonCell person={row} />,
    },
    {
      title: "Joined as",
      dataIndex: "role",
      width: 120,
      render: (value: string) => roleTag(value),
    },
    {
      title: "Referred by",
      dataIndex: "referredBy",
      render: (value: ReferralRecord["referredBy"]) =>
        value && typeof value === "object" ? (
          <div className="flex items-center gap-2">
            <PersonCell person={value} />
            {value.referralCode ? (
              <Tag className="font-mono">{value.referralCode}</Tag>
            ) : null}
          </div>
        ) : (
          <span className="text-stone-400">—</span>
        ),
    },
    {
      title: "Email verified",
      dataIndex: "verified",
      width: 130,
      render: (value?: boolean) =>
        value ? <Tag color="green">Verified</Tag> : <Tag>Pending</Tag>,
    },
    {
      title: "Joined",
      dataIndex: "referredAt",
      width: 130,
      render: (value: string | undefined, row) => formatDate(value || row.createdAt),
    },
  ];

  return (
    <div>
      <PageHeader description="Who invited whom. Referral links are tracked for customers and artisans; there are no rewards." />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total referrals"
          value={stats?.totalReferrals ?? 0}
          icon={<Gift size={18} />}
          loading={statsLoading}
        />
        <StatCard
          title="This month"
          value={stats?.referralsThisMonth ?? 0}
          icon={<CalendarPlus size={18} />}
          loading={statsLoading}
        />
        <StatCard
          title="Customers / Artisans referred"
          value={`${stats?.customersReferred ?? 0} / ${stats?.professionalsReferred ?? 0}`}
          icon={<UserPlus size={18} />}
          loading={statsLoading}
        />
        <StatCard
          title="People who referred someone"
          value={stats?.activeReferrers ?? 0}
          icon={<Users size={18} />}
          loading={statsLoading}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_320px]">
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="w-full max-w-xs">
              <Input.Search
                allowClear
                placeholder="Name, email or referral code"
                onSearch={(value) => {
                  setSearchTerm(value.trim());
                  setPage(1);
                }}
              />
            </div>
            <Segmented
              options={ROLE_FILTERS}
              value={role}
              onChange={(value) => {
                setRole(String(value));
                setPage(1);
              }}
            />
            {referrer ? (
              <Tag
                closable
                color="pink"
                onClose={() => {
                  setReferrer(null);
                  setPage(1);
                }}
              >
                Referred by {referrer.name}
              </Tag>
            ) : null}
          </div>

          <div className="overflow-hidden rounded-xl border border-[#e7e2da] bg-white">
            <Table
              rowKey="_id"
              size="middle"
              loading={isLoading || isFetching}
              columns={columns}
              dataSource={data?.data ?? []}
              scroll={{ x: 900 }}
              locale={{ emptyText: "No referrals yet" }}
              pagination={{
                current: page,
                pageSize: 12,
                total: data?.pagination?.total ?? 0,
                showSizeChanger: false,
                onChange: setPage,
              }}
            />
          </div>
        </div>

        <GlassCard>
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <Trophy size={16} className="text-primary" />
            Top referrers
          </p>
          {stats?.topReferrers?.length ? (
            <ol className="space-y-2.5">
              {stats.topReferrers.map((item, index) => (
                <li key={item.user._id}>
                  <button
                    type="button"
                    onClick={() => {
                      setReferrer(item.user);
                      setPage(1);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-stone-50 cursor-pointer"
                    title="Show people this user referred"
                  >
                    <span className="w-5 text-xs font-semibold text-stone-400">{index + 1}</span>
                    <Avatar size={28} src={item.user.image ? getImageUrl(item.user.image) : undefined}>
                      {getInitials(item.user.name || "?")}
                    </Avatar>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-stone-900">{item.user.name}</span>
                      <span className="block text-xs text-stone-500">
                        {item.user.role === "ARTISAN" ? "Artisan" : "Customer"}
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-stone-900">{item.count}</span>
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-stone-500">No one has referred anyone yet.</p>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
