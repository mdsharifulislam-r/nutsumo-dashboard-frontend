import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, Modal, Select, Tag } from "antd";
import { toast } from "sonner";
import { apiErrorMessage } from "@/lib/ref";
import { EditOutlined, StopOutlined } from "@ant-design/icons";
import { GlassCard } from "@/components/ui/GlassCard";
import { useUpdateWorkerSkillsMutation } from "@/redux/features/artisans/artisansApi";
import { useGetContactBlocksQuery } from "@/redux/features/contactBlocks/contactBlocksApi";

const clean = (items: string[]) =>
  [...new Set(items.map((s) => s.trim().slice(0, 60)).filter(Boolean))].slice(0, 20);

/**
 * The worker's public skills and tools, which admins can correct when they
 * don't fit the profession, plus how often Nutsumo blocked their contact details.
 */
export function WorkerSkillsCard({
  userId,
  profileId,
  trade,
  skills = [],
  tools = [],
}: {
  userId: string;
  profileId?: string;
  trade?: string;
  skills?: string[];
  tools?: string[];
}) {
  const [open, setOpen] = useState(false);
  const [draftSkills, setDraftSkills] = useState<string[]>(skills);
  const [draftTools, setDraftTools] = useState<string[]>(tools);
  const [save, { isLoading }] = useUpdateWorkerSkillsMutation();
  const { data: blocks } = useGetContactBlocksQuery({ user: userId, limit: 1 });
  const blocked = blocks?.pagination?.total ?? 0;

  const startEdit = () => {
    setDraftSkills(skills);
    setDraftTools(tools);
    setOpen(true);
  };

  const submit = async () => {
    if (!profileId) return;
    try {
      await save({ profileId, userId, skills: clean(draftSkills), tools: clean(draftTools) }).unwrap();
      toast.success("Skills updated");
      setOpen(false);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Couldn't save the skills"));
    }
  };

  return (
    <GlassCard className="p-6">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900">Skills & Equipment</h3>
          <p className="text-xs text-slate-500">
            Shown on the public profile{trade ? `. Should fit: ${trade}` : ""}.
          </p>
        </div>
        {profileId ? (
          <Button size="small" icon={<EditOutlined />} onClick={startEdit}>
            Edit
          </Button>
        ) : null}
      </div>

      <p className="mb-1.5 text-xs font-semibold text-slate-700">Skills</p>
      {skills.length ? (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {skills.map((s) => (
            <Tag key={s} color="magenta">
              {s}
            </Tag>
          ))}
        </div>
      ) : (
        <p className="mb-3 text-xs text-slate-400">No skills added.</p>
      )}

      <p className="mb-1.5 text-xs font-semibold text-slate-700">Equipment & tools</p>
      {tools.length ? (
        <div className="flex flex-wrap gap-1.5">
          {tools.map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
        </div>
      ) : (
        <p className="text-xs text-slate-400">No equipment added.</p>
      )}

      {blocked > 0 ? (
        <Link
          to={`/contact-blocks?user=${userId}`}
          className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:border-red-300"
        >
          <StopOutlined />
          Nutsumo blocked contact details from this worker {blocked} time{blocked === 1 ? "" : "s"}. View
        </Link>
      ) : null}

      <Modal
        title="Edit skills & equipment"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={submit}
        okText="Save"
        confirmLoading={isLoading}
        destroyOnHidden
      >
        <p className="mb-3 text-xs text-slate-500">
          Type and press Enter to add. Remove anything that doesn't fit {trade ? `a ${trade}` : "this worker's profession"}. Up to 20 each.
        </p>
        <p className="mb-1 text-xs font-semibold text-slate-700">Skills</p>
        <Select
          mode="tags"
          className="mb-4 w-full"
          value={draftSkills}
          onChange={setDraftSkills}
          tokenSeparators={[","]}
          open={false}
          placeholder="e.g. Tenant relations"
        />
        <p className="mb-1 text-xs font-semibold text-slate-700">Equipment & tools</p>
        <Select
          mode="tags"
          className="w-full"
          value={draftTools}
          onChange={setDraftTools}
          tokenSeparators={[","]}
          open={false}
          placeholder="e.g. Pressure washer"
        />
      </Modal>
    </GlassCard>
  );
}
