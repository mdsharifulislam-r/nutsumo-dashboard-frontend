import { useState } from "react";
import { Avatar, Button, Checkbox, Drawer, Form, Input, Popconfirm, Table, Tag, Tooltip, type TableProps } from "antd";
import { Lock, Plus, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusTag } from "@/components/ui/StatusTag";
import { EmptyState } from "@/components/ui/EmptyState";
import { useAppSelector } from "@/redux/hooks";
import { selectCurrentUser } from "@/redux/features/auth/authSlice";
import {
  useCreateStaffMutation,
  useGetStaffQuery,
  useRemoveStaffMutation,
  useUpdateStaffMutation,
  type StaffMember,
  type StaffSection,
  type StaffSectionOption,
} from "@/redux/features/staff/staffApi";
import { apiErrorMessage } from "@/lib/ref";
import { formatDate, getInitials } from "@/lib/utils";
import { getImageUrl } from "@/lib/getImageUrl";

/** Used if the server list is missing (it always sends one). Labels match the backend. */
const FALLBACK_SECTIONS: StaffSectionOption[] = [
  { key: "jobs", label: "Jobs and quotes" },
  { key: "bookings", label: "Bookings and recurring plans" },
  { key: "payouts", label: "Payouts and withdrawals" },
  { key: "finance", label: "Finance reports" },
  { key: "support", label: "Support cases and enquiries" },
  { key: "people", label: "People and workers" },
  { key: "growth", label: "Referrals and rewards" },
  { key: "catalog", label: "Categories, services and reviews" },
  { key: "settings", label: "Fees and platform settings" },
];

interface StaffFormValues {
  name: string;
  email?: string;
  password?: string;
  phone?: string;
  staffTitle?: string;
  permissions: StaffSection[];
}

function SectionChecklist({ sections }: { sections: StaffSectionOption[] }) {
  return (
    <Form.Item
      name="permissions"
      label="Sections they can use"
      extra="They only see these parts of the dashboard. Overview is always visible."
      rules={[{ type: "array", min: 1, message: "Pick at least one section" }]}
    >
      <Checkbox.Group className="w-full">
        <div className="grid w-full grid-cols-1 gap-2">
          {sections.map((s) => (
            <label
              key={s.key}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#e7e2da] px-3 py-2 hover:bg-[#faf6f6]"
            >
              <Checkbox value={s.key} />
              <span className="text-sm text-stone-700">{s.label}</span>
            </label>
          ))}
        </div>
      </Checkbox.Group>
    </Form.Item>
  );
}

