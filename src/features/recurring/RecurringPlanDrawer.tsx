import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Alert, Button, Drawer, Empty, Input, Popconfirm, Skeleton, Tag } from "antd";
import { CreditCard } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { apiErrorMessage, refId, refName } from "@/lib/ref";
import {
  PLAN_STATUS_META,
  scheduleText,
  useCancelRecurringPlanMutation,
  useGetRecurringPlanQuery,
  type RecurringVisit,
} from "@/redux/features/recurring/recurringApi";

const CLOSED = ["CANCELLED", "DECLINED", "ENDED"];

function tone(value?: string) {
  if (!value) return "default";
  if (["COMPLETED", "PAID", "RELEASED", "ESCROW_HELD"].includes(value)) return "success";
  if (["CANCELLED", "REFUNDED", "REJECTED", "DISPUTED"].includes(value)) return "error";
  if (["AWAITING_PAYMENT", "PENDING", "UNPAID", "REVISION_REQUESTED"].includes(value)) return "warning";
  return "processing";
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs text-stone-500">{label}</p>
      <div className="text-stone-900">{children}</div>
    </div>
  );
}

function VisitRow({ visit }: { visit: RecurringVisit }) {
  const paid = visit.amountPayable ?? visit.totalAmount;
  return (
    <div className="flex items-start justify-between gap-3 border-b border-stone-100 py-2.5 last:border-b-0">
      <div className="min-w-0">
        <p className="font-medium text-stone-900">
          Visit {visit.occurrenceNumber ?? "—"}
          <span className="ml-2 text-xs font-normal text-stone-500">
            {visit.scheduledFor ? formatDate(visit.scheduledFor, "ddd, MMM D, YYYY") : formatDate(visit.createdAt)}
          </span>
        </p>
        <p className="text-xs text-stone-500">
          {visit.bookingNumber ? `Booking ${visit.bookingNumber}` : visit._id.slice(-6)}
          {visit.paidAt ? ` · paid ${formatDateTime(visit.paidAt)}` : ""}
          {visit.paymentSource === "AUTO" ? " · auto-pay" : ""}
        </p>
        <div className="mt-1 flex flex-wrap gap-1">
          <Tag color={tone(visit.status)}>{visit.status.replaceAll("_", " ")}</Tag>
          {visit.paymentStatus ? <Tag color={tone(visit.paymentStatus)}>Escrow: {visit.paymentStatus.replaceAll("_", " ")}</Tag> : null}
          {visit.payoutStatus && visit.status === "COMPLETED" ? (
            <Tag color={tone(visit.payoutStatus)}>Payout: {visit.payoutStatus}</Tag>
          ) : null}
        </div>
      </div>
      <span className="shrink-0 tabular-nums text-stone-900">{formatCurrency(paid)}</span>
    </div>
  );
}

