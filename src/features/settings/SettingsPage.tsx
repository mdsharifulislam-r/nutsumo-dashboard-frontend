import { useState } from "react";
import { Alert, Button, InputNumber, Popconfirm, Select, Skeleton, Switch, Table, Tag } from "antd";
import { toast } from "sonner";
import { Award, CreditCard, Gift, History, Percent, Wallet } from "lucide-react";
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
  type RewardSettings,
  type SettingsChange,
} from "@/redux/features/settings/settingsApi";

const FIELD_LABELS: Record<string, string> = {
  // VAT was removed; kept so earlier change-log entries still read well.
  "fees.vatRate": "VAT % (removed)",
  // Taxes were removed; kept so earlier change-log entries still read well.
  "fees.nhilRate": "NHIL % (removed)",
  "fees.getFundRate": "GETFund % (removed)",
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
  "referral.artisanRewardEnabled": "Worker reward on (old)",
  "referral.artisanRewardValue": "Worker credit (old)",
  "payouts.minimumWithdrawal": "Minimum withdrawal",
  "payouts.maximumWithdrawal": "Maximum withdrawal",
  "payouts.withdrawalFeeFlat": "Withdrawal fee (GH₵)",
  "payouts.withdrawalFeeRate": "Withdrawal fee %",
  "payments.checkoutCurrency": "Checkout currency",
  "payments.stripeEnabled": "Stripe checkout on",
  "payments.paystackEnabled": "Paystack checkout on",
  "rewards.enabled": "Nutsumo Rewards on",
  "rewards.pointsPerCedi": "Points per GH₵1",
  "rewards.pointValue": "Point value (GH₵)",
  "rewards.minRedeemPoints": "Minimum points to spend",
  "rewards.maxRedeemPercent": "Max % of booking paid with points",
  "rewards.welcomeBonusPoints": "Welcome bonus points",
  "rewards.silverThreshold": "Silver from (lifetime points)",
  "rewards.goldThreshold": "Gold from (lifetime points)",
  "rewards.silverMultiplier": "Silver multiplier",
  "rewards.goldMultiplier": "Gold multiplier",
};

const DEFAULT_REWARDS: RewardSettings = {
  enabled: true,
  pointsPerCedi: 1,
  pointValue: 0.01,
  minRedeemPoints: 500,
  maxRedeemPercent: 10,
  welcomeBonusPoints: 100,
  silverThreshold: 1000,
  goldThreshold: 5000,
  silverMultiplier: 1.25,
  goldMultiplier: 1.5,
};

const REWARD_KEYS = Object.keys(DEFAULT_REWARDS) as (keyof RewardSettings)[];

const pickRewards = (value?: Partial<RewardSettings> | null): RewardSettings =>
  Object.fromEntries(REWARD_KEYS.map((k) => [k, value?.[k] ?? DEFAULT_REWARDS[k]])) as unknown as RewardSettings;

const REWARD_NUMBER_FIELDS: {
  key: Exclude<keyof RewardSettings, "enabled">;
  label: string;
  help: string;
  min: number;
  max: number;
  step: number;
  integer?: boolean;
  prefix?: string;
  suffix?: string;
}[] = [
  { key: "pointsPerCedi", label: "Points per GH₵1", help: "Earned on the job amount, before the tier multiplier.", min: 0, max: 100, step: 0.5 },
  { key: "pointValue", label: "Value of one point", help: "What one point takes off the bill.", min: 0, max: 100, step: 0.001, prefix: "GH₵" },
  { key: "minRedeemPoints", label: "Minimum points to spend", help: "Fewest points usable at checkout.", min: 0, max: 10_000_000, step: 50, integer: true, suffix: "pts" },
  { key: "maxRedeemPercent", label: "Max share of a booking", help: "Cap on the discount per booking.", min: 0, max: 100, step: 1, suffix: "%" },
  { key: "welcomeBonusPoints", label: "Welcome bonus", help: "Given once, when the account is first opened.", min: 0, max: 1_000_000, step: 10, integer: true, suffix: "pts" },
];

const REWARD_TIER_FIELDS: typeof REWARD_NUMBER_FIELDS = [
  { key: "silverThreshold", label: "Silver from", help: "Lifetime points.", min: 0, max: 100_000_000, step: 100, integer: true, suffix: "pts" },
  { key: "silverMultiplier", label: "Silver multiplier", help: "1–10.", min: 1, max: 10, step: 0.05, prefix: "×" },
  { key: "goldThreshold", label: "Gold from", help: "Lifetime points, above Silver.", min: 0, max: 100_000_000, step: 100, integer: true, suffix: "pts" },
  { key: "goldMultiplier", label: "Gold multiplier", help: "1–10, at least Silver's.", min: 1, max: 10, step: 0.05, prefix: "×" },
];

