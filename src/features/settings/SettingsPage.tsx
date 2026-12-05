import { useState } from "react";
import { Alert, Button, InputNumber, Popconfirm, Select, Skeleton, Switch, Table, Tag } from "antd";
import { toast } from "sonner";
import { CreditCard, Gift, History, Percent, Wallet } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { apiErrorMessage, refName } from "@/lib/ref";
import {
  useGetSettingsQuery,
  useUpdateSettingsMutation,
  type FeeSettings,
  type PaymentSettings,
  type PayoutSettings,
  type PlatformSettings,
  type SettingsUpdate,
  type ReferralRewardSettings,
  type SettingsChange,
} from "@/redux/features/settings/settingsApi";

const FEE_FIELDS: { key: keyof FeeSettings; label: string; group: "tax" | "platform" }[] = [
  { key: "vatRate", label: "VAT", group: "tax" },
  { key: "nhilRate", label: "NHIL", group: "tax" },
  { key: "getFundRate", label: "GETFund levy", group: "tax" },
  { key: "platformFeeRate", label: "Platform fee (Nutsumo)", group: "platform" },
];

const FIELD_LABELS: Record<string, string> = {
  "fees.vatRate": "VAT %",
  "fees.nhilRate": "NHIL %",
  "fees.getFundRate": "GETFund %",
  "fees.platformFeeRate": "Platform fee %",
  "referral.enabled": "Referral programme on",
  "referral.referrerRewardPercent": "Referrer reward % of fee",
  "referral.refereeRewardPercent": "New user reward % of fee",
  "referral.maxCombinedPercent": "Max combined reward %",
  "referral.holdDays": "Reward hold (days)",
  "referral.autoApprove": "Auto-approve rewards",
  "referral.requireVerification": "Require verification",
  "referral.minimumJobAmount": "Minimum qualifying job (GH₵)",
  "referral.minimumWithdrawal": "Minimum referral withdrawal (GH₵)",
  "referral.monthlyReferralLimit": "Monthly referral limit",
  // Old referral keys, kept so earlier change-log entries still read well.
  "referral.qualifyOn": "Qualifies on (old)",
  "referral.customerRewardEnabled": "Customer reward on (old)",
  "referral.customerRewardValue": "Customer discount % (old)",
  "referral.customerMaxDiscount": "Customer discount cap (old)",
  "referral.artisanRewardEnabled": "Artisan reward on (old)",
  "referral.artisanRewardValue": "Artisan credit (old)",
  "payouts.minimumWithdrawal": "Minimum withdrawal",
  "payouts.maximumWithdrawal": "Maximum withdrawal",
  "payouts.withdrawalFeeFlat": "Withdrawal fee (GH₵)",
  "payouts.withdrawalFeeRate": "Withdrawal fee %",
  "payments.checkoutCurrency": "Checkout currency",
};

const DEFAULT_REFERRAL: ReferralRewardSettings = {
  enabled: true,
  referrerRewardPercent: 10,
  refereeRewardPercent: 10,
  maxCombinedPercent: 20,
  holdDays: 7,
  autoApprove: true,
  requireVerification: true,
  minimumJobAmount: 0,
  minimumWithdrawal: 20,
  monthlyReferralLimit: 0,
};

const REFERRAL_KEYS = Object.keys(DEFAULT_REFERRAL) as (keyof ReferralRewardSettings)[];

/** Only the current keys: older documents may still carry removed fields, which the server rejects. */
const pickReferral = (value?: Partial<ReferralRewardSettings> | null): ReferralRewardSettings =>
  Object.fromEntries(
    REFERRAL_KEYS.map((k) => [k, value?.[k] ?? DEFAULT_REFERRAL[k]]),
  ) as unknown as ReferralRewardSettings;

const DEFAULT_PAYOUTS: PayoutSettings = { minimumWithdrawal: 10, maximumWithdrawal: 0, withdrawalFeeFlat: 0, withdrawalFeeRate: 0 };

const changed = <T extends object>(before: T, after: T) =>
  Object.fromEntries(
    Object.entries(after).filter(([k, v]) => (before as Record<string, unknown>)[k] !== v),
  ) as Partial<T>;

