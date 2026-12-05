import { useEffect, useState } from "react";
import { Button, Input, Modal, Select, Table, Tag, type TableProps } from "antd";
import { toast } from "sonner";
import { formatDate, formatDateTime } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/ref";
import {
  useGetAdminReferralWithdrawalsQuery,
  useUpdateAdminReferralWithdrawalMutation,
  type AdminReferralWithdrawal,
  type WithdrawalMethod,
  type WithdrawalStatus,
} from "@/redux/features/referrals/referralsApi";
import { NoteModal, PersonCell, RoleTag, money, tableFrame } from "./shared";

const STATUS_META: Record<WithdrawalStatus, { label: string; color: string }> = {
  REQUESTED: { label: "Waiting", color: "gold" },
  PAID: { label: "Paid", color: "green" },
  REJECTED: { label: "Rejected", color: "red" },
};

const METHOD_LABELS: Record<WithdrawalMethod, string> = {
  MOMO: "Mobile Money",
  BANK: "Bank transfer",
  NUTSUMO_BALANCE: "Nutsumo balance",
};

const NETWORK_LABELS: Record<string, string> = { MTN: "MTN", VODAFONE: "Telecel (Vodafone)", AIRTELTIGO: "AirtelTigo" };

function Destination({ row }: { row: AdminReferralWithdrawal }) {
  const d = row.destination;
  if (row.method === "NUTSUMO_BALANCE") {
    return <span className="text-xs text-stone-500">Moved to their Nutsumo job balance</span>;
  }
  if (!d) return <span className="text-xs text-stone-400">No details</span>;
  if (row.method === "MOMO") {
    return (
      <div className="text-xs">
        <p className="font-medium text-stone-800">{NETWORK_LABELS[d.momoNetwork || ""] || d.momoNetwork || "MoMo"}</p>
        <p className="font-mono text-stone-700">{d.momoNumber || "—"}</p>
        <p className="text-stone-500">{d.accountName || "—"}</p>
      </div>
    );
  }
  return (
    <div className="text-xs">
      <p className="font-medium text-stone-800">{d.bankName || "Bank"}</p>
      <p className="font-mono text-stone-700">{d.accountNumber || "—"}</p>
      <p className="text-stone-500">{d.accountName || "—"}</p>
    </div>
  );
}