export default function StaffPage() {
  const me = useAppSelector(selectCurrentUser);
  const { data, isLoading, error } = useGetStaffQuery();
  const [createStaff, { isLoading: creating }] = useCreateStaffMutation();
  const [updateStaff, { isLoading: updating }] = useUpdateStaffMutation();
  const [removeStaff] = useRemoveStaffMutation();

  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [addForm] = Form.useForm<StaffFormValues>();
  const [editForm] = Form.useForm<StaffFormValues>();

  const sections = data?.data?.sections?.length ? data.data.sections : FALLBACK_SECTIONS;
  const sectionLabel = (key: string) => sections.find((s) => s.key === key)?.label ?? key;
  const staff = data?.data?.staff ?? [];

  const forbidden =
    !!error && typeof error === "object" && "status" in error && error.status === 403;

  const isLocked = (row: StaffMember) => row.fullAccess || row.role === "SUPER_ADMIN" || row._id === me?._id;

  const openEdit = (row: StaffMember) => {
    setEditing(row);
  };

  const handleCreate = async (values: StaffFormValues) => {
    try {
      await createStaff({
        name: values.name.trim(),
        email: (values.email ?? "").trim(),
        password: values.password ?? "",
        phone: values.phone?.trim() || undefined,
        staffTitle: values.staffTitle?.trim() || undefined,
        permissions: values.permissions ?? [],
      }).unwrap();
      toast.success(`${values.name} can now sign in to the dashboard`);
      addForm.resetFields();
      setAddOpen(false);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't add this staff member"));
    }
  };

  const handleUpdate = async (values: StaffFormValues) => {
    if (!editing) return;
    try {
      await updateStaff({
        id: editing._id,
        name: values.name?.trim() || undefined,
        phone: values.phone?.trim() ?? undefined,
        staffTitle: values.staffTitle?.trim() ?? undefined,
        permissions: values.permissions,
        ...(values.password ? { password: values.password } : {}),
      }).unwrap();
      toast.success(values.password ? "Saved. Share the new password with them privately." : "Staff member updated");
      setEditing(null);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't save changes"));
    }
  };

  const toggleBlock = async (row: StaffMember) => {
    const next = row.status === "blocked" ? "active" : "blocked";
    try {
      await updateStaff({ id: row._id, status: next }).unwrap();
      toast.success(next === "blocked" ? `${row.name} can no longer sign in` : `${row.name} can sign in again`);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  const handleRemove = async (row: StaffMember) => {
    try {
      await removeStaff(row._id).unwrap();
      toast.success(`${row.name} was removed`);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't remove this staff member"));
    }
  };

  const columns: TableProps<StaffMember>["columns"] = [
    {
      title: "Staff member",
      key: "member",
      render: (_, row) => (
        <div className="flex items-center gap-3">
          <Avatar size={36} src={getImageUrl(row.image) || undefined} className="bg-[#fff1f3] text-[#d4234c] font-semibold">
            {getInitials(row.name)}
          </Avatar>
          <div>
            <p className="flex items-center gap-1.5 text-sm font-medium text-stone-900">
              {row.name}
              {row._id === me?._id ? <span className="text-xs font-normal text-stone-400">(you)</span> : null}
            </p>
            <p className="text-xs text-stone-500">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      title: "Title",
      dataIndex: "staffTitle",
      render: (title: string | undefined, row) =>
        row.role === "SUPER_ADMIN" ? (
          <span className="text-sm text-stone-700">Owner</span>
        ) : (
          <span className="text-sm text-stone-700">{title || "Admin"}</span>
        ),
    },
    {
      title: "Access",
      key: "access",
      render: (_, row) =>
        row.fullAccess ? (
          <Tag color="magenta" className="font-medium">
            Full access
          </Tag>
        ) : row.permissions.length ? (
          <div className="flex max-w-md flex-wrap gap-1">
            {row.permissions.map((p) => (
              <Tag key={p} className="m-0">
                {sectionLabel(p)}
              </Tag>
            ))}
          </div>
        ) : (
          <span className="text-xs text-stone-400">No sections</span>
        ),
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (status: string) => <StatusTag status={status} type="user" />,
    },
    {
      title: "Added",
      dataIndex: "createdAt",
      render: (v: string) => <span className="text-xs text-stone-500">{formatDate(v)}</span>,
    },
    {
      title: "",
      key: "actions",
      align: "right",
      render: (_, row) => {
        if (isLocked(row)) {
          const why =
            row._id === me?._id
              ? "You can't change your own access here"
              : row.role === "SUPER_ADMIN"
                ? "The owner account can't be changed here"
                : "Full-access admins can't be changed here";
          return (
            <Tooltip title={why}>
              <span className="inline-flex items-center gap-1 text-xs text-stone-400">
                <Lock size={12} /> Locked
              </span>
            </Tooltip>
          );
        }
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button size="small" onClick={() => openEdit(row)}>
              Edit
            </Button>
            <Popconfirm
              title={row.status === "blocked" ? `Let ${row.name} sign in again?` : `Block ${row.name}?`}
              description={row.status === "blocked" ? undefined : "They are signed out and can't sign in until unblocked."}
              okText={row.status === "blocked" ? "Unblock" : "Block"}
              okButtonProps={{ danger: row.status !== "blocked" }}
              onConfirm={() => toggleBlock(row)}
            >
              <Button size="small">
                {row.status === "blocked" ? "Unblock" : "Block"}
              </Button>
            </Popconfirm>
            <Popconfirm
              title={`Remove ${row.name}?`}
              description="Their staff account is deleted. This can't be undone."
              okText="Remove"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleRemove(row)}
            >
              <Button size="small" danger>
                Remove
              </Button>
            </Popconfirm>
          </div>
        );
      },
    },
  ];

  if (forbidden) {
    return (
      <div>
        <PageHeader title="Staff" />
        <GlassCard className="mx-auto max-w-lg text-center">
          <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#fff1f3] text-[#FE375D]">
            <ShieldCheck size={18} />
          </span>
          <h2 className="text-lg font-semibold text-stone-900">Only a full-access admin can manage staff</h2>
          <p className="mt-1 text-sm text-stone-500">
            Ask the account owner or another full-access admin to add people or change what they can see.
          </p>
        </GlassCard>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        description="Nutsumo team members who can sign in to this dashboard. Give each person only the sections they need; the server blocks everything else. Staff use their own work email, separate from any customer or worker account."
        actions={
          <Button type="primary" icon={<Plus size={15} />} onClick={() => setAddOpen(true)}>
            Add staff member
          </Button>
        }
      />

      {error && !forbidden ? (
        <GlassCard className="mb-4 text-sm text-rose-700">
          {apiErrorMessage(error, "Couldn't load staff. Try again in a moment.")}
        </GlassCard>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-[#e7e2da] bg-white">
        <Table
          rowKey="_id"
          columns={columns}
          dataSource={staff}
          loading={isLoading}
          pagination={false}
          scroll={{ x: 900 }}
          locale={{
            emptyText: <EmptyState title="No staff yet" description="Add a team member to give them dashboard access." />,
          }}
        />
      </div>

      {/* Add */}
      <Drawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        size={460}
        title="Add staff member"
        destroyOnHidden
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="primary" loading={creating} onClick={() => addForm.submit()}>
              Add staff member
            </Button>
          </div>
        }
      >
        <Form<StaffFormValues>
          form={addForm}
          layout="vertical"
          requiredMark={false}
          onFinish={handleCreate}
          initialValues={{ permissions: [] }}
        >
          <Form.Item name="name" label="Full name" rules={[{ required: true, min: 2, message: "Enter their name" }]}>
            <Input placeholder="Ama Mensah" maxLength={80} />
          </Form.Item>
          <Form.Item
            name="email"
            label="Work email"
            extra="Must not already have a Nutsumo customer or worker account."
            rules={[
              { required: true, message: "Enter their work email" },
              { type: "email", message: "That email does not look right" },
            ]}
          >
            <Input placeholder="ama@nutsumo.com" autoComplete="off" />
          </Form.Item>
          <Form.Item
            name="password"
            label="Temporary password"
            extra="Share it with them privately. At least 8 characters."
            rules={[
              { required: true, message: "Set a temporary password" },
              { min: 8, message: "Use at least 8 characters" },
            ]}
          >
            <Input.Password autoComplete="new-password" maxLength={100} />
          </Form.Item>
          <Form.Item name="phone" label="Phone (optional)">
            <Input placeholder="+233 ..." maxLength={30} />
          </Form.Item>
          <Form.Item name="staffTitle" label="Job title (optional)">
            <Input placeholder="Support lead" maxLength={60} />
          </Form.Item>
          <SectionChecklist sections={sections} />
        </Form>
      </Drawer>

      {/* Edit */}
      <Drawer
        open={!!editing}
        onClose={() => setEditing(null)}
        size={460}
        title={editing ? `Edit ${editing.name}` : "Edit staff member"}
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="primary" loading={updating} onClick={() => editForm.submit()}>
              Save changes
            </Button>
          </div>
        }
      >
        {editing ? (
          <Form<StaffFormValues>
            key={editing._id}
            form={editForm}
            layout="vertical"
            requiredMark={false}
            onFinish={handleUpdate}
            initialValues={{
              name: editing.name,
              phone: editing.phone,
              staffTitle: editing.staffTitle,
              permissions: editing.permissions,
            }}
          >
            <p className="mb-4 text-xs text-stone-500">{editing.email}</p>
            <Form.Item name="name" label="Full name" rules={[{ required: true, min: 2, message: "Enter their name" }]}>
              <Input maxLength={80} />
            </Form.Item>
            <Form.Item name="staffTitle" label="Job title">
              <Input placeholder="Support lead" maxLength={60} />
            </Form.Item>
            <Form.Item name="phone" label="Phone">
              <Input maxLength={30} />
            </Form.Item>
            <SectionChecklist sections={sections} />
            <Form.Item
              name="password"
              label="Reset password (optional)"
              extra="Leave empty to keep their current password."
              rules={[{ min: 8, message: "Use at least 8 characters" }]}
            >
              <Input.Password autoComplete="new-password" maxLength={100} placeholder="New temporary password" />
            </Form.Item>
          </Form>
        ) : null}
      </Drawer>
    </div>
  );
}
