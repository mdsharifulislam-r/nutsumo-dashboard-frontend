import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Input, Select, Table, Tag, Tooltip, type TableProps } from "antd";
import { AlertTriangle, CalendarSync, CircleDollarSign, Repeat } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { formatCurrency, formatDate } from "@/lib/utils";
import { refName } from "@/lib/ref";
import {
  FREQUENCY_LABEL,
  PLAN_STATUS_META,
  scheduleText,
  useGetRecurringPlansQuery,
  type RecurringPlanRecord,
  type RecurringPlanStatus,
} from "@/redux/features/recurring/recurringApi";
import { RecurringPlanDrawer } from "./RecurringPlanDrawer";

const STATUSES = Object.keys(PLAN_STATUS_META) as RecurringPlanStatus[];
const FREQUENCIES = Object.keys(FREQUENCY_LABEL);

export function PlanStatusTag({ status }: { status: RecurringPlanStatus }) {
  const meta = PLAN_STATUS_META[status];
  return (
    <Tooltip title={meta?.help}>
      <Tag color={meta?.color}>{meta?.label ?? status}</Tag>
    </Tooltip>
  );
}

function Person({ value }: { value: unknown }) {
  const email = value && typeof value === "object" && "email" in value ? (value as { email?: string }).email : "";
  return (
    <div>
      <p className="text-stone-900">{refName(value)}</p>
      {email ? <p className="text-xs text-stone-400">{email}</p> : null}
    </div>
  );
}

