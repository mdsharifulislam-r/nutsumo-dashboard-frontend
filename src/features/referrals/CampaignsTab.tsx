import { useEffect, useState } from "react";
import {
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Switch,
  Table,
  Tag,
  type TableProps,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/ref";
import {
  useCreateReferralCampaignMutation,
  useDeleteReferralCampaignMutation,
  useGetReferralCampaignsQuery,
  useUpdateReferralCampaignMutation,
  type CampaignAudience,
  type CampaignInput,
  type CampaignType,
  type ReferralCampaign,
} from "@/redux/features/referrals/referralsApi";
import { money, tableFrame } from "./shared";

const TYPE_META: Record<CampaignType, { label: string; color: string; help: string }> = {
  MILESTONE: { label: "Milestone", color: "purple", help: "One bonus when a referrer reaches N successful referrals" },
  PROMOTION: { label: "Promotion", color: "cyan", help: "A bonus for every successful referral between the dates" },
};

const AUDIENCE_LABELS: Record<CampaignAudience, string> = {
  ALL: "Everyone",
  USER: "Customers",
  ARTISAN: "Professionals",
};

interface FormValues {
  title: string;
  description?: string;
  type: CampaignType;
  threshold?: number | null;
  bonusAmount: number;
  audience: CampaignAudience;
  startsAt?: Dayjs | null;
  endsAt?: Dayjs | null;
  active: boolean;
}

function CampaignModal({
  open,
  campaign,
  onClose,
}: {
  open: boolean;
  campaign: ReferralCampaign | null;
  onClose: () => void;
}) {
  const [form] = Form.useForm<FormValues>();
  const type = Form.useWatch("type", form);
  const [create, { isLoading: creating }] = useCreateReferralCampaignMutation();
  const [update, { isLoading: updating }] = useUpdateReferralCampaignMutation();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue(
      campaign
        ? {
            title: campaign.title,
            description: campaign.description,
            type: campaign.type,
            threshold: campaign.threshold || null,
            bonusAmount: campaign.bonusAmount,
            audience: campaign.audience || "ALL",
            startsAt: campaign.startsAt ? dayjs(campaign.startsAt) : null,
            endsAt: campaign.endsAt ? dayjs(campaign.endsAt) : null,
            active: campaign.active,
          }
        : { type: "MILESTONE", audience: "ALL", active: true, bonusAmount: 0 },
    );
  }, [open, campaign, form]);

  const submit = async () => {
    const v = await form.validateFields();
    const body: CampaignInput = {
      title: v.title.trim(),
      description: v.description?.trim() || "",
      type: v.type,
      bonusAmount: Number(v.bonusAmount),
      audience: v.audience,
      startsAt: v.startsAt ? v.startsAt.startOf("day").toISOString() : null,
      endsAt: v.endsAt ? v.endsAt.endOf("day").toISOString() : null,
      active: v.active,
      ...(v.type === "MILESTONE" ? { threshold: Number(v.threshold) } : { threshold: 0 }),
    };
    try {
      if (campaign) {
        await update({ id: campaign._id, ...body }).unwrap();
        toast.success("Campaign updated");
      } else {
        await create(body).unwrap();
        toast.success("Campaign created");
      }
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  return (
    <Modal
      open={open}
      title={campaign ? "Edit campaign" : "New campaign"}
      okText={campaign ? "Save" : "Create"}
      okButtonProps={{ loading: creating || updating }}
      onOk={submit}
      onCancel={onClose}
      width={560}
    >
      <Form form={form} layout="vertical" requiredMark="optional">
        <Form.Item name="title" label="Title" rules={[{ required: true, min: 2, max: 120, whitespace: true }]}>
          <Input maxLength={120} placeholder="e.g. Refer 5, earn GH₵ 50" />
        </Form.Item>
        <Form.Item name="description" label="Description" rules={[{ max: 500 }]}>
          <Input.TextArea rows={2} maxLength={500} placeholder="Shown to members in the app" />
        </Form.Item>
        <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
          <Form.Item name="type" label="Type" rules={[{ required: true }]} extra={type ? TYPE_META[type].help : undefined}>
            <Select
              options={(Object.keys(TYPE_META) as CampaignType[]).map((t) => ({ value: t, label: TYPE_META[t].label }))}
            />
          </Form.Item>
          <Form.Item name="audience" label="Who can earn it" rules={[{ required: true }]}>
            <Select
              options={(Object.keys(AUDIENCE_LABELS) as CampaignAudience[]).map((a) => ({
                value: a,
                label: AUDIENCE_LABELS[a],
              }))}
            />
          </Form.Item>
          {type === "MILESTONE" ? (
            <Form.Item
              name="threshold"
              label="Successful referrals needed"
              rules={[
                { required: true, message: "A milestone needs a number of successful referrals" },
                { type: "number", min: 1, max: 100000, message: "At least 1" },
              ]}
            >
              <InputNumber className="!w-full" min={1} max={100000} precision={0} />
            </Form.Item>
          ) : null}
          <Form.Item
            name="bonusAmount"
            label={type === "PROMOTION" ? "Bonus per successful referral" : "Bonus"}
            rules={[{ required: true }, { type: "number", min: 0, max: 1000000 }]}
          >
            <InputNumber className="!w-full" min={0} max={1000000} step={5} addonBefore="GH₵" />
          </Form.Item>
          <Form.Item name="startsAt" label="Starts (optional)">
            <DatePicker className="!w-full" />
          </Form.Item>
          <Form.Item
            name="endsAt"
            label="Ends (optional)"
            dependencies={["startsAt"]}
            rules={[
              ({ getFieldValue }) => ({
                validator(_, value?: Dayjs | null) {
                  const start = getFieldValue("startsAt") as Dayjs | null | undefined;
                  if (!value || !start || value.endOf("day").isAfter(start.startOf("day"))) return Promise.resolve();
                  return Promise.reject(new Error("The end date must be after the start date"));
                },
              }),
            ]}
          >
            <DatePicker className="!w-full" />
          </Form.Item>
        </div>
        <Form.Item name="active" label="Active" valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export function CampaignsTab() {
  const { data, isLoading, isFetching } = useGetReferralCampaignsQuery();
  const [update, { isLoading: toggling }] = useUpdateReferralCampaignMutation();
  const [remove] = useDeleteReferralCampaignMutation();
  const [editing, setEditing] = useState<ReferralCampaign | null>(null);
  const [open, setOpen] = useState(false);

  const toggle = async (row: ReferralCampaign, active: boolean) => {
    try {
      await update({ id: row._id, active }).unwrap();
      toast.success(active ? "Campaign switched on" : "Campaign switched off");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  const del = async (row: ReferralCampaign) => {
    try {
      await remove(row._id).unwrap();
      toast.success(row.bonusesIssued ? "Bonuses were already issued, so the campaign was switched off" : "Campaign deleted");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  const columns: TableProps<ReferralCampaign>["columns"] = [
    {
      title: "Campaign",
      dataIndex: "title",
      render: (_, row) => (
        <div>
          <p className="font-medium text-stone-900">{row.title}</p>
          {row.description ? <p className="max-w-md text-xs text-stone-500">{row.description}</p> : null}
        </div>
      ),
    },
    {
      title: "Type",
      dataIndex: "type",
      width: 120,
      render: (v: CampaignType) => <Tag color={TYPE_META[v]?.color}>{TYPE_META[v]?.label ?? v}</Tag>,
    },
    {
      title: "Audience",
      dataIndex: "audience",
      width: 130,
      render: (v: CampaignAudience) => AUDIENCE_LABELS[v] ?? v,
    },
    {
      title: "Rule",
      key: "rule",
      width: 200,
      render: (_, row) =>
        row.type === "MILESTONE" ? (
          <span className="text-sm">
            {money(row.bonusAmount)} at {row.threshold} successful referrals
          </span>
        ) : (
          <span className="text-sm">{money(row.bonusAmount)} per successful referral</span>
        ),
    },
    {
      title: "Dates",
      key: "dates",
      width: 180,
      render: (_, row) =>
        row.startsAt || row.endsAt ? (
          <span className="text-xs text-stone-600">
            {row.startsAt ? formatDate(row.startsAt) : "Any time"} → {row.endsAt ? formatDate(row.endsAt) : "no end"}
          </span>
        ) : (
          <span className="text-xs text-stone-400">No dates</span>
        ),
    },
    {
      title: "Issued",
      key: "issued",
      width: 140,
      render: (_, row) => (
        <div className="text-xs">
          <p className="font-semibold text-stone-900">{row.bonusesIssued ?? 0} bonuses</p>
          <p className="text-stone-500">{money(row.amountIssued ?? 0)}</p>
        </div>
      ),
    },
    {
      title: "Active",
      dataIndex: "active",
      width: 90,
      render: (v: boolean, row) => <Switch size="small" checked={v} loading={toggling} onChange={(c) => toggle(row, c)} />,
    },
    {
      title: "",
      key: "actions",
      width: 100,
      render: (_, row) => (
        <div className="flex gap-1">
          <Button
            size="small"
            type="text"
            icon={<Pencil size={14} />}
            aria-label="Edit campaign"
            onClick={() => {
              setEditing(row);
              setOpen(true);
            }}
          />
          <Popconfirm
            title="Delete this campaign?"
            description={
              row.bonusesIssued
                ? "Bonuses were already issued from it, so it will be switched off instead of deleted to keep the history."
                : "It will be removed. No bonuses have been issued from it."
            }
            okText={row.bonusesIssued ? "Switch off" : "Delete"}
            okButtonProps={{ danger: true }}
            onConfirm={() => del(row)}
          >
            <Button size="small" type="text" danger icon={<Trash2 size={14} />} aria-label="Delete campaign" />
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-3xl text-sm text-stone-500">
          Extra bonuses on top of the standard referral reward, paid into the referral wallet. A milestone pays once when a
          referrer reaches the number of successful referrals; a promotion pays for each successful referral while it runs.
        </p>
        <Button
          type="primary"
          icon={<Plus size={16} />}
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          New campaign
        </Button>
      </div>

      <div className={tableFrame}>
        <Table
          rowKey="_id"
          size="middle"
          loading={isLoading || isFetching}
          columns={columns}
          dataSource={data?.data ?? []}
          scroll={{ x: 1100 }}
          pagination={false}
          locale={{ emptyText: "No campaigns yet" }}
        />
      </div>

      <CampaignModal open={open} campaign={editing} onClose={() => setOpen(false)} />
    </div>
  );
}