/** Same rules as the server's settings validation. */
const rewardsErrorFor = (r: RewardSettings): string | null => {
  for (const f of [...REWARD_NUMBER_FIELDS, ...REWARD_TIER_FIELDS]) {
    const v = r[f.key];
    if (!Number.isFinite(v) || v < f.min || v > f.max) return `${f.label} must be between ${f.min} and ${f.max.toLocaleString()}.`;
    if (f.integer && !Number.isInteger(v)) return `${f.label} must be a whole number.`;
  }
  if (r.goldThreshold <= r.silverThreshold) return "Gold must start at more lifetime points than Silver.";
  if (r.goldMultiplier < r.silverMultiplier) return "The Gold multiplier must be at least the Silver multiplier.";
  return null;
};

/** Only the platform fee is editable: taxes (NHIL, GETFund, VAT) are no longer charged and never sent. */
type EditableFees = Pick<FeeSettings, "platformFeeRate">;
const pickFees = (value?: Partial<FeeSettings> | null): EditableFees => ({
  platformFeeRate: Number(value?.platformFeeRate ?? 0),
});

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

function GatewayRow({
  name,
  help,
  configured,
  checked,
  onChange,
}: {
  name: string;
  help: string;
  configured: boolean;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-stone-200 p-3">
      <div>
        <p className="flex items-center gap-2 font-medium text-stone-900">
          {name}
          {configured ? (
            <Tag color={checked ? "green" : "default"}>{checked ? "On" : "Off"}</Tag>
          ) : (
            <Tag color="orange">Key not set on server</Tag>
          )}
        </p>
        <p className="mt-0.5 text-xs text-stone-500">{help}</p>
      </div>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

export default function SettingsPage() {
  const { data, isLoading } = useGetSettingsQuery();
  const settings = data?.data;

  if (isLoading || !settings) {
    return (
      <div>
        <PageHeader description="Every charge on the platform: the platform fee, withdrawal limits and fees, checkout currency, referral rewards and Nutsumo Rewards points." />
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
  const savedFees = pickFees(settings.fees);
  const [fees, setFees] = useState<EditableFees>(savedFees);
  const savedRewards = pickRewards(settings.rewards);
  const [rewards, setRewards] = useState<RewardSettings>(savedRewards);
  const rewardChanges = changed(savedRewards, rewards);
  const rewardsError = rewardsErrorFor(rewards);
  const rewardExampleJob = 200;
  const rewardExampleEarned = Math.floor(rewardExampleJob * rewards.pointsPerCedi);
  const rewardExampleSpend = Math.max(rewards.minRedeemPoints, 1);
  const rewardExampleOff = Number((rewardExampleSpend * rewards.pointValue).toFixed(2));
  const rewardExampleCap = Number(((rewardExampleJob * rewards.maxRedeemPercent) / 100).toFixed(2));
  const savedReferral = pickReferral(settings.referral);
  const [referral, setReferral] = useState<ReferralRewardSettings>(savedReferral);
  const savedPayouts = { ...DEFAULT_PAYOUTS, ...(settings.payouts || {}) };
  const savedPayments: PaymentSettings = {
    checkoutCurrency: settings.payments?.checkoutCurrency || "usd",
    stripeEnabled: settings.payments?.stripeEnabled ?? true,
    paystackEnabled: settings.payments?.paystackEnabled ?? true,
  };
  const stripeConfigured = !!settings.payments?.stripeConfigured;
  const paystackConfigured = !!settings.payments?.paystackConfigured;
  const [payouts, setPayouts] = useState<PayoutSettings>(savedPayouts);
  const [payments, setPayments] = useState<PaymentSettings>(savedPayments);
  const payoutChanges = changed(savedPayouts, payouts);
  const paymentChanges = changed(savedPayments, payments);
  const stripeLive = payments.stripeEnabled && stripeConfigured;
  const paystackLive = payments.paystackEnabled && paystackConfigured;
  const paymentsError =
    (stripeConfigured || paystackConfigured) && !stripeLive && !paystackLive
      ? "Customers can't pay with every gateway off. Keep at least one set-up gateway on."
      : null;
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

  const totalDeduction = fees.platformFeeRate;
  const feeChanges = changed(savedFees, fees);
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
      <PageHeader description="The platform fee, referral rewards and Nutsumo Rewards points. A new fee applies to bookings created after you save; existing bookings keep the rate they were created with." />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* FEES */}
        <GlassCard>
          <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <Percent size={16} className="text-primary" /> Platform fee
          </p>
          <p className="mb-4 text-xs text-stone-500">
            Nutsumo&apos;s fee, deducted from the worker&apos;s payout. Customers pay the agreed job amount. Nutsumo
            does not charge taxes (no VAT, NHIL or GETFund) on new bookings.
          </p>

          <div className="flex items-center justify-between gap-3">
            <label htmlFor="platformFeeRate" className="text-sm text-stone-700">Platform fee (Nutsumo)</label>
            <InputNumber
              id="platformFeeRate"
              min={0}
              max={100}
              step={0.5}
              value={fees.platformFeeRate}
              onChange={(v) => setFees({ ...fees, platformFeeRate: Number(v ?? 0) })}
              addonAfter="%"
              className="w-36"
            />
          </div>

          <div className="mt-4 rounded-lg bg-stone-50 p-3 text-sm">
            <p className="flex justify-between"><span className="font-semibold text-stone-900">Total deducted</span><span className="font-semibold">{totalDeduction.toFixed(2)}%</span></p>
            <p className="mt-2 text-xs text-stone-500">
              Example: on a {formatCurrency(example)} job the worker receives{" "}
              <strong>{formatCurrency(Number((example * (1 - totalDeduction / 100)).toFixed(2)))}</strong>.
            </p>
          </div>

          {totalDeduction >= 100 && (
            <Alert className="mt-3" type="error" showIcon title="The platform fee must be less than 100%." />
          )}

          <div className="mt-4 flex justify-end gap-2">
            <Button disabled={!Object.keys(feeChanges).length} onClick={() => setFees(savedFees)}>
              Reset
            </Button>
            <Popconfirm
              title="Save the new fee?"
              description="Only bookings created from now on use the new rate."
              okText="Save"
              disabled={!Object.keys(feeChanges).length || totalDeduction >= 100}
              onConfirm={() => save({ fees: feeChanges }, "Platform fee saved")}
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
            Customers and workers earn a share of Nutsumo&apos;s platform fee (not the job value) when someone they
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
                  <span className="block text-xs text-stone-400">Email for customers; identity too for workers.</span>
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

          {referralError && <Alert className="mt-3" type="error" showIcon title={referralError} />}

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
            Limits and fees for workers moving their balance out. The fee is kept by Nutsumo; the rest is transferred.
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
          {payoutError && <Alert className="mt-3" type="error" showIcon title={payoutError} />}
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
          <p className="mb-4 text-xs text-stone-500">
            How customers pay into escrow and how withdrawals are sent. When both gateways are on, customers choose at checkout.
          </p>
          <div className="space-y-3 text-sm">
            <GatewayRow
              name="Paystack"
              help="Mobile money (MTN, Telecel, AirtelTigo) and cards in GH₵. Also sends withdrawals to mobile money and bank accounts."
              configured={paystackConfigured}
              checked={payments.paystackEnabled}
              onChange={(v) => setPayments({ ...payments, paystackEnabled: v })}
            />
            <GatewayRow
              name="Stripe"
              help="Cards, in the currency below. Withdrawals go to the professional's connected Stripe account."
              configured={stripeConfigured}
              checked={payments.stripeEnabled}
              onChange={(v) => setPayments({ ...payments, stripeEnabled: v })}
            />
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 text-sm">
            <span className="text-stone-700">Stripe currency</span>
            <Select
              className="w-56"
              value={payments.checkoutCurrency}
              onChange={(v) => setPayments({ ...payments, checkoutCurrency: v })}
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
            title="Amounts are not converted"
            description="Applies to Stripe only; Paystack always charges in GH₵. Job prices are in GH₵. With USD selected, a GH₵ 100 job is charged as $100 on Stripe. Switch to GHS once your Stripe account can charge and pay out in cedis."
          />
          {paymentsError && <Alert className="mt-3" type="error" showIcon title={paymentsError} />}
          <div className="mt-4 flex justify-end gap-2">
            <Button disabled={!Object.keys(paymentChanges).length} onClick={() => setPayments(savedPayments)}>
              Reset
            </Button>
            <Popconfirm
              title="Save checkout settings?"
              description="New checkouts and withdrawals use these settings."
              okText="Save"
              disabled={!Object.keys(paymentChanges).length || !!paymentsError}
              onConfirm={() => save({ payments: paymentChanges }, "Checkout settings saved")}
            >
              <Button type="primary" loading={saving} disabled={!Object.keys(paymentChanges).length || !!paymentsError}>
                Save checkout
              </Button>
            </Popconfirm>
          </div>
        </GlassCard>
      </div>

      {/* NUTSUMO REWARDS */}
      <GlassCard className="mt-5" id="rewards">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-stone-900">
            <Award size={16} className="text-primary" /> Nutsumo Rewards
          </p>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-stone-700">Programme on</span>
            <Switch checked={rewards.enabled} onChange={(v) => setRewards({ ...rewards, enabled: v })} />
          </div>
        </div>
        <p className="mb-4 text-xs text-stone-500">
          Customers earn points when a job is completed and paid out, and spend them as a checkout discount. Nutsumo pays
          the discount; the worker&apos;s payout never changes. Tiers go by lifetime points. Changes apply to points
          earned and spent after saving.
        </p>

        <div className="grid grid-cols-1 gap-4 text-sm lg:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-stone-200 p-3">
            <p className="font-medium text-stone-900">Earning and spending</p>
            {REWARD_NUMBER_FIELDS.map((f) => (
              <div key={f.key} className="flex items-center justify-between gap-3">
                <label htmlFor={`rw-${f.key}`} className="text-stone-600">
                  {f.label}
                  <span className="block text-xs text-stone-400">{f.help}</span>
                </label>
                <InputNumber
                  id={`rw-${f.key}`}
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  precision={f.integer ? 0 : undefined}
                  value={rewards[f.key]}
                  onChange={(v) => setRewards({ ...rewards, [f.key]: Number(v ?? 0) })}
                  addonBefore={f.prefix}
                  addonAfter={f.suffix}
                  className="w-40 shrink-0"
                />
              </div>
            ))}
          </div>

          <div className="space-y-2 rounded-lg border border-stone-200 p-3">
            <p className="font-medium text-stone-900">Tiers</p>
            <p className="text-xs text-stone-500">Bronze: from 0 lifetime points, ×1.</p>
            {REWARD_TIER_FIELDS.map((f) => (
              <div key={f.key} className="flex items-center justify-between gap-3">
                <label htmlFor={`rw-${f.key}`} className="text-stone-600">
                  {f.label}
                  <span className="block text-xs text-stone-400">{f.help}</span>
                </label>
                <InputNumber
                  id={`rw-${f.key}`}
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  precision={f.integer ? 0 : undefined}
                  value={rewards[f.key]}
                  onChange={(v) => setRewards({ ...rewards, [f.key]: Number(v ?? 0) })}
                  addonBefore={f.prefix}
                  addonAfter={f.suffix}
                  className="w-40 shrink-0"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 rounded-lg bg-stone-50 p-3 text-xs text-stone-600">
          Example: a {formatCurrency(rewardExampleJob)} job earns <strong>{rewardExampleEarned.toLocaleString()} points</strong>{" "}
          (Bronze; {Math.floor(rewardExampleJob * rewards.pointsPerCedi * rewards.silverMultiplier).toLocaleString()} at Silver,{" "}
          {Math.floor(rewardExampleJob * rewards.pointsPerCedi * rewards.goldMultiplier).toLocaleString()} at Gold);{" "}
          <strong>{rewardExampleSpend.toLocaleString()} points = {formatCurrency(rewardExampleOff)} off</strong>. Points can pay
          for at most {formatCurrency(rewardExampleCap)} ({rewards.maxRedeemPercent}%) of that job.
        </div>

        {rewardsError && <Alert className="mt-3" type="error" showIcon title={rewardsError} />}

        <div className="mt-4 flex justify-end gap-2">
          <Button disabled={!Object.keys(rewardChanges).length} onClick={() => setRewards(savedRewards)}>
            Reset
          </Button>
          <Popconfirm
            title="Save Nutsumo Rewards settings?"
            description="Applies to points earned and spent from now on."
            okText="Save"
            disabled={!Object.keys(rewardChanges).length || !!rewardsError}
            onConfirm={() => save({ rewards: rewardChanges }, "Nutsumo Rewards settings saved")}
          >
            <Button type="primary" loading={saving} disabled={!Object.keys(rewardChanges).length || !!rewardsError}>
              Save Nutsumo Rewards
            </Button>
          </Popconfirm>
        </div>
      </GlassCard>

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
