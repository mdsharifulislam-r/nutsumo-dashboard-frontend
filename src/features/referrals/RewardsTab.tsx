import { useState } from "react";
import { Button, Checkbox, Input, Popconfirm, Select, Table, Tag, Tooltip, type TableProps } from "antd";
import { toast } from "sonner";
import { formatDate, formatDateTime } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/ref";
import {
  useGetAdminEarningsQuery,
  useUpdateAdminEarningMutation,
  type AdminEarning,
  type EarningKind,
  type EarningStatus,
} from "@/redux/features/referrals/referralsApi";
import { FlagTags, NoteModal, PersonCell, RoleTag, money, tableFrame } from "./shared";

export const EARNING_STATUS_META: Record<EarningStatus, { label: string; color: string; help: string }> = {
  PENDING: { label: "Pending", color: "gold", help: "In the hold period (refund/dispute window)" },
  UNDER_REVIEW: { label: "Under review", color: "orange", help: "Held for a fraud check" },
  AVAILABLE: { label: "Available", color: "green", help: "In the user's referral wallet, ready to withdraw" },
  REJECTED: { label: "Rejected", color: "default", help: "Cancelled before it became available" },
  REVERSED: { label: "Reversed", color: "red", help: "Taken back from the wallet after becoming available" },
};

export const EARNING_KIND_LABELS: Record<EarningKind, string> = {
  REFERRER_REWARD: "Referrer reward",
  WELCOME_REWARD: "Welcome reward",
  MILESTONE_BONUS: "Milestone bonus",
  CAMPAIGN_BONUS: "Campaign bonus",
};

type Action = "APPROVE" | "REVIEW" | "REJECT" | "REVERSE";

