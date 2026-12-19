import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button, Input, Popconfirm, Select, Table, Tag, type TableProps } from "antd";
import { BookingDetailDrawer } from "./BookingDetailDrawer";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatCurrency, formatDate } from "@/lib/utils";
import { apiErrorMessage, refName } from "@/lib/ref";
import {
  useApprovePayoutMutation,
  useGetBookingQuery,
  useGetBookingsQuery,
  useReleasePayoutMutation,
  type BookingRecord,
} from "@/redux/features/operations/operationsApi";

const STATUSES = [
  "AWAITING_PAYMENT",
  "CONFIRMED",
  "IN_PROGRESS",
  "DELIVERED",
  "REVISION_REQUESTED",
  "COMPLETED",
  "CANCELLED",
  "DISPUTED",
];

const PAYMENTS = ["UNPAID", "ESCROW_HELD", "PAID", "REFUNDED"];
const PAYOUTS = ["PENDING", "APPROVED", "RELEASED", "REJECTED"];

function tone(value?: string) {
  if (!value) return "default";
  if (["COMPLETED", "PAID", "RELEASED", "ESCROW_HELD"].includes(value)) return "success";
  if (["CANCELLED", "REFUNDED", "REJECTED", "DISPUTED"].includes(value)) return "error";
  if (["AWAITING_PAYMENT", "PENDING", "UNPAID", "REVISION_REQUESTED"].includes(value)) return "warning";
  return "processing";
}

