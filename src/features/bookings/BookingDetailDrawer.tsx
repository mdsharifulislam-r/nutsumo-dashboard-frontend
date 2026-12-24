import { useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Button, Drawer, Input, Popconfirm, Radio, Tag } from "antd";
import { toast } from "sonner";
import { Scale } from "lucide-react";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { apiErrorMessage, refName } from "@/lib/ref";
import {
  useResolveDisputeMutation,
  type BookingRecord,
  type DisputeDecision,
} from "@/redux/features/operations/operationsApi";

const money = (n?: number | null) => formatCurrency(Number((n ?? 0).toFixed(2)));
const pct = (n?: number) => (typeof n === "number" ? ` (${Number(n.toFixed(2))}%)` : "");

const DECISIONS: { value: DisputeDecision; label: string; help: string }[] = [
  {
    value: "RELEASE_TO_ARTISAN",
    label: "Release to worker",
    help: "Marks the job completed. The worker's net payout becomes pending approval.",
  },
  {
    value: "REFUND_CUSTOMER",
    label: "Refund customer",
    help: "Full refund of what the customer paid. The booking and job are cancelled and no payout is made.",
  },
  {
    value: "RESUME_WORK",
    label: "Resume work",
    help: "Returns the booking to its stage before the dispute. Escrow stays held.",
  },
];

function Row({ label, value, strong, negative }: { label: string; value?: number | null; strong?: boolean; negative?: boolean }) {
  return (
    <div className="flex items-center justify-between py-1 text-sm">
      <span className={strong ? "font-semibold text-stone-900" : "text-stone-600"}>{label}</span>
      <span className={`tabular-nums ${strong ? "font-semibold" : ""} ${negative ? "text-rose-600" : "text-stone-900"}`}>
        {negative ? `− ${money(value)}` : money(value)}
      </span>
    </div>
  );
}

function DisputeForm({ booking, onDone }: { booking: BookingRecord; onDone: () => void }) {
  const [resolve, { isLoading }] = useResolveDisputeMutation();
  const [decision, setDecision] = useState<DisputeDecision>();
  const [notes, setNotes] = useState("");
  const paidWithPaystack = booking.paymentProvider === "paystack";
  const gateway = paidWithPaystack ? "PAYSTACK" : "STRIPE";
  const gatewayName = paidWithPaystack ? "Paystack" : "Stripe";
  const gatewayLinked = paidWithPaystack ? !!booking.paystackReference : !!booking.stripePaymentIntentId;
  const [refundMethod, setRefundMethod] = useState<"STRIPE" | "PAYSTACK" | "MANUAL">(gateway);
  const [refundReference, setRefundReference] = useState("");

  const paid = booking.amountPayable ?? (booking.totalAmount ?? 0) - (booking.discountAmount ?? 0);
  const manualMissingRef = decision === "REFUND_CUSTOMER" && refundMethod === "MANUAL" && !refundReference.trim();
  const canSubmit = !!decision && notes.trim().length >= 5 && !manualMissingRef;

  const submit = async () => {
    if (!decision) return;
    try {
      await resolve({
        id: booking._id,
        decision,
        notes: notes.trim(),
        ...(decision === "REFUND_CUSTOMER"
          ? { refundMethod, ...(refundMethod === "MANUAL" ? { refundReference: refundReference.trim() } : {}) }
          : {}),
      }).unwrap();
      toast.success("Dispute resolved. Both parties have been notified.");
      onDone();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
      <p className="mb-1 flex items-center gap-2 font-semibold text-stone-900">
        <Scale size={16} className="text-rose-600" /> Resolve dispute
      </p>
      <p className="mb-3 text-xs text-stone-600">
        Read the dispute reason, the delivery and the chat before deciding. The decision and your notes are shown to both parties.
      </p>

      <Radio.Group value={decision} onChange={(e) => setDecision(e.target.value)} className="w-full">
        <div className="space-y-2">
          {DECISIONS.map((d) => (
            <label key={d.value} className="flex cursor-pointer gap-2 rounded-lg border border-stone-200 bg-white p-2.5">
              <Radio value={d.value} />
              <span>
                <span className="block text-sm font-medium text-stone-900">{d.label}</span>
                <span className="block text-xs text-stone-500">{d.help}</span>
              </span>
            </label>
          ))}
        </div>
      </Radio.Group>

      {decision === "REFUND_CUSTOMER" && (
        <div className="mt-3 rounded-lg border border-stone-200 bg-white p-3 text-sm">
          <p className="mb-2 text-stone-700">Refund {money(paid)} by:</p>
          <Radio.Group value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)}>
            <Radio value={gateway}>
              {paidWithPaystack
                ? "Paystack (automatic, back to the customer's mobile money or card)"
                : "Stripe (automatic, to the customer's card)"}
            </Radio>
            <Radio value="MANUAL">Manual (bank or mobile money, already sent)</Radio>
          </Radio.Group>
          {refundMethod === "MANUAL" && (
            <Input
              className="mt-2"
              placeholder="Transfer reference (required)"
              value={refundReference}
              onChange={(e) => setRefundReference(e.target.value)}
              maxLength={200}
            />
          )}
          {refundMethod === gateway && !gatewayLinked && (
            <Alert
              className="mt-2"
              type="warning"
              showIcon
              title={`No ${gatewayName} payment is linked to this booking. If the ${gatewayName} refund fails, refund manually and record the reference.`}
            />
          )}
        </div>
      )}

      <Input.TextArea
        className="mt-3"
        rows={3}
        placeholder="Explain the decision (shown to both parties)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        maxLength={2000}
        showCount
      />

      <div className="mt-3 flex justify-end">
        <Popconfirm
          title="Confirm this decision?"
          description="This cannot be undone from the dashboard."
          okText="Resolve"
          disabled={!canSubmit}
          onConfirm={submit}
        >
          <Button type="primary" danger={decision === "REFUND_CUSTOMER"} loading={isLoading} disabled={!canSubmit}>
            Resolve dispute
          </Button>
        </Popconfirm>
      </div>
    </div>
  );
}