export default function RecurringPlansPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const initialStatus = searchParams.get("status") ?? undefined;
  const [status, setStatus] = useState<string | undefined>(
    initialStatus && STATUSES.includes(initialStatus as RecurringPlanStatus) ? initialStatus : undefined,
  );
  const [frequency, setFrequency] = useState<string>();
  const [autoPay, setAutoPay] = useState<"true" | "false">();
  const [paymentIssue, setPaymentIssue] = useState(false);
  const selectedId = searchParams.get("plan");

  const { data, isLoading, isFetching } = useGetRecurringPlansQuery({
    page,
    limit: 12,
    searchTerm: searchTerm || undefined,
    status,
    frequency,
    autoPay,
    paymentIssue,
  });

  const plans = data?.data?.plans ?? [];
  const summary = data?.data?.summary;
  const by = summary?.byStatus ?? {};

  const openPlan = (id: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (id) next.set("plan", id);
    else next.delete("plan");
    setSearchParams(next, { replace: true });
  };

  const showStatus = (value?: string) => {
    setStatus(value);
    setPaymentIssue(false);
    setPage(1);
  };

  const columns: TableProps<RecurringPlanRecord>["columns"] = [
    {
      title: "Plan",
      dataIndex: "title",
      render: (title: string, row) => (
        <div className="max-w-[260px]">
          <p className="truncate font-medium text-stone-900">{title}</p>
          <p className="truncate text-xs text-stone-500">
            {refName(row.category, row.customServiceName || "")}
            {row.location ? ` · ${row.location}` : ""}
          </p>
          {row.lastPaymentError && (row.status === "ACTIVE" || row.status === "PAUSED") ? (
            <Tag color="red" className="mt-1">
              Payment failed
            </Tag>
          ) : null}
        </div>
      ),
    },
    { title: "Customer", dataIndex: "customer", render: (v) => <Person value={v} /> },
    { title: "Worker", dataIndex: "artisan", render: (v) => <Person value={v} /> },
    {
      title: "How often",
      dataIndex: "frequency",
      render: (_: string, row) => (
        <div>
          <p className="text-stone-900">{scheduleText(row)}</p>
          <p className="text-xs text-stone-400">
            from {formatDate(row.startDate)}
            {row.endDate ? ` to ${formatDate(row.endDate)}` : ""}
          </p>
        </div>
      ),
    },
    {
      title: "Per visit",
      dataIndex: "amount",
      align: "right",
      render: (amount: number) => formatCurrency(amount),
    },
    { title: "Status", dataIndex: "status", render: (value: RecurringPlanStatus) => <PlanStatusTag status={value} /> },
    {
      title: "Visits",
      dataIndex: "occurrences",
      align: "center",
      render: (n: number) => <span className="tabular-nums">{n ?? 0}</span>,
    },
    {
      title: "Next visit",
      dataIndex: "nextRunAt",
      render: (value: string | null | undefined, row) =>
        row.status === "ACTIVE" && value ? formatDate(value) : <span className="text-stone-400">—</span>,
    },
    {
      title: "Auto-pay",
      dataIndex: "autoPay",
      render: (on: boolean) => (on ? <Tag color="magenta">On</Tag> : <span className="text-stone-400">Off</span>),
    },
  ];

  return (
    <div>
      <PageHeader description="Repeat bookings between a customer and the same pro. Each visit is booked automatically 48 hours ahead and paid into escrow like any other booking." />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Active plans"
          value={(by.ACTIVE ?? 0).toLocaleString()}
          subtitle={`${(by.PAUSED ?? 0).toLocaleString()} paused · ${summary?.total ?? 0} in all`}
          icon={<Repeat size={18} />}
          loading={isLoading}
          onClick={() => showStatus("ACTIVE")}
        />
        <StatCard
          title="Waiting for the pro"
          value={(by.PENDING_PRO ?? 0).toLocaleString()}
          subtitle="Requests the pro hasn't answered"
          icon={<CalendarSync size={18} />}
          accentColor="bg-amber-50 text-amber-700"
          loading={isLoading}
          onClick={() => showStatus("PENDING_PRO")}
        />
        <StatCard
          title="Collected from repeat visits"
          value={formatCurrency(summary?.collected)}
          subtitle={`${summary?.paidVisits ?? 0} paid visits · ${summary?.autoPaidVisits ?? 0} by auto-pay`}
          icon={<CircleDollarSign size={18} />}
          accentColor="bg-emerald-50 text-emerald-700"
          loading={isLoading}
        />
        <StatCard
          title="Payment problems"
          value={(summary?.paymentIssues ?? 0).toLocaleString()}
          subtitle="Auto-pay failed, customer must pay by hand"
          icon={<AlertTriangle size={18} />}
          accentColor="bg-rose-50 text-rose-600"
          loading={isLoading}
          onClick={() => {
            setPaymentIssue(true);
            setStatus(undefined);
            setPage(1);
          }}
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="w-full max-w-xs">
          <Input.Search
            allowClear
            placeholder="Title, place, customer or pro"
            onSearch={(value) => {
              setSearchTerm(value.trim());
              setPage(1);
            }}
          />
        </div>
        <Select
          allowClear
          placeholder="Status"
          className="w-44"
          value={status}
          options={STATUSES.map((value) => ({
            value,
            label: `${PLAN_STATUS_META[value].label}${by[value] ? ` (${by[value]})` : ""}`,
          }))}
          onChange={showStatus}
        />
        <Select
          allowClear
          placeholder="How often"
          className="w-40"
          value={frequency}
          options={FREQUENCIES.map((value) => ({ value, label: FREQUENCY_LABEL[value as keyof typeof FREQUENCY_LABEL] }))}
          onChange={(value) => {
            setFrequency(value);
            setPage(1);
          }}
        />
        <Select
          allowClear
          placeholder="Auto-pay"
          className="w-36"
          value={autoPay}
          options={[
            { value: "true", label: "Auto-pay on" },
            { value: "false", label: "Auto-pay off" },
          ]}
          onChange={(value) => {
            setAutoPay(value);
            setPage(1);
          }}
        />
        {paymentIssue ? (
          <Tag color="red" closable onClose={() => setPaymentIssue(false)}>
            Payment problems only
          </Tag>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-[#e7e2da] bg-white">
        <Table
          rowKey="_id"
          size="middle"
          loading={isLoading || isFetching}
          columns={columns}
          dataSource={plans}
          scroll={{ x: 1180 }}
          onRow={(row) => ({ onClick: () => openPlan(row._id), className: "cursor-pointer" })}
          locale={{ emptyText: "No repeat plans yet" }}
          pagination={{
            current: page,
            pageSize: 12,
            total: data?.pagination?.total ?? 0,
            showSizeChanger: false,
            onChange: setPage,
          }}
        />
      </div>

      <RecurringPlanDrawer planId={selectedId} onClose={() => openPlan(null)} />
    </div>
  );
}
