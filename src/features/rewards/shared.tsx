import { Tag } from "antd";
import { TIER_META, type RewardTier } from "@/redux/features/rewards/rewardsApi";

export function TierTag({ tier }: { tier?: RewardTier }) {
  const meta = tier ? TIER_META[tier] : undefined;
  return <Tag color={meta?.color}>{meta?.label ?? tier ?? "—"}</Tag>;
}