export default function SettingsPage() {
  const { data, isLoading } = useGetSettingsQuery();
  const settings = data?.data;

  if (isLoading || !settings) {
    return (
      <div>
        <PageHeader description="Every charge on the platform: taxes, the platform fee, withdrawal limits and fees, checkout currency and referral rewards." />
        <GlassCard>
          <Skeleton active paragraph={{ rows: 8 }} />
        </GlassCard>
      </div>
    );
  }

  // Re-mount the form (fresh drafts) whenever the saved settings change.
  return <SettingsForm key={settings.updatedAt ?? settings._id} settings={settings} />;
}

function SettingsForm({ settings }: { settings: PlatformSettings }) {
  const [update, { isLoading: saving }] = useUpdateSettingsMutation();
  const [fees, setFees] = useState<FeeSettings>(settings.fees);
  const savedReferral = pickReferral(settings.referral);
  const [referral, setReferral] = useState<ReferralRewardSettings>(savedReferral);
  const savedPayouts = { ...DEFAULT_PAYOUTS, ...(settings.payouts || {}) };
  const savedPayments: PaymentSettings = { checkoutCurrency: settings.payments?.checkoutCurrency || "usd" };
  const [payouts, setPayouts] = useState<PayoutSettings>(savedPayouts);
  const [payments, setPayments] = useState<PaymentSettings>(savedPayments);
  const payoutChanges = changed(savedPayouts, payouts);
  const paymentChanges = changed(savedPayments, payments);
  const exampleWithdrawal = 500;
  const exampleFee = Math.min(
    exampleWithdrawal,
    Number((payouts.withdrawalFeeFlat + (exampleWithdrawal * payouts.withdrawalFeeRate) / 100).toFixed(2)),
  );
  const payoutError =
    payouts.maximumWithdrawal > 0 && payouts.maximumWithdrawal < payouts.minimumWithdrawal
      ? "The maximum withdrawal must be at least the minimum."
      : payouts.minimumWithdrawal > 0 && payouts.withdrawalFeeFlat >= payouts.minimumWithdrawal
        ? "The fixed fee must be lower than the minimum withdrawal."
        : null;

  const taxTotal = fees.vatRate + fees.nhilRate + fees.getFundRate;
  const totalDeduction = taxTotal + fees.platformFeeRate;
  const feeChanges = changed(settings.fees, fees);
  const example = 1000;
  const referralChanges = changed(savedReferral, referral);
  const combinedPercent = referral.referrerRewardPercent + referral.refereeRewardPercent;
  const referralError =
    referral.maxCombinedPercent > 20
      ? "The combined maximum cannot be more than 20% of the platform fee."
      : combinedPercent > referral.maxCombinedPercent
        ? `Referrer + new user (${combinedPercent}%) must not exceed the combined maximum (${referral.maxCombinedPercent}%).`
        : !Number.isInteger(referral.holdDays) || referral.holdDays < 0 || referral.holdDays > 365
          ? "The hold period must be a whole number of days between 0 and 365."
          : null;
  // The example uses the saved platform fee rate (from the fees card) so it matches what members see.
  const exampleFeeAmount = Number(((example * settings.fees.platformFeeRate) / 100).toFixed(2));
  const exampleReferrer = Number(((exampleFeeAmount * referral.referrerRewardPercent) / 100).toFixed(2));
  const exampleReferee = Number(((exampleFeeAmount * referral.refereeRewardPercent) / 100).toFixed(2));

  const save = async (body: SettingsUpdate, msg: string) => {
    try {
      await update(body).unwrap();
      toast.success(msg);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  const historyColumns = [
    {
      title: "When",
      dataIndex: "changedAt",
      width: 190,
      render: (v: string) => formatDateTime(v),
    },
    {
      title: "By",
      dataIndex: "changedBy",
      width: 160,
      render: (v: SettingsChange["changedBy"]) => refName(v),
    },
    {
      title: "Changes",
      dataIndex: "changes",
      render: (changes: SettingsChange["changes"]) => (
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(changes || {}).map(([key, c]) => (
            <Tag key={key}>
              {FIELD_LABELS[key] || key}: {String(c.from)} → {String(c.to)}
            </Tag>
          ))}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader description="Tax rates, the platform fee and referral rewards. New rates apply to bookings created after you save; existing bookings keep the rates they were created with." />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* FEES */}
        <GlassCard>
          <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <Percent size={16} className="text-primary" /> Taxes and platform fee
          </p>
          <p className="mb-4 text-xs text-stone-500">
            Deducted from the artisan&apos;s payout. Customers pay the agreed job amount.
          </p>

          <div className="space-y-3">
            {FEE_FIELDS.map((field, i) => (
              <div key={field.key}>
                {i === 0 && <p className="mb-1.5 text-xs font-semibold text-stone-500">Statutory taxes</p>}
                {field.group === "platform" && <p className="mb-1.5 mt-4 text-xs font-semibold text-stone-500">Nutsumo</p>}
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor={field.key} className="text-sm text-stone-700">{field.label}</label>
                  <InputNumber
                    id={field.key}
                    min={0}
                    max={100}
                    step={0.5}
                    value={fees[field.key]}
                    onChange={(v) => setFees({ ...fees, [field.key]: Number(v ?? 0) })}
                    addonAfter="%"
                    className="w-36"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-lg bg-stone-50 p-3 text-sm">
            <p className="flex justify-between"><span className="text-stone-600">Taxes</span><span className="font-semibold">{taxTotal.toFixed(2)}%</span></p>
            <p className="flex justify-between"><span className="text-stone-600">Platform fee</span><span className="font-semibold">{fees.platformFeeRate.toFixed(2)}%</span></p>
            <p className="flex justify-between border-t border-stone-200 pt-1.5 mt-1.5"><span className="font-semibold text-stone-900">Total deducted</span><span className="font-semibold">{totalDeduction.toFixed(2)}%</span></p>
            <p className="mt-2 text-xs text-stone-500">
              Example: on a {formatCurrency(example)} job the artisan receives{" "}
              <strong>{formatCurrency(Number((example * (1 - totalDeduction / 100)).toFixed(2)))}</strong>.
            </p>
          </div>

          {totalDeduction >= 100 && (
            <Alert className="mt-3" type="error" showIcon message="Taxes plus the platform fee must total less than 100%." />
          )}

          <div className="mt-4 flex justify-end gap-2">
            <Button disabled={!Object.keys(feeChanges).length} onClick={() => setFees(settings.fees)}>
              Reset
            </Button>
            <Popconfirm
              title="Save new rates?"
              description="Only bookings created from now on use the new rates."
              okText="Save"
              disabled={!Object.keys(feeChanges).length || totalDeduction >= 100}
              onConfirm={() => save({ fees: feeChanges }, "Fee rates saved")}
            >
              <Button type="primary" loading={saving} disabled={!Object.keys(feeChanges).length || totalDeduction >= 100}>
                Save rates
              </Button>
            </Popconfirm>
          </div>
        </GlassCard>

        {/* REFERRAL REWARDS */}
        <GlassCard>
          <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <Gift size={16} className="text-primary" /> Referral rewards
          </p>
          <p className="mb-4 text-xs text-stone-500">
            Customers and professionals earn a share of Nutsumo&apos;s platform fee (not the job value) when someone they
            referred completes their first qualifying job. Signing up alone earns nothing. Rewards go into a separate
            referral wallet. Changes apply to rewards created after saving.
          </p>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-stone-700">Referral programme on</span>
              <Switch checked={referral.enabled} onChange={(v) => setReferral({ ...referral, enabled: v })} />
            </div>

            <div className="rounded-lg border border-stone-200 p-3 space-y-2">
              <p className="font-medium text-stone-900">Reward split (% of the platform fee)</p>
              {(
                [
                  { key: "referrerRewardPercent", label: "Referrer (shared the link)" },
                  { key: "refereeRewardPercent", label: "New user (welcome reward)" },
                  { key: "maxCombinedPercent", label: "Combined maximum (≤ 20%)" },
                ] as { key: keyof ReferralRewardSettings; label: string }[]
              ).map((f) => (
                <div key={f.key} className="flex items-center justify-between gap-3">
                  <label htmlFor={`ref-${f.key}`} className="text-stone-600">{f.label}</label>
                  <InputNumber
                    id={`ref-${f.key}`}
                    min={0}
                    max={20}
                    step={0.5}
                    value={referral[f.key] as number}
                    onChange={(v) => setReferral({ ...referral, [f.key]: Number(v ?? 0) })}
                    addonAfter="%"
                    className="w-36"
                  />
                </div>
              ))}
              <p className="text-xs text-stone-500">
                Together {combinedPercent}% of {referral.maxCombinedPercent}% allowed.
              </p>
            </div>

            <div className="rounded-lg border border-stone-200 p-3 space-y-2">
              <p className="font-medium text-stone-900">Rules and fraud controls</p>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="ref-holdDays" className="text-stone-600">Hold before rewards can be withdrawn</label>
                <InputNumber
                  id="ref-holdDays"
                  min={0}
                  max={365}
                  precision={0}
                  value={referral.holdDays}
                  onChange={(v) => setReferral({ ...referral, holdDays: Number(v ?? 0) })}
                  addonAfter="days"
                  className="w-36"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-stone-600">
                  Auto-approve rewards after the hold
                  <span className="block text-xs text-stone-400">Off: every reward waits for an admin. Flagged ones always do.</span>
                </span>
                <Switch checked={referral.autoApprove} onChange={(v) => setReferral({ ...referral, autoApprove: v })} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-stone-600">
                  Require verification
                  <span className="block text-xs text-stone-400">Email for customers; identity too for professionals.</span>
                </span>
                <Switch
                  checked={referral.requireVerification}
                  onChange={(v) => setReferral({ ...referral, requireVerification: v })}
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="ref-minimumJobAmount" className="text-stone-600">Minimum qualifying job (0 = any)</label>
                <InputNumber
                  id="ref-minimumJobAmount"
                  min={0}
                  value={referral.minimumJobAmount}
                  onChange={(v) => setReferral({ ...referral, minimumJobAmount: Number(v ?? 0) })}
                  addonBefore="GH₵"
                  className="w-40"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="ref-minimumWithdrawal" className="text-stone-600">Minimum referral wallet withdrawal</label>
                <InputNumber
                  id="ref-minimumWithdrawal"
                  min={0}
                  value={referral.minimumWithdrawal}
                  onChange={(v) => setReferral({ ...referral, minimumWithdrawal: Number(v ?? 0) })}
                  addonBefore="GH₵"
                  className="w-40"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-stone-600">
                  Rewarded referrals per person per month
                  <span className="block text-xs text-stone-400">0 = no limit. Over the limit, rewards are held for review.</span>
                </span>
                <InputNumber
                  min={0}
                  precision={0}
                  value={referral.monthlyReferralLimit}
                  onChange={(v) => setReferral({ ...referral, monthlyReferralLimit: Number(v ?? 0) })}
                  className="w-36"
                />
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-lg bg-stone-50 p-3 text-xs text-stone-600">
            Example: on a {formatCurrency(example)} job the platform fee is{" "}
            <strong>{formatCurrency(exampleFeeAmount)}</strong> ({settings.fees.platformFeeRate}%); the referrer earns{" "}
            <strong>{formatCurrency(exampleReferrer)}</strong> and the new user{" "}
            <strong>{formatCurrency(exampleReferee)}</strong>.
          </div>

          {referralError && <Alert className="mt-3" type="error" showIcon message={referralError} />}

          <div className="mt-4 flex justify-end gap-2">
            <Button disabled={!Object.keys(referralChanges).length} onClick={() => setReferral(savedReferral)}>
              Reset
            </Button>
            <Popconfirm
              title="Save referral settings?"
              description="Applies to rewards created from now on."
              okText="Save"
              disabled={!Object.keys(referralChanges).length || !!referralError}
              onConfirm={() => save({ referral: referralChanges }, "Referral settings saved")}
            >
              <Button type="primary" loading={saving} disabled={!Object.keys(referralChanges).length || !!referralError}>
                Save rewards
              </Button>
            </Popconfirm>
          </div>
        </GlassCard>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* PAYOUTS */}
        <GlassCard>
          <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <Wallet size={16} className="text-primary" /> Withdrawals
          </p>
          <p className="mb-4 text-xs text-stone-500">
            Limits and fees for artisans moving their balance out. The fee is kept by Nutsumo; the rest is transferred.
          </p>
          <div className="space-y-3 text-sm">
            {(
              [
                { key: "minimumWithdrawal", label: "Minimum withdrawal", prefix: "GH₵" },
                { key: "maximumWithdrawal", label: "Maximum per withdrawal (0 = no limit)", prefix: "GH₵" },
                { key: "withdrawalFeeFlat", label: "Fixed fee per withdrawal", prefix: "GH₵" },
                { key: "withdrawalFeeRate", label: "Percentage fee", suffix: "%" },
              ] as { key: keyof PayoutSettings; label: string; prefix?: string; suffix?: string }[]
            ).map((f) => (
              <div key={f.key} className="flex items-center justify-between gap-3">
                <label htmlFor={f.key} className="text-stone-700">{f.label}</label>
                <InputNumber
                  id={f.key}
                  min={0}
                  max={f.suffix ? 100 : undefined}
                  step={f.suffix ? 0.5 : 1}
                  value={payouts[f.key]}
                  onChange={(v) => setPayouts({ ...payouts, [f.key]: Number(v ?? 0) })}
                  addonBefore={f.prefix}
                  addonAfter={f.suffix}
                  className="w-40"
                />
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-lg bg-stone-50 p-3 text-xs text-stone-600">
            Example: withdrawing {formatCurrency(exampleWithdrawal)} costs <strong>{formatCurrency(exampleFee)}</strong> and sends{" "}
            <strong>{formatCurrency(Number((exampleWithdrawal - exampleFee).toFixed(2)))}</strong>.
          </div>
          {payoutError && <Alert className="mt-3" type="error" showIcon message={payoutError} />}
          <div className="mt-4 flex justify-end gap-2">
            <Button disabled={!Object.keys(payoutChanges).length} onClick={() => setPayouts(savedPayouts)}>
              Reset
            </Button>
            <Popconfirm
              title="Save withdrawal settings?"
              description="Applies to withdrawals requested from now on."
              okText="Save"
              disabled={!Object.keys(payoutChanges).length || !!payoutError}
              onConfirm={() => save({ payouts: payoutChanges }, "Withdrawal settings saved")}
            >
              <Button type="primary" loading={saving} disabled={!Object.keys(payoutChanges).length || !!payoutError}>
                Save withdrawals
              </Button>
            </Popconfirm>
          </div>
        </GlassCard>

        {/* PAYMENTS */}
        <GlassCard>
          <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <CreditCard size={16} className="text-primary" /> Checkout
          </p>
          <p className="mb-4 text-xs text-stone-500">How customers are charged when they pay into escrow, and how withdrawals are sent.</p>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-stone-700">Stripe currency</span>
            <Select
              className="w-56"
              value={payments.checkoutCurrency}
              onChange={(v) => setPayments({ checkoutCurrency: v })}
              options={[
                { value: "ghs", label: "GHS (Ghana cedi)" },
                { value: "usd", label: "USD (US dollar)" },
              ]}
            />
          </div>
          <Alert
            className="mt-4"
            type="warning"
            showIcon
            message="Amounts are not converted"
            description="Job prices are in GH₵. With USD selected, a GH₵ 100 job is charged as $100. Switch to GHS once your Stripe account can charge and pay out in cedis."
          />
          <div className="mt-4 flex justify-end gap-2">
            <Button disabled={!Object.keys(paymentChanges).length} onClick={() => setPayments(savedPayments)}>
              Reset
            </Button>
            <Popconfirm
              title="Change the checkout currency?"
              description="New checkouts and withdrawals use this currency."
              okText="Change"
              disabled={!Object.keys(paymentChanges).length}
              onConfirm={() => save({ payments: paymentChanges }, "Checkout currency saved")}
            >
              <Button type="primary" loading={saving} disabled={!Object.keys(paymentChanges).length}>
                Save checkout
              </Button>
            </Popconfirm>
          </div>
        </GlassCard>
      </div>

      <GlassCard className="mt-5">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-stone-900">
          <History size={16} className="text-primary" /> Change history
          {settings.updatedAt ? (
            <span className="text-xs font-normal text-stone-500">
              · last saved {formatDateTime(settings.updatedAt)} by {refName(settings.updatedBy)}
            </span>
          ) : null}
        </p>
        <Table
          rowKey={(row) => row.changedAt}
          size="small"
          columns={historyColumns}
          dataSource={settings.changeLog ?? []}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          locale={{ emptyText: "No changes yet" }}
        />
      </GlassCard>
    </div>
  );
}
