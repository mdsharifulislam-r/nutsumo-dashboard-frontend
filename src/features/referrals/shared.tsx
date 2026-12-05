import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Alert, Avatar, Input, Modal, Tag } from "antd";
import { getInitials } from "@/lib/utils";
import { getImageUrl } from "@/lib/getImageUrl";
import { FRAUD_FLAG_LABELS, type ReferralPerson } from "@/redux/features/referrals/referralsApi";

export const ROLE_OPTIONS = [
  { label: "Customers", value: "USER" },
  { label: "Professionals", value: "ARTISAN" },
];

export function money(amount?: number | null) {
  if (amount === undefined || amount === null) return "—";
  return `GH₵ ${Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function roleLabel(role?: string) {
  if (role === "ARTISAN") return "Professional";
  if (role === "USER") return "Customer";
  return role || "—";
}

export function RoleTag({ role }: { role?: string }) {
  if (role === "ARTISAN") return <Tag color="magenta">Professional</Tag>;
  if (role === "USER") return <Tag color="blue">Customer</Tag>;
  return <Tag>{role || "—"}</Tag>;
}

export function PersonCell({ person, extra }: { person?: ReferralPerson | null; extra?: ReactNode }) {
  if (!person) return <span className="text-stone-400">—</span>;
  return (
    <div className="flex items-center gap-2.5">
      <Avatar size={30} src={person.image ? getImageUrl(person.image) : undefined}>
        {getInitials(person.name || "?")}
      </Avatar>
      <div className="min-w-0">
        <Link to={`/users/${person._id}`} className="block truncate font-medium text-stone-900 hover:text-primary">
          {person.name || "—"}
        </Link>
        <p className="truncate text-xs text-stone-500">{person.email}</p>
        {extra}
      </div>
    </div>
  );
}

export function FlagTags({ flags }: { flags?: string[] }) {
  if (!flags?.length) return <span className="text-xs text-stone-400">None</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {flags.map((f) => (
        <Tag key={f} color="red" className="!mr-0 text-[11px]">
          {FRAUD_FLAG_LABELS[f] || f}
        </Tag>
      ))}
    </div>
  );
}

/** Modal that asks for a note. `required` blocks submit until something is typed. */
export function NoteModal({
  open,
  title,
  description,
  warning,
  okText,
  danger,
  required,
  placeholder,
  loading,
  onSubmit,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  warning?: ReactNode;
  okText: string;
  danger?: boolean;
  required?: boolean;
  placeholder?: string;
  loading?: boolean;
  onSubmit: (note: string) => void;
  onCancel: () => void;
}) {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (open) setNote("");
  }, [open]);
  const blocked = required && !note.trim();
  return (
    <Modal
      open={open}
      title={title}
      okText={okText}
      cancelText="Back"
      okButtonProps={{ danger, loading, disabled: blocked }}
      onOk={() => !blocked && onSubmit(note.trim())}
      onCancel={onCancel}
      destroyOnClose
    >
      {description ? <div className="mb-3 text-sm text-stone-600">{description}</div> : null}
      {warning ? <Alert className="mb-3" type="warning" showIcon message={warning} /> : null}
      <Input.TextArea
        rows={3}
        maxLength={500}
        showCount
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={placeholder || (required ? "Reason (required, kept on the record)" : "Note (optional)")}
      />
    </Modal>
  );
}

export const tableFrame = "overflow-hidden rounded-xl border border-[#e7e2da] bg-white";
