import { useState } from "react";
import { Alert, Button, Drawer, Input, InputNumber, Modal, Table, Tag, Tooltip, type TableProps } from "antd";
import { toast } from "sonner";
import { formatDate, formatDateTime } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/ref";
import {
  TX_TYPE_META,
  useAdjustRewardPointsMutation,
  useGetRewardAccountsQuery,
  useGetRewardHistoryQuery,
  type RewardAccount,
  type RewardTransaction,
} from "@/redux/features/rewards/rewardsApi";
import { PersonCell, money, tableFrame } from "../referrals/shared";
import { TierTag } from "./shared";
import { points } from "./format";

const PAGE_SIZE = 12;

export function MembersTab() {
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [historyFor, setHistoryFor] = useState<RewardAccount | null>(null);
  const [adjusting, setAdjusting] = useState<RewardAccount | null>(null);

  const { data, isLoading, isFetching } = useGetRewardAccountsQuery({
    page,
    limit: PAGE_SIZE,
    searchTerm: searchTerm || undefined,
  });

  const columns: TableProps<RewardAccount>["columns"] = [
    { title: "Member", key: "user", width: 280, render: (_, row) => <PersonCell person={row.user} /> },
    { title: "Tier", dataIndex: "tier", width: 100, render: (v: RewardAccount["tier"]) => <TierTag tier={v} /> },
    {
      title: "Points",
      dataIndex: "points",
      width: 110,
      align: "right",
      render: (v: number) => <span className="font-semibold tabular-nums">{points(v)}</span>,
    },
    { title: "Lifetime", dataIndex: "lifetimePoints", width: 110, align: "right", render: (v: number) => points(v) },
    { title: "Redeemed", dataIndex: "redeemedPoints", width: 110, align: "right", render: (v: number) => points(v) },
    { title: "Value", dataIndex: "pointsValue", width: 120, align: "right", render: (v: number) => money(v) },
    { title: "Joined", dataIndex: "createdAt", width: 120, render: (v?: string) => formatDate(v) },
    {
      title: "",
      key: "actions",
      width: 190,
      fixed: "right",
      render: (_, row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button size="small" onClick={() => setHistoryFor(row)}>
            History
          </Button>
          <Button size="small" onClick={() => setAdjusting(row)} disabled={!row.user?._id}>
            Adjust points
          </Button>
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
            placeholder="Name or email"
            onSearch={(v) => {
              setSearchTerm(v.trim());
              setPage(1);
            }}
          />
        </div>
      </div>

      <div className={tableFrame}>
        <Table
          rowKey="_id"
          size="middle"
          loading={isLoading || isFetching}
          columns={columns}
          dataSource={data?.data ?? []}
          scroll={{ x: 1150 }}
          locale={{ emptyText: "No rewards members match" }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: data?.pagination?.total ?? 0,
            showSizeChanger: false,
            onChange: setPage,
          }}
        />
      </div>

      {/* Keyed so each member opens with fresh state (page 1, empty form). */}
      <HistoryDrawer key={`h-${historyFor?._id ?? "none"}`} account={historyFor} onClose={() => setHistoryFor(null)} />
      <AdjustModal key={`a-${adjusting?._id ?? "none"}`} account={adjusting} onClose={() => setAdjusting(null)} />
    </div>
  );
}

function HistoryDrawer({ account, onClose }: { account: RewardAccount | null; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const userId = account?.user?._id;
  const { data, isLoading, isFetching } = useGetRewardHistoryQuery(
    { userId: userId ?? "", page, limit: 10 },
    { skip: !userId },
  );

  const columns: TableProps<RewardTransaction>["columns"] = [
    {
      title: "When",
      dataIndex: "createdAt",
      width: 150,
      render: (v: string) => <span className="text-xs">{formatDateTime(v)}</span>,
    },
    {
      title: "Type",
      dataIndex: "type",
      width: 100,
      render: (v: RewardTransaction["type"]) => (
        <Tooltip title={TX_TYPE_META[v]?.help}>
          <Tag color={TX_TYPE_META[v]?.color}>{TX_TYPE_META[v]?.label ?? v}</Tag>
        </Tooltip>
      ),
    },
    {
      title: "Details",
      key: "details",
      render: (_, row) => (
        <div className="text-xs">
          <p className="text-stone-700">{row.description || "—"}</p>
          {row.booking?.bookingNumber ? (
            <p className="font-mono text-stone-400">{row.booking.bookingNumber}</p>
          ) : null}
        </div>
      ),
    },
    {
      title: "Points",
      dataIndex: "points",
      width: 90,
      align: "right",
      render: (v: number) => (
        <span className={`font-semibold tabular-nums ${v < 0 ? "text-rose-600" : "text-emerald-700"}`}>
          {v > 0 ? "+" : ""}
          {points(v)}
        </span>
      ),
    },
    {
      title: "Balance",
      dataIndex: "balanceAfter",
      width: 90,
      align: "right",
      render: (v: number) => <span className="tabular-nums">{points(v)}</span>,
    },
  ];

  return (
    <Drawer
      open={!!account}
      onClose={onClose}
      width={720}
      title={account ? `Rewards history · ${account.user?.name || account.user?.email || "Member"}` : "Rewards history"}
    >
      {account ? (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg bg-stone-50 p-3 text-sm">
            <span>
              <TierTag tier={account.tier} />
            </span>
            <span className="text-stone-600">
              Balance <strong className="tabular-nums text-stone-900">{points(account.points)}</strong> pts (
              {money(account.pointsValue)})
            </span>
            <span className="text-stone-600">
              Lifetime <strong className="tabular-nums text-stone-900">{points(account.lifetimePoints)}</strong>
            </span>
            <span className="text-stone-600">
              Redeemed <strong className="tabular-nums text-stone-900">{points(account.redeemedPoints)}</strong>
            </span>
          </div>
          <Table
            rowKey="_id"
            size="small"
            loading={isLoading || isFetching}
            columns={columns}
            dataSource={data?.data ?? []}
            locale={{ emptyText: "No points activity yet" }}
            pagination={{
              current: page,
              pageSize: 10,
              total: data?.pagination?.total ?? 0,
              showSizeChanger: false,
              onChange: setPage,
            }}
          />
        </>
      ) : null}
    </Drawer>
  );
}

function AdjustModal({ account, onClose }: { account: RewardAccount | null; onClose: () => void }) {
  const [amount, setAmount] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [adjust, { isLoading }] = useAdjustRewardPointsMutation();

  const balance = account?.points ?? 0;
  const value = amount ?? 0;
  const newBalance = balance + value;
  const error = !value
    ? null
    : !Number.isInteger(value)
      ? "Use a whole number of points."
      : Math.abs(value) > 10_000_000
        ? "That is too many points."
        : newBalance < 0
          ? `The member only has ${points(balance)} points to remove.`
          : null;
  const reasonError = reason.trim().length > 0 && reason.trim().length < 3 ? "Give a reason of at least 3 characters." : null;
  const blocked = !value || !!error || reason.trim().length < 3 || reason.trim().length > 200;

  const submit = async () => {
    if (!account?.user?._id || blocked) return;
    try {
      await adjust({ userId: account.user._id, points: value, reason: reason.trim() }).unwrap();
      toast.success(value > 0 ? `Added ${points(value)} points` : `Removed ${points(Math.abs(value))} points`);
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  return (
    <Modal
      open={!!account}
      title="Adjust points"
      okText={value < 0 ? "Remove points" : "Add points"}
      cancelText="Back"
      okButtonProps={{ danger: value < 0, loading: isLoading, disabled: blocked }}
      onOk={submit}
      onCancel={onClose}
      destroyOnHidden
    >
      {account ? (
        <div className="space-y-3 text-sm">
          <p className="text-stone-600">
            {account.user?.name || account.user?.email || "This member"} has{" "}
            <strong className="text-stone-900">{points(balance)}</strong> points.
          </p>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="adjust-points" className="text-stone-700">
              Points
              <span className="block text-xs text-stone-400">Positive adds (counts towards tier), negative removes.</span>
            </label>
            <InputNumber
              id="adjust-points"
              precision={0}
              min={-10_000_000}
              max={10_000_000}
              value={amount}
              onChange={(v) => setAmount(v === null ? null : Number(v))}
              placeholder="e.g. 200 or -100"
              className="w-44"
            />
          </div>
          <div>
            <label htmlFor="adjust-reason" className="mb-1 block text-stone-700">
              Reason
            </label>
            <Input.TextArea
              id="adjust-reason"
              rows={3}
              maxLength={200}
              showCount
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Kept on the member's history (3–200 characters)"
            />
          </div>
          {value !== 0 && !error ? (
            <p className="rounded-lg bg-stone-50 p-3 text-xs text-stone-600">
              New balance: <strong className="text-stone-900">{points(newBalance)}</strong> points.
            </p>
          ) : null}
          {error ? <Alert type="error" showIcon message={error} /> : null}
          {reasonError ? <Alert type="warning" showIcon message={reasonError} /> : null}
        </div>
      ) : null}
    </Modal>
  );
}