export function WithdrawalsTab() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<WithdrawalStatus | undefined>("REQUESTED");
  const [searchTerm, setSearchTerm] = useState("");
  const [paying, setPaying] = useState<AdminReferralWithdrawal | null>(null);
  const [rejecting, setRejecting] = useState<AdminReferralWithdrawal | null>(null);
  const [reference, setReference] = useState("");
  const [payNote, setPayNote] = useState("");

  useEffect(() => {
    if (paying) {
      setReference("");
      setPayNote("");
    }
  }, [paying]);

  const { data, isLoading, isFetching } = useGetAdminReferralWithdrawalsQuery({
    page,
    limit: 12,
    status,
    searchTerm: searchTerm || undefined,
  });
  const [update, { isLoading: updating }] = useUpdateAdminReferralWithdrawalMutation();

  const act = async (body: { id: string; action: "PAID" | "REJECT"; reference?: string; note?: string }) => {
    try {
      await update(body).unwrap();
      toast.success(body.action === "PAID" ? "Withdrawal marked paid" : "Withdrawal rejected; money returned to the referral wallet");
      return true;
    } catch (err) {
      toast.error(apiErrorMessage(err));
      return false;
    }
  };

  const columns: TableProps<AdminReferralWithdrawal>["columns"] = [
    {
      title: "User",
      key: "user",
      width: 240,
      render: (_, row) => (
        <PersonCell
          person={row.user}
          extra={
            <div className="mt-0.5 flex items-center gap-1">
              <RoleTag role={row.user?.role} />
              {row.user?.phone ? <span className="text-[11px] text-stone-500">{row.user.phone}</span> : null}
            </div>
          }
        />
      ),
    },
    {
      title: "Amount",
      dataIndex: "amount",
      width: 120,
      align: "right",
      render: (v: number) => <span className="font-semibold tabular-nums">{money(v)}</span>,
    },
    {
      title: "Method",
      dataIndex: "method",
      width: 140,
      render: (v: WithdrawalMethod) => <Tag>{METHOD_LABELS[v] ?? v}</Tag>,
    },
    { title: "Pay to", key: "destination", width: 200, render: (_, row) => <Destination row={row} /> },
    {
      title: "Status",
      dataIndex: "status",
      width: 110,
      render: (v: WithdrawalStatus) => <Tag color={STATUS_META[v]?.color}>{STATUS_META[v]?.label ?? v}</Tag>,
    },
    {
      title: "Reference / note",
      key: "reference",
      width: 200,
      render: (_, row) =>
        row.reference || row.note ? (
          <div className="text-xs">
            {row.reference ? <p className="font-mono text-stone-800">{row.reference}</p> : null}
            {row.note ? <p className="text-stone-500">{row.note}</p> : null}
          </div>
        ) : (
          <span className="text-xs text-stone-400">—</span>
        ),
    },
    {
      title: "Dates",
      key: "dates",
      width: 190,
      render: (_, row) => (
        <div className="text-xs text-stone-500">
          <p>Requested {formatDate(row.createdAt)}</p>
          {row.processedAt ? (
            <p>
              Processed {formatDateTime(row.processedAt)}
              {row.processedBy?.name ? ` by ${row.processedBy.name}` : ""}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      title: "",
      key: "actions",
      width: 170,
      fixed: "right",
      render: (_, row) =>
        row.status === "REQUESTED" ? (
          <div className="flex gap-1.5">
            <Button size="small" type="primary" onClick={() => setPaying(row)}>
              Mark paid
            </Button>
            <Button size="small" danger onClick={() => setRejecting(row)}>
              Reject
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div>
      <p className="mb-4 max-w-3xl text-sm text-stone-500">
        Referral wallet withdrawals by Mobile Money or bank are paid manually. Send the money to the details shown, then
        mark it paid with the transfer reference. Rejecting returns the money to the user&apos;s referral wallet.
        Withdrawals to a Nutsumo balance (professionals only) are completed instantly.
      </p>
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
          placeholder="All statuses"
          className="w-40"
          value={status}
          options={(Object.keys(STATUS_META) as WithdrawalStatus[]).map((s) => ({ value: s, label: STATUS_META[s].label }))}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
      </div>

      <div className={tableFrame}>
        <Table
          rowKey="_id"
          size="middle"
          loading={isLoading || isFetching}
          columns={columns}
          dataSource={data?.data ?? []}
          scroll={{ x: 1350 }}
          locale={{ emptyText: status === "REQUESTED" ? "No withdrawals waiting" : "No withdrawals" }}
          pagination={{
            current: page,
            pageSize: 12,
            total: data?.pagination?.total ?? 0,
            showSizeChanger: false,
            onChange: setPage,
          }}
        />
      </div>

      <Modal
        open={!!paying}
        title="Mark this withdrawal paid?"
        okText="Mark paid"
        cancelText="Back"
        okButtonProps={{ loading: updating, disabled: !reference.trim() }}
        onCancel={() => setPaying(null)}
        onOk={async () => {
          if (!paying || !reference.trim()) return;
          const ok = await act({
            id: paying._id,
            action: "PAID",
            reference: reference.trim(),
            note: payNote.trim() || undefined,
          });
          if (ok) setPaying(null);
        }}
      >
        {paying ? (
          <div className="mb-3 rounded-lg bg-stone-50 p-3 text-sm">
            <p className="mb-1 font-semibold text-stone-900">
              {money(paying.amount)} to {paying.user?.name || "user"}
            </p>
            <p className="mb-2 text-xs text-stone-500">{METHOD_LABELS[paying.method]}</p>
            <Destination row={paying} />
          </div>
        ) : null}
        <p className="mb-3 text-sm text-stone-600">Only after the Mobile Money or bank transfer has actually gone out.</p>
        <label className="mb-1 block text-xs font-semibold text-stone-600" htmlFor="ref-wd-reference">
          Payment reference (required)
        </label>
        <Input
          id="ref-wd-reference"
          className="mb-3"
          maxLength={120}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          placeholder="e.g. MoMo transaction ID"
        />
        <label className="mb-1 block text-xs font-semibold text-stone-600" htmlFor="ref-wd-note">
          Note (optional)
        </label>
        <Input.TextArea
          id="ref-wd-note"
          rows={2}
          maxLength={500}
          value={payNote}
          onChange={(e) => setPayNote(e.target.value)}
        />
      </Modal>

      <NoteModal
        open={!!rejecting}
        title="Reject this withdrawal?"
        description={rejecting ? `${money(rejecting.amount)} requested by ${rejecting.user?.name || "user"}` : null}
        warning="The money goes back to the user's referral wallet."
        okText="Reject withdrawal"
        danger
        required
        loading={updating}
        onCancel={() => setRejecting(null)}
        onSubmit={async (note) => {
          if (rejecting && (await act({ id: rejecting._id, action: "REJECT", note }))) setRejecting(null);
        }}
      />
    </div>
  );
}