export function RewardsTab() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<EarningStatus | undefined>("UNDER_REVIEW");
  const [kind, setKind] = useState<EarningKind>();
  const [flagged, setFlagged] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [pending, setPending] = useState<{ row: AdminEarning; action: Action } | null>(null);

  const { data, isLoading, isFetching } = useGetAdminEarningsQuery({
    page,
    limit: 12,
    status,
    kind,
    flagged,
    searchTerm: searchTerm || undefined,
  });
  const [update, { isLoading: updating }] = useUpdateAdminEarningMutation();

  const act = async (id: string, action: Action, note?: string) => {
    try {
      await update({ id, action, note: note || undefined }).unwrap();
      toast.success(
        {
          APPROVE: "Reward approved and made available",
          REVIEW: "Reward put under review",
          REJECT: "Reward rejected",
          REVERSE: "Reward reversed",
        }[action],
      );
      return true;
    } catch (err) {
      toast.error(apiErrorMessage(err));
      return false;
    }
  };

  const columns: TableProps<AdminEarning>["columns"] = [
    {
      title: "Beneficiary",
      key: "user",
      width: 230,
      render: (_, row) => <PersonCell person={row.user} extra={<RoleTag role={row.user?.role} />} />,
    },
    {
      title: "Reward",
      key: "kind",
      width: 220,
      render: (_, row) => (
        <div>
          <p className="font-semibold text-stone-900 tabular-nums">{money(row.amount)}</p>
          <p className="text-xs text-stone-600">{EARNING_KIND_LABELS[row.kind] ?? row.kind}</p>
          {row.percent != null && row.platformFeeAmount != null ? (
            <p className="text-xs text-stone-500">
              {row.percent}% of {money(row.platformFeeAmount)} platform fee
            </p>
          ) : null}
          {row.campaign?.title ? <p className="text-xs text-stone-500">{row.campaign.title}</p> : null}
        </div>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      width: 150,
      render: (v: EarningStatus, row) => (
        <div>
          <Tooltip title={EARNING_STATUS_META[v]?.help}>
            <Tag color={EARNING_STATUS_META[v]?.color}>{EARNING_STATUS_META[v]?.label ?? v}</Tag>
          </Tooltip>
          {row.status === "PENDING" || row.status === "UNDER_REVIEW" ? (
            <p className="mt-1 text-xs text-stone-500">Available {formatDate(row.availableAt)}</p>
          ) : row.releasedAt ? (
            <p className="mt-1 text-xs text-stone-500">Released {formatDate(row.releasedAt)}</p>
          ) : null}
        </div>
      ),
    },
    {
      title: "Flags",
      key: "flags",
      width: 190,
      render: (_, row) => {
        const flags = Array.from(new Set([...(row.flags ?? []), ...(row.referral?.flags ?? [])]));
        return <FlagTags flags={flags} />;
      },
    },
    {
      title: "Referral",
      key: "referral",
      width: 230,
      render: (_, row) =>
        row.referral ? (
          <div className="text-xs">
            <p className="text-stone-800">
              {row.referral.referrer?.name || "—"} → {row.referral.referredUser?.name || "—"}
            </p>
            {row.referral.status ? <p className="text-stone-500">Referral {row.referral.status.toLowerCase()}</p> : null}
            {row.referral.signupIp ? <p className="text-stone-400">IP {row.referral.signupIp}</p> : null}
          </div>
        ) : (
          <span className="text-xs text-stone-400">{row.description || "—"}</span>
        ),
    },
    {
      title: "Booking",
      key: "booking",
      width: 130,
      render: (_, row) =>
        row.booking?.bookingNumber ? <span className="font-mono text-xs">{row.booking.bookingNumber}</span> : "—",
    },
    {
      title: "Review",
      key: "review",
      width: 200,
      render: (_, row) =>
        row.reviewNote || row.reviewedBy ? (
          <div className="text-xs">
            {row.reviewNote ? <p className="text-stone-700">{row.reviewNote}</p> : null}
            {row.reviewedBy?.name ? (
              <p className="text-stone-400">
                {row.reviewedBy.name}
                {row.reviewedAt ? ` · ${formatDateTime(row.reviewedAt)}` : ""}
              </p>
            ) : null}
          </div>
        ) : (
          <span className="text-xs text-stone-400">—</span>
        ),
    },
    { title: "Created", dataIndex: "createdAt", width: 120, render: (v: string) => formatDate(v) },
    {
      title: "",
      key: "actions",
      width: 200,
      fixed: "right",
      render: (_, row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.status === "PENDING" || row.status === "UNDER_REVIEW" ? (
            <Popconfirm
              title="Approve this reward?"
              description="It becomes available in the user's referral wallet now, skipping the rest of the hold period."
              okText="Approve"
              onConfirm={() => act(row._id, "APPROVE")}
            >
              <Button size="small" type="primary" loading={updating}>
                Approve
              </Button>
            </Popconfirm>
          ) : null}
          {row.status === "PENDING" ? (
            <Button size="small" onClick={() => setPending({ row, action: "REVIEW" })}>
              Review
            </Button>
          ) : null}
          {row.status === "PENDING" || row.status === "UNDER_REVIEW" ? (
            <Button size="small" danger onClick={() => setPending({ row, action: "REJECT" })}>
              Reject
            </Button>
          ) : null}
          {row.status === "AVAILABLE" ? (
            <Button size="small" danger onClick={() => setPending({ row, action: "REVERSE" })}>
              Reverse
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const modal = pending
    ? {
        REVIEW: {
          title: "Put this reward under review?",
          okText: "Put under review",
          required: false,
          danger: false,
          warning: undefined as string | undefined,
          description: "The reward stays held until you approve or reject it.",
        },
        REJECT: {
          title: "Reject this reward?",
          okText: "Reject reward",
          required: true,
          danger: true,
          warning: "The user will not receive this reward.",
          description: undefined,
        },
        REVERSE: {
          title: "Reverse this reward?",
          okText: "Reverse reward",
          required: true,
          danger: true,
          warning:
            "The amount is taken back from the user's referral wallet. If they already withdrew it, their wallet goes negative.",
          description: undefined,
        },
        APPROVE: null,
      }[pending.action]
    : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="w-full max-w-xs">
          <Input.Search
            allowClear
            placeholder="Beneficiary name, email or code"
            onSearch={(v) => {
              setSearchTerm(v.trim());
              setPage(1);
            }}
          />
        </div>
        <Select
          allowClear
          placeholder="All statuses"
          className="w-44"
          value={status}
          options={(Object.keys(EARNING_STATUS_META) as EarningStatus[]).map((s) => ({
            value: s,
            label: EARNING_STATUS_META[s].label,
          }))}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
        <Select
          allowClear
          placeholder="All kinds"
          className="w-44"
          value={kind}
          options={(Object.keys(EARNING_KIND_LABELS) as EarningKind[]).map((k) => ({
            value: k,
            label: EARNING_KIND_LABELS[k],
          }))}
          onChange={(v) => {
            setKind(v);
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
          scroll={{ x: 1650 }}
          locale={{ emptyText: status ? `No ${EARNING_STATUS_META[status].label.toLowerCase()} rewards` : "No rewards yet" }}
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
        open={!!modal}
        title={modal?.title ?? ""}
        description={
          pending ? (
            <>
              {modal?.description ? <p className="mb-1">{modal.description}</p> : null}
              <p>
                {money(pending.row.amount)} · {EARNING_KIND_LABELS[pending.row.kind]} for {pending.row.user?.name || "user"}
              </p>
            </>
          ) : null
        }
        warning={modal?.warning}
        okText={modal?.okText ?? "OK"}
        danger={modal?.danger}
        required={modal?.required}
        loading={updating}
        onCancel={() => setPending(null)}
        onSubmit={async (note) => {
          if (pending && (await act(pending.row._id, pending.action, note))) setPending(null);
        }}
      />
    </div>
  );
}