export function BookingDetailDrawer({ booking, onClose }: { booking: BookingRecord | null; onClose: () => void }) {
  const b = booking;
  // VAT is no longer charged; old bookings paid out before it was removed still carry it (shown as legacy).
  const legacyVat = b?.vatAmount ?? 0;
  const nhil = b?.nhilAmount ?? 0;
  const getFund = b?.getFundLevyAmount ?? 0;
  // Nutsumo no longer charges taxes; only older bookings carry them, so the block shows only when > 0.
  const taxes = Number((legacyVat + nhil + getFund).toFixed(2));
  const discount = b?.discountAmount ?? 0;
  const rewardDiscount = b?.rewardDiscount ?? 0;
  const otherDiscount = Math.max(0, Number((discount - rewardDiscount).toFixed(2)));
  const paid = b ? b.amountPayable ?? (b.totalAmount ?? 0) - discount : 0;

  return (
    <Drawer
      open={!!b}
      onClose={onClose}
      size={560}
      title={b ? `Booking ${b.bookingNumber || b._id.slice(-6)}` : "Booking"}
    >
      {b && (
        <div className="space-y-5 text-sm">
          <div className="flex flex-wrap gap-2">
            <Tag>{b.status.replaceAll("_", " ")}</Tag>
            {b.paymentStatus ? <Tag>Escrow: {b.paymentStatus.replaceAll("_", " ")}</Tag> : null}
            {b.payoutStatus ? <Tag>Payout: {b.payoutStatus}</Tag> : null}
            {b.recurringPlan ? (
              <Link to={`/recurring?plan=${b.recurringPlan}`} onClick={onClose}>
                <Tag color="purple" className="cursor-pointer">
                  Repeat visit{b.occurrenceNumber ? ` #${b.occurrenceNumber}` : ""} · view plan
                </Tag>
              </Link>
            ) : null}
            {b.disputeStatus && b.disputeStatus !== "NONE" ? (
              <Tag color={b.disputeStatus === "OPEN" ? "red" : "green"}>Dispute {b.disputeStatus.toLowerCase()}</Tag>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-stone-500">Customer</p>
              <p className="font-medium text-stone-900">{refName(b.customer)}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Worker</p>
              <p className="font-medium text-stone-900">{refName(b.artisan)}</p>
            </div>
            <div className="col-span-2">
              <p className="text-xs text-stone-500">Job</p>
              <p className="font-medium text-stone-900">{refName(b.job)}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Paid</p>
              <p className="text-stone-800">{formatDateTime(b.paidAt)}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Delivered</p>
              <p className="text-stone-800">
                {formatDateTime(b.deliveredAt)}
                {b.revisionCount ? ` · ${b.revisionCount} revision(s)` : ""}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 p-3">
            <p className="mb-1 text-xs font-semibold text-stone-500">Money</p>
            <Row label="Agreed job amount" value={b.totalAmount} />
            {rewardDiscount > 0 && (
              <Row
                label={`Nutsumo Rewards${b.rewardPointsRedeemed ? ` (${b.rewardPointsRedeemed.toLocaleString()} pts)` : ""}, Nutsumo-funded`}
                value={rewardDiscount}
                negative
              />
            )}
            {otherDiscount > 0 && <Row label="Referral discount (legacy, Nutsumo-funded)" value={otherDiscount} negative />}
            <Row label="Customer paid into escrow" value={paid} strong />
            {taxes > 0 && (
              <div className="my-2 rounded-lg bg-stone-50 px-3 py-1">
                <p className="pt-1 text-xs font-semibold text-stone-500">Taxes (older bookings)</p>
                {legacyVat > 0 && <Row label={`VAT${pct(b.vatRate)}`} value={legacyVat} negative />}
                {nhil > 0 && <Row label={`NHIL${pct(b.nhilRate)}`} value={nhil} negative />}
                {getFund > 0 && <Row label={`GETFund${pct(b.getFundLevyRate)}`} value={getFund} negative />}
                <Row label="Taxes total" value={taxes} />
              </div>
            )}
            <div className={`${taxes > 0 ? "" : "mt-2 "}rounded-lg bg-stone-50 px-3 py-1`}>
              <p className="pt-1 text-xs font-semibold text-stone-500">Nutsumo</p>
              <Row label={`Platform fee${pct(b.platformServiceFeeRate)}`} value={b.platformServiceFeeAmount} negative />
            </div>
            <div className="mt-2 border-t border-stone-100 pt-1">
              <Row label="Worker net payout" value={b.artisanPayoutAmount} strong />
            </div>
            {b.refundAmount ? <Row label="Refunded to customer" value={b.refundAmount} /> : null}
            {b.rewardPointsEarned ? (
              <p className="pt-1 text-xs text-emerald-700">
                Customer earned +{b.rewardPointsEarned.toLocaleString()} Nutsumo Rewards points on this job.
              </p>
            ) : null}
          </div>

          {b.deliveryNotes ? (
            <div>
              <p className="text-xs font-semibold text-stone-500">Delivery note</p>
              <p className="whitespace-pre-line text-stone-700">{b.deliveryNotes}</p>
            </div>
          ) : null}
          {b.revisionNotes ? (
            <div>
              <p className="text-xs font-semibold text-stone-500">Latest revision request</p>
              <p className="whitespace-pre-line text-stone-700">{b.revisionNotes}</p>
            </div>
          ) : null}

          {b.disputeReason ? (
            <div className="rounded-lg bg-rose-50 p-3">
              <p className="text-xs font-semibold text-rose-700">
                Dispute reason{b.disputedAt ? ` · ${formatDateTime(b.disputedAt)}` : ""}
                {b.statusBeforeDispute ? ` · was ${b.statusBeforeDispute.replaceAll("_", " ").toLowerCase()}` : ""}
              </p>
              <p className="mt-1 whitespace-pre-line text-stone-800">{b.disputeReason}</p>
            </div>
          ) : null}

          {b.disputeResolution ? (
            <div className="rounded-lg bg-emerald-50 p-3">
              <p className="text-xs font-semibold text-emerald-700">
                Resolved: {b.disputeResolution.decision.replaceAll("_", " ").toLowerCase()} · by{" "}
                {refName(b.disputeResolution.resolvedBy)} · {formatDateTime(b.disputeResolution.resolvedAt)}
              </p>
              {b.disputeResolution.notes ? (
                <p className="mt-1 whitespace-pre-line text-stone-800">{b.disputeResolution.notes}</p>
              ) : null}
              {b.disputeResolution.refundAmount ? (
                <p className="mt-1 text-xs text-stone-600">
                  Refunded {money(b.disputeResolution.refundAmount)}
                  {b.disputeResolution.refundReference ? ` · ref ${b.disputeResolution.refundReference}` : ""}
                </p>
              ) : null}
            </div>
          ) : null}

          {b.status === "DISPUTED" && <DisputeForm key={b._id} booking={b} onDone={onClose} />}
        </div>
      )}
    </Drawer>
  );
}
