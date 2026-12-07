import { useState } from "react";
import { Button, Drawer, Input, Segmented, Select, Skeleton, Table, Tag, type TableProps } from "antd";
import { toast } from "sonner";
import { Lock, Mail, UserCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { apiErrorMessage, refName } from "@/lib/ref";
import {
  useGetTicketQuery,
  useGetTicketsQuery,
  useUpdateTicketMutation,
  type SupportTicket,
  type TicketCategory,
  type TicketPriority,
  type TicketStatus,
} from "@/redux/features/support/supportApi";

const STATUSES: TicketStatus[] = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
const PRIORITIES: TicketPriority[] = ["LOW", "NORMAL", "HIGH", "URGENT"];
const CATEGORIES: TicketCategory[] = ["REFUND", "DISPUTE", "PAYMENT", "ACCOUNT", "JOB", "OTHER"];

const label = (s?: string | null) =>
  s ? s.charAt(0) + s.slice(1).toLowerCase().replaceAll("_", " ") : "—";

const statusColor: Record<TicketStatus, string> = {
  OPEN: "gold",
  IN_PROGRESS: "processing",
  RESOLVED: "success",
  CLOSED: "default",
};
const priorityColor: Record<TicketPriority, string> = {
  LOW: "default",
  NORMAL: "blue",
  HIGH: "orange",
  URGENT: "red",
};

function TicketDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data, isFetching } = useGetTicketQuery(id ?? "", { skip: !id });
  const [update, { isLoading }] = useUpdateTicketMutation();
  const [note, setNote] = useState("");
  const [reply, setReply] = useState("");
  const t = data?.data;

  const run = async (body: Parameters<typeof update>[0], msg: string, after?: () => void) => {
    try {
      await update(body).unwrap();
      toast.success(msg);
      after?.();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  const booking = t && typeof t.booking === "object" ? t.booking : null;

  return (
    <Drawer open={!!id} onClose={onClose} width={560} title={t ? `${t.reference} · ${t.subject}` : "Support case"}>
      {!t || isFetching ? (
        <Skeleton active paragraph={{ rows: 10 }} />
      ) : (
        <div className="space-y-5 text-sm">
          <div className="flex flex-wrap gap-2">
            <Tag color={statusColor[t.status]}>{label(t.status)}</Tag>
            <Tag color={priorityColor[t.priority]}>{label(t.priority)} priority</Tag>
            <Tag>{label(t.category)}</Tag>
            {t.source ? <Tag>{label(t.source)}</Tag> : null}
          </div>

          <div className="rounded-lg bg-stone-50 p-3">
            <p className="font-medium text-stone-900">{t.name || refName(t.user, t.email)}</p>
            <p className="text-xs text-stone-500">
              {t.email}
              {t.user && typeof t.user === "object" && t.user.role ? ` · ${label(t.user.role)}` : ""} · opened{" "}
              {formatDateTime(t.createdAt)}
            </p>
            <p className="mt-2 whitespace-pre-line text-stone-700">{t.description}</p>
            {booking ? (
              <p className="mt-2 text-xs text-stone-600">
                Booking {booking.bookingNumber || booking._id.slice(-6)} · {booking.status?.replaceAll("_", " ")} ·{" "}
                {formatCurrency(booking.totalAmount)}
                {booking.disputeStatus === "OPEN" ? (
                  <Tag color="red" className="ml-2">Dispute open</Tag>
                ) : null}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="mb-1 text-xs font-semibold text-stone-500">Status</p>
              <Select
                className="w-full"
                value={t.status}
                options={STATUSES.map((s) => ({ value: s, label: label(s) }))}
                onChange={(status) => run({ id: t._id, status }, "Status updated")}
              />
            </div>
            <div>
              <p className="mb-1 text-xs font-semibold text-stone-500">Priority</p>
              <Select
                className="w-full"
                value={t.priority}
                options={PRIORITIES.map((p) => ({ value: p, label: label(p) }))}
                onChange={(priority) => run({ id: t._id, priority }, "Priority updated")}
              />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500">Assigned to: {refName(t.assignedTo, "nobody")}</span>
            <Button size="small" icon={<UserCheck size={14} />} onClick={() => run({ id: t._id, assignToMe: true }, "Assigned to you")}>
              Assign to me
            </Button>
          </div>

          <div>
            <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-stone-500">
              <Mail size={13} /> Reply to the requester (emailed and sent as a notification)
            </p>
            <Input.TextArea rows={3} value={reply} onChange={(e) => setReply(e.target.value)} maxLength={5000} />
            <div className="mt-2 flex justify-end">
              <Button
                type="primary"
                loading={isLoading}
                disabled={reply.trim().length < 2}
                onClick={() => run({ id: t._id, reply: reply.trim() }, "Reply sent", () => setReply(""))}
              >
                Send reply
              </Button>
            </div>
          </div>

          <div>
            <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-stone-500">
              <Lock size={13} /> Internal note (admins only)
            </p>
            <Input.TextArea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={5000} />
            <div className="mt-2 flex justify-end">
              <Button
                loading={isLoading}
                disabled={!note.trim()}
                onClick={() => run({ id: t._id, note: note.trim() }, "Note added", () => setNote(""))}
              >
                Add note
              </Button>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-stone-500">Activity</p>
            {t.notes?.length ? (
              <ol className="space-y-2">
                {[...t.notes].reverse().map((n) => (
                  <li key={n._id} className={`rounded-lg border p-2.5 ${n.internal ? "border-stone-200 bg-stone-50" : "border-blue-200 bg-blue-50"}`}>
                    <p className="text-xs text-stone-500">
                      {refName(n.author, "Admin")} · {formatDateTime(n.createdAt)} · {n.internal ? "internal note" : "reply sent"}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-stone-800">{n.message}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-stone-400">No activity yet.</p>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}

export default function SupportPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<TicketStatus | "ALL">("OPEN");
  const [category, setCategory] = useState<TicketCategory>();
  const [priority, setPriority] = useState<TicketPriority>();
  const [searchTerm, setSearchTerm] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const { data, isLoading, isFetching } = useGetTicketsQuery({
    page,
    limit: 12,
    status: status === "ALL" ? undefined : status,
    category,
    priority,
    searchTerm: searchTerm || undefined,
  });
  const counts = data?.data.counts;

  const columns: TableProps<SupportTicket>["columns"] = [
    {
      title: "Case",
      dataIndex: "reference",
      render: (ref: string, row) => (
        <div>
          <p className="font-medium text-stone-900">{row.subject}</p>
          <p className="text-xs text-stone-500">{ref}</p>
        </div>
      ),
    },
    {
      title: "From",
      dataIndex: "email",
      render: (email: string, row) => (
        <div>
          <p className="text-stone-800">{row.name || refName(row.user, email)}</p>
          <p className="text-xs text-stone-500">{email}</p>
        </div>
      ),
    },
    { title: "Category", dataIndex: "category", width: 110, render: (v: string) => <Tag>{label(v)}</Tag> },
    {
      title: "Priority",
      dataIndex: "priority",
      width: 100,
      render: (v: TicketPriority) => <Tag color={priorityColor[v]}>{label(v)}</Tag>,
    },
    {
      title: "Status",
      dataIndex: "status",
      width: 120,
      render: (v: TicketStatus) => <Tag color={statusColor[v]}>{label(v)}</Tag>,
    },
    { title: "Assigned", dataIndex: "assignedTo", width: 130, render: (v) => refName(v) },
    { title: "Opened", dataIndex: "createdAt", width: 170, render: (v: string) => formatDateTime(v) },
  ];

  return (
    <div>
      <PageHeader description="Support requests and disputes raised by customers and artisans, including those created through the AI assistant. Resolve booking disputes from Bookings." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented
          value={status}
          onChange={(v) => {
            setStatus(v as TicketStatus | "ALL");
            setPage(1);
          }}
          options={[
            ...STATUSES.map((s) => ({ value: s, label: `${label(s)}${counts ? ` (${counts[s] ?? 0})` : ""}` })),
            { value: "ALL", label: "All" },
          ]}
        />
        <Select
          allowClear
          placeholder="Category"
          className="w-36"
          value={category}
          options={CATEGORIES.map((c) => ({ value: c, label: label(c) }))}
          onChange={(v) => {
            setCategory(v);
            setPage(1);
          }}
        />
        <Select
          allowClear
          placeholder="Priority"
          className="w-32"
          value={priority}
          options={PRIORITIES.map((p) => ({ value: p, label: label(p) }))}
          onChange={(v) => {
            setPriority(v);
            setPage(1);
          }}
        />
        <div className="w-full max-w-xs">
          <Input.Search
            allowClear
            placeholder="Reference, subject, name or email"
            onSearch={(v) => {
              setSearchTerm(v.trim());
              setPage(1);
            }}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#e7e2da] bg-white">
        <Table
          rowKey="_id"
          size="middle"
          loading={isLoading || isFetching}
          columns={columns}
          dataSource={data?.data.tickets ?? []}
          scroll={{ x: 980 }}
          onRow={(row) => ({ onClick: () => setOpenId(row._id), className: "cursor-pointer" })}
          locale={{ emptyText: "No support cases" }}
          pagination={{
            current: page,
            pageSize: 12,
            total: data?.pagination?.total ?? 0,
            showSizeChanger: false,
            onChange: setPage,
          }}
        />
      </div>

      <TicketDrawer id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
