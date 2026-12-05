import { useState } from "react";
import { Button, Checkbox, Input, Popconfirm, Select, Table, Tag, Tooltip, type TableProps } from "antd";
import { ArrowRight } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { formatDate } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/ref";
import {
  useGetAdminReferralsQuery,
  useUpdateAdminReferralMutation,
  type AdminReferral,
  type MemberRole,
  type ReferralStatus,
} from "@/redux/features/referrals/referralsApi";
import { FlagTags, NoteModal, PersonCell, ROLE_OPTIONS, RoleTag, money, tableFrame } from "./shared";

const STATUS_META: Record<ReferralStatus, { label: string; color: string; help: string }> = {
  REGISTERED: { label: "Registered", color: "default", help: "Signed up; first qualifying job not done yet" },
  QUALIFIED: { label: "Qualified", color: "green", help: "First qualifying job completed and paid out" },
  REJECTED: { label: "Rejected", color: "red", help: "Rejected by an admin; no rewards" },
};

export function ReferralsTab() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<ReferralStatus>();
  const [role, setRole] = useState<MemberRole>();
  const [searchParams] = useSearchParams();
  const [flagged, setFlagged] = useState(searchParams.get("flagged") === "1");
  const [searchTerm, setSearchTerm] = useState("");
  const [rejecting, setRejecting] = useState<AdminReferral | null>(null);

  const { data, isLoading, isFetching } = useGetAdminReferralsQuery({
    page,
    limit: 12,
    status,
    role,
    flagged,
    searchTerm: searchTerm || undefined,
  });
  const [update, { isLoading: updating }] = useUpdateAdminReferralMutation();

  const act = async (id: string, action: "REJECT" | "RESTORE" | "CLEAR_FLAGS", note?: string) => {
    try {
      await update({ id, action, note }).unwrap();
      toast.success(
        action === "REJECT" ? "Referral rejected" : action === "RESTORE" ? "Referral restored" : "Flags cleared",
      );
      return true;
    } catch (err) {
      toast.error(apiErrorMessage(err));
      return false;
    }
  };

  const columns: TableProps<AdminReferral>["columns"] = [
    {
      title: "Referrer → referred user",
      key: "pair",
      width: 420,
      render: (_, row) => (
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <PersonCell
              person={row.referrer}
              extra={
                <div className="mt-0.5 flex items-center gap-1">
                  <RoleTag role={row.referrerRole} />
                  {row.referrer?.referralCode ? <Tag className="font-mono text-[11px]">{row.referrer.referralCode}</Tag> : null}
                </div>
              }
            />
          </div>
          <ArrowRight size={14} className="shrink-0 text-stone-400" />
          <div className="min-w-0 flex-1">
            <PersonCell
              person={row.referredUser}
              extra={
                <div className="mt-0.5">
                  <RoleTag role={row.referredRole} />
                </div>
              }
            />
          </div>
        </div>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      width: 130,
      render: (v: ReferralStatus, row) => (
        <div>
          <Tooltip title={STATUS_META[v]?.help}>
            <Tag color={STATUS_META[v]?.color}>{STATUS_META[v]?.label ?? v}</Tag>
          </Tooltip>
          {row.status === "REJECTED" && row.rejectionReason ? (
            <p className="mt-1 max-w-[180px] text-xs text-stone-500">{row.rejectionReason}</p>
          ) : null}
          {row.updatedBy?.name ? <p className="text-[11px] text-stone-400">by {row.updatedBy.name}</p> : null}
        </div>
      ),
    },
    {
      title: "Verification",
      key: "verification",
      width: 140,
      render: (_, row) => {
        const u = row.referredUser;
        return (
          <div className="flex flex-col items-start gap-1">
            {u?.verified ? <Tag color="green">Email verified</Tag> : <Tag>Email pending</Tag>}
            {row.referredRole === "ARTISAN" ? (
              <Tag
                color={
                  u?.identityStatus === "verified" ? "green" : u?.identityStatus === "pending" ? "gold" : "default"
                }
              >
                ID {String(u?.identityStatus || "not_submitted").toLowerCase().replace(/_/g, " ")}
              </Tag>
            ) : null}
          </div>
        );
      },
    },
    {
      title: "Fraud flags",
      dataIndex: "flags",
      width: 200,
      render: (flags: string[], row) => (
        <div>
          <FlagTags flags={flags} />
          {row.signupIp || row.signupDeviceId ? (
            <p className="mt-1 text-[11px] leading-tight text-stone-400">
              {row.signupIp ? <span className="block">IP {row.signupIp}</span> : null}
              {row.signupDeviceId ? (
                <span className="block truncate" title={row.signupDeviceId}>
                  Device {row.signupDeviceId.slice(0, 12)}
                  {row.signupDeviceId.length > 12 ? "…" : ""}
                </span>
              ) : null}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      title: "Qualifying job",
      key: "booking",
      width: 170,
      render: (_, row) =>
        row.qualifyingBooking ? (
          <div className="text-xs">
            <p className="font-mono text-stone-800">{row.qualifyingBooking.bookingNumber || "—"}</p>
            <p className="text-stone-500">Job {money(row.qualifyingBooking.totalAmount)}</p>
            <p className="text-stone-500">Platform fee {money(row.platformFeeAmount)}</p>
            {row.qualifiedAt ? <p className="text-stone-400">{formatDate(row.qualifiedAt)}</p> : null}
          </div>
        ) : (
          <span className="text-xs text-stone-400">Not yet</span>
        ),
    },
    { title: "Joined", dataIndex: "createdAt", width: 120, render: (v: string) => formatDate(v) },
    {
      title: "",
      key: "actions",
      width: 170,
      fixed: "right",
      render: (_, row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.status !== "REJECTED" ? (
            <Button size="small" danger onClick={() => setRejecting(row)}>
              Reject
            </Button>
          ) : (
            <Popconfirm
              title="Restore this referral?"
              description="It goes back to registered (or qualified if it had a qualifying job). Rewards that were cancelled stay cancelled."
              okText="Restore"
              onConfirm={() => act(row._id, "RESTORE")}
            >
              <Button size="small" loading={updating}>
                Restore
              </Button>
            </Popconfirm>
          )}
          {row.flags?.length ? (
            <Popconfirm
              title="Clear the fraud flags?"
              description="Only after you have checked the accounts are genuinely different people."
              okText="Clear flags"
              onConfirm={() => act(row._id, "CLEAR_FLAGS")}
            >
              <Button size="small" loading={updating}>
                Clear flags
              </Button>
            </Popconfirm>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="w-full max-w-xs">
          <Input.Search
            allowClear
            placeholder="Name, email or referral code"
            onSearch={(v) => {
              setSearchTerm(v.trim());
              setPage(1);
            }}
          />
        </div>
        <Select
          allowClear
          placeholder="Status"
          className="w-40"
          value={status}
          options={(Object.keys(STATUS_META) as ReferralStatus[]).map((s) => ({ value: s, label: STATUS_META[s].label }))}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
        <Select
          allowClear
          placeholder="Referred user role"
          className="w-48"
          value={role}
          options={ROLE_OPTIONS}
          onChange={(v) => {
            setRole(v);
            setPage(1);
          }}
        />
        <Checkbox
          checked={flagged}
          onChange={(e) => {
            setFlagged(e.target.checked);
            setPage(1);
          }}
        >
          Flagged only
        </Checkbox>
      </div>

      <div className={tableFrame}>
        <Table
          rowKey="_id"
          size="middle"
          loading={isLoading || isFetching}
          columns={columns}
          dataSource={data?.data ?? []}
          scroll={{ x: 1400 }}
          locale={{ emptyText: "No referrals match" }}
          pagination={{
            current: page,
            pageSize: 12,
            total: data?.pagination?.total ?? 0,
            showSizeChanger: false,
            onChange: setPage,
          }}
        />
      </div>

      <NoteModal
        open={!!rejecting}
        title="Reject this referral?"
        description={
          rejecting ? (
            <>
              {rejecting.referrer?.name || "The referrer"} → {rejecting.referredUser?.name || "referred user"}
            </>
          ) : null
        }
        warning="All rewards from this referral are cancelled. Rewards already available in a wallet are reversed (the wallet can go negative)."
        okText="Reject referral"
        danger
        required
        loading={updating}
        onCancel={() => setRejecting(null)}
        onSubmit={async (note) => {
          if (rejecting && (await act(rejecting._id, "REJECT", note))) setRejecting(null);
        }}
      />
    </div>
  );
}