export function RecurringPlanDrawer({ planId, onClose }: { planId: string | null; onClose: () => void }) {
  const { data, isLoading, isError, error } = useGetRecurringPlanQuery(planId ?? "", { skip: !planId });
  const [cancelPlan, { isLoading: cancelling }] = useCancelRecurringPlanMutation();
  const [reason, setReason] = useState("");
  const plan = planId ? data?.data : undefined;
  const meta = plan ? PLAN_STATUS_META[plan.status] : undefined;
  const visits = plan?.visits ?? [];
  const paidVisits = visits.filter((v) => v.paymentStatus === "ESCROW_HELD" || v.paymentStatus === "PAID");
  const collected = paidVisits.reduce((sum, v) => sum + (v.amountPayable ?? v.totalAmount ?? 0), 0);
  const cancelledByName = plan?.cancelledBy && typeof plan.cancelledBy === "object" ? plan.cancelledBy : null;

  const cancel = async () => {
    if (!plan) return;
    try {
      await cancelPlan({ id: plan._id, reason: reason.trim() }).unwrap();
      toast.success("Plan cancelled. The customer and the pro have been told.");
      setReason("");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  return (
    <Drawer open={!!planId} onClose={onClose} size={580} title={plan ? plan.title : "Repeat plan"}>
      {isLoading ? <Skeleton active paragraph={{ rows: 10 }} /> : null}
      {isError ? <Alert type="error" showIcon title={apiErrorMessage(error, "Could not load this plan")} /> : null}

      {plan && (
        <div className="space-y-5 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Tag color={meta?.color}>{meta?.label ?? plan.status}</Tag>
            <Tag>{scheduleText(plan)}</Tag>
            {plan.autoPay ? <Tag color="magenta">Auto-pay on</Tag> : <Tag>Auto-pay off</Tag>}
          </div>

          {plan.lastPaymentError && !CLOSED.includes(plan.status) ? (
            <Alert
              type="error"
              showIcon
              title="The last automatic payment failed"
              description={`${plan.lastPaymentError} The customer has been asked to pay this visit by hand.`}
            />
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Customer">
              <Link to={`/users/${refId(plan.customer)}`} className="font-medium text-stone-900 hover:underline">
                {refName(plan.customer)}
              </Link>
              {plan.customer?.phone ? <p className="text-xs text-stone-500">{plan.customer.phone}</p> : null}
            </Field>
            <Field label="Pro">
              <Link to={`/artisans/${refId(plan.artisan)}`} className="font-medium text-stone-900 hover:underline">
                {refName(plan.artisan)}
              </Link>
              {plan.artisan?.phone ? <p className="text-xs text-stone-500">{plan.artisan.phone}</p> : null}
            </Field>
            <Field label="Service">
              {refName(plan.service, refName(plan.category, plan.customServiceName || "—"))}
            </Field>
            <Field label="Place">{plan.location || "—"}</Field>
            <Field label="Price per visit">
              <span className="font-semibold">{formatCurrency(plan.amount)}</span>
            </Field>
            <Field label="Started">{formatDate(plan.startDate)}</Field>
            <Field label="Ends">{plan.endDate ? formatDate(plan.endDate) : "No end date"}</Field>
            <Field label="Next visit">
              {plan.status === "ACTIVE" && plan.nextRunAt ? formatDate(plan.nextRunAt, "ddd, MMM D, YYYY") : "—"}
            </Field>
            <Field label="Created">{formatDateTime(plan.createdAt)}</Field>
            <Field label="Pro replied">{formatDateTime(plan.respondedAt)}</Field>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl border border-stone-200 p-3 text-center">
            <div>
              <p className="text-lg font-semibold tabular-nums text-stone-900">{plan.occurrences ?? 0}</p>
              <p className="text-xs text-stone-500">Visits booked</p>
            </div>
            <div>
              <p className="text-lg font-semibold tabular-nums text-stone-900">{paidVisits.length}</p>
              <p className="text-xs text-stone-500">Paid</p>
            </div>
            <div>
              <p className="text-lg font-semibold tabular-nums text-stone-900">{formatCurrency(collected)}</p>
              <p className="text-xs text-stone-500">Collected</p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-stone-50 px-3 py-2 text-stone-700">
            <CreditCard size={16} className="text-stone-500" />
            {plan.savedCard?.last4 ? (
              <span>
                Customer card on file: {plan.savedCard.brand ? plan.savedCard.brand.toUpperCase() : "Card"} ••••{" "}
                {plan.savedCard.last4}
                {plan.savedCard.expMonth ? ` · exp ${plan.savedCard.expMonth}/${plan.savedCard.expYear}` : ""}
              </span>
            ) : (
              <span>No saved card. The customer pays each visit by hand.</span>
            )}
          </div>

          {plan.notes ? (
            <Field label="Customer notes">
              <p className="whitespace-pre-line text-stone-700">{plan.notes}</p>
            </Field>
          ) : null}
          {plan.description ? (
            <Field label="Job description">
              <p className="whitespace-pre-line text-stone-700">{plan.description}</p>
            </Field>
          ) : null}

          {plan.declineReason ? (
            <div className="rounded-lg bg-stone-100 p-3">
              <p className="text-xs font-semibold text-stone-600">Pro declined · {formatDateTime(plan.respondedAt)}</p>
              <p className="mt-1 text-stone-800">{plan.declineReason}</p>
            </div>
          ) : null}
          {plan.status === "CANCELLED" ? (
            <div className="rounded-lg bg-rose-50 p-3">
              <p className="text-xs font-semibold text-rose-700">
                Cancelled {formatDateTime(plan.cancelledAt)}
                {cancelledByName
                  ? ` · by ${
                      cancelledByName.role === "ADMIN" || cancelledByName.role === "SUPER_ADMIN"
                        ? `admin (${cancelledByName.name || "—"})`
                        : refId(cancelledByName) === refId(plan.customer)
                          ? "the customer"
                          : "the pro"
                    }`
                  : ""}
              </p>
              {plan.cancelReason ? <p className="mt-1 text-stone-800">{plan.cancelReason}</p> : null}
            </div>
          ) : null}

          <div>
            <p className="mb-1 text-xs font-semibold text-stone-500">Visits ({visits.length})</p>
            <div className="rounded-xl border border-stone-200 px-3">
              {visits.length ? (
                visits.map((v) => <VisitRow key={v._id} visit={v} />)
              ) : (
                <Empty className="py-4" image={Empty.PRESENTED_IMAGE_SIMPLE} description="No visits booked yet" />
              )}
            </div>
            <p className="mt-1 text-xs text-stone-400">
              Each visit is a normal booking. Approve and release its payout from Bookings.
            </p>
          </div>

          {!CLOSED.includes(plan.status) ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
              <p className="font-semibold text-stone-900">Cancel this plan</p>
              <p className="mb-3 text-xs text-stone-600">
                No more visits will be booked. Unpaid visits are cancelled. Paid visits stay in escrow and follow the
                normal booking rules. The customer and the pro both get a notification.
              </p>
              <Input.TextArea
                rows={2}
                placeholder="Reason (shown to the customer and the pro)"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
                showCount
              />
              <div className="mt-3 flex justify-end">
                <Popconfirm
                  title="Cancel this plan?"
                  description="This can't be undone."
                  okText="Cancel plan"
                  okButtonProps={{ danger: true }}
                  cancelText="Keep it"
                  disabled={reason.trim().length < 5}
                  onConfirm={cancel}
                >
                  <Button danger loading={cancelling} disabled={reason.trim().length < 5}>
                    Cancel plan
                  </Button>
                </Popconfirm>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </Drawer>
  );
}