export default function BookingsPage() {
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get("status");
  const [status, setStatus] = useState<string | undefined>(
    initialStatus && STATUSES.includes(initialStatus) ? initialStatus : undefined,
  );
  const [selected, setSelected] = useState<BookingRecord | null>(null);
  // ?booking=<id> (from notifications and other links) opens that booking's drawer.
  const linkedBookingId = searchParams.get("booking");
  const [paymentStatus, setPaymentStatus] = useState<string>();
  const [payoutStatus, setPayoutStatus] = useState<string>();

  const { data, isLoading, isFetching } = useGetBookingsQuery({
    page,
    limit: 12,
    searchTerm: searchTerm || undefined,
    status,
    paymentStatus,
    payoutStatus,
  });
  const [approvePayout, { isLoading: approving }] = useApprovePayoutMutation();
  const [releasePayout, { isLoading: releasing }] = useReleasePayoutMutation();

  const bookings = data?.data ?? [];

  const linkedOnPage = linkedBookingId ? bookings.find((b) => b._id === linkedBookingId) : undefined;
  const { currentData: linkedRes, isError: linkedError } = useGetBookingQuery(linkedBookingId ?? "", {
    skip: !linkedBookingId || !!linkedOnPage || isLoading,
  });
  const linkedBooking = linkedOnPage ?? linkedRes?.data ?? null;
  // Keep the open drawer in sync with the latest list data after an action.
  const drawerBooking = selected
    ? bookings.find((b) => b._id === selected._id) ?? selected
    : linkedBooking;

  const closeDrawer = () => {
    setSelected(null);
    if (linkedBookingId) {
      const next = new URLSearchParams(searchParams);
      next.delete("booking");
      setSearchParams(next, { replace: true });
    }
  };

  // Hide the tax column unless a booking on this page carries historic taxes.
  const showTaxes = bookings.some(
    (b) => Number(b.nhilAmount || 0) + Number(b.getFundLevyAmount || 0) + Number(b.vatAmount || 0) > 0,
  );

  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      toast.success(success);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  const columns: TableProps<BookingRecord>["columns"] = [
    {
      title: "Booking",
      dataIndex: "bookingNumber",
      render: (number: string | undefined, row) => {
        const canApprove = row.status === "COMPLETED" && row.payoutStatus === "PENDING";
        const canRelease = row.payoutStatus === "APPROVED";
        const disputed = row.status === "DISPUTED";
        return (
          <div>
            <p className="font-medium text-stone-900">{number || row._id.slice(-6)}</p>
            <p className="text-xs text-stone-500">{refName(row.job)}</p>
            {row.recurringPlan ? (
              <Link
                to={`/recurring?plan=${row.recurringPlan}`}
                onClick={(event) => event.stopPropagation()}
              >
                <Tag color="purple" className="mt-1 cursor-pointer">
                  Repeat visit{row.occurrenceNumber ? ` #${row.occurrenceNumber}` : ""}
                  {row.paymentSource === "AUTO" ? " · auto-pay" : ""}
                </Tag>
              </Link>
            ) : null}
            {Number(row.rewardDiscount || 0) > 0 ? (
              <Tag color="magenta" className="mt-1">Nutsumo Rewards −{formatCurrency(row.rewardDiscount)}</Tag>
            ) : Number(row.discountAmount || 0) > 0 ? (
              <Tag color="green" className="mt-1">Legacy referral discount {formatCurrency(row.discountAmount)}</Tag>
            ) : null}
            {disputed ? (
              <div className="mt-2" onClick={(event) => event.stopPropagation()}>
                <Button size="small" danger onClick={() => setSelected(row)}>
                  Resolve dispute
                </Button>
              </div>
            ) : null}
            {canApprove || canRelease ? (
              <div className="mt-2" onClick={(event) => event.stopPropagation()}>
                {canApprove ? (
                  <Popconfirm
                    title="Approve this payout?"
                    description="The worker can be paid after this. Funds stay recorded until you release them."
                    okText="Approve"
                    onConfirm={() =>
                      run(() => approvePayout({ id: row._id }).unwrap(), "Payout approved")
                    }
                  >
                    <Button size="small" type="primary" loading={approving}>
                      Approve
                    </Button>
                  </Popconfirm>
                ) : null}
                {canRelease ? (
                  <Popconfirm
                    title="Release the payout?"
                    description="Moves the worker's net into their Nutsumo balance. They withdraw it to bank or mobile money."
                    okText="Release"
                    onConfirm={() =>
                      run(
                        () => releasePayout({ id: row._id, payoutMethod: "WALLET" }).unwrap(),
                        "Payout released",
                      )
                    }
                  >
                    <Button size="small" type="primary" loading={releasing}>
                      Release
                    </Button>
                  </Popconfirm>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      title: "Customer",
      dataIndex: "customer",
      render: (customer) => refName(customer),
    },
    {
      title: "Worker",
      dataIndex: "artisan",
      render: (artisan) => refName(artisan),
    },
    {
      title: "Work",
      dataIndex: "status",
      render: (value: string) => <Tag color={tone(value)}>{value.replaceAll("_", " ")}</Tag>,
    },
    {
      title: "Escrow",
      dataIndex: "paymentStatus",
      render: (value?: string) =>
        value ? <Tag color={tone(value)}>{value.replaceAll("_", " ")}</Tag> : "—",
    },
    {
      title: "Payout",
      dataIndex: "payoutStatus",
      render: (value?: string) =>
        value ? <Tag color={tone(value)}>{value.replaceAll("_", " ")}</Tag> : "—",
    },
    {
      title: "Collected",
      dataIndex: "totalAmount",
      align: "right",
      render: (amount: number | undefined, row) =>
        formatCurrency(row.amountPayable ?? (amount ?? 0) - (row.discountAmount ?? 0)),
    },
    ...(showTaxes
      ? [
          {
            title: "Taxes (older bookings)",
            dataIndex: "nhilAmount",
            align: "right" as const,
            // Nutsumo no longer charges taxes; only older bookings carry NHIL, GETFund or VAT.
            render: (_: number | undefined, row: BookingRecord) => {
              const levies = Number(((row.nhilAmount ?? 0) + (row.getFundLevyAmount ?? 0)).toFixed(2));
              const vat = Number(row.vatAmount || 0);
              if (levies <= 0 && vat <= 0) return <span className="text-stone-400">—</span>;
              return (
                <div>
                  {levies > 0 ? formatCurrency(levies) : null}
                  {vat > 0 ? (
                    <p className="text-[11px] text-stone-400">VAT {formatCurrency(vat)}</p>
                  ) : null}
                </div>
              );
            },
          },
        ]
      : []),
    {
      title: "Platform fee",
      dataIndex: "platformServiceFeeAmount",
      align: "right",
      render: (amount?: number) => formatCurrency(amount),
    },
    {
      title: "Worker net",
      dataIndex: "artisanPayoutAmount",
      align: "right",
      render: (amount?: number) => formatCurrency(amount),
    },
    {
      title: "Opened",
      dataIndex: "createdAt",
      render: (value?: string) => formatDate(value),
    },
  ];

  return (
    <div>
      <PageHeader description="Escrow, completion, disputes and the two-step payout: approve, then release. Click a booking for its full money breakdown." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="w-full max-w-xs">
        <Input.Search
          allowClear
          placeholder="Booking number"
          onSearch={(value) => {
            setSearchTerm(value.trim());
            setPage(1);
          }}
        />
        </div>
        <Select
          allowClear
          placeholder="Work status"
          className="w-44"
          value={status}
          options={STATUSES.map((value) => ({ value, label: value.replaceAll("_", " ") }))}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <Select
          allowClear
          placeholder="Escrow"
          className="w-40"
          value={paymentStatus}
          options={PAYMENTS.map((value) => ({ value, label: value.replaceAll("_", " ") }))}
          onChange={(value) => {
            setPaymentStatus(value);
            setPage(1);
          }}
        />
        <Select
          allowClear
          placeholder="Payout"
          className="w-40"
          value={payoutStatus}
          options={PAYOUTS.map((value) => ({ value, label: value.replaceAll("_", " ") }))}
          onChange={(value) => {
            setPayoutStatus(value);
            setPage(1);
          }}
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-[#e7e2da] bg-white">
        <Table
          rowKey="_id"
          size="middle"
          loading={isLoading || isFetching}
          columns={columns}
          dataSource={bookings}
          scroll={{ x: 1180 }}
          onRow={(row) => ({ onClick: () => setSelected(row), className: "cursor-pointer" })}
          pagination={{
            current: page,
            pageSize: 12,
            total: data?.pagination?.total ?? 0,
            showSizeChanger: false,
            onChange: setPage,
          }}
        />
      </div>

      {linkedBookingId && linkedError && !linkedOnPage && !selected ? (
        <p className="mt-3 text-sm text-stone-500">
          The linked booking could not be opened. It may have been removed, or your account can&apos;t view it.
        </p>
      ) : null}

      <BookingDetailDrawer booking={drawerBooking} onClose={closeDrawer} />
    </div>
  );
}
