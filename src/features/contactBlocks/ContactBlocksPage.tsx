import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Alert, Select, Table, Tag, type TableProps } from "antd";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDateTime } from "@/lib/utils";
import { roleLabel, WORKER_ROLE } from "@/lib/workerProfile";
import {
  useGetContactBlockSummaryQuery,
  useGetContactBlocksQuery,
  type ContactBlock,
  type ContactBlockUser,
} from "@/redux/features/contactBlocks/contactBlocksApi";

const PAGE_SIZE = 15;

const personLink = (user?: ContactBlockUser | null) =>
  user?._id ? (user.role === WORKER_ROLE ? `/workers/${user._id}` : `/users/${user._id}`) : null;

function Person({ user }: { user?: ContactBlockUser | null }) {
  const href = personLink(user);
  if (!user || !href) return <span className="text-stone-400">Unknown</span>;
  return (
    <div className="min-w-0">
      <Link to={href} className="font-medium text-stone-900 hover:text-[#FE375D]">
        {user.name || user.email || "Unnamed"}
      </Link>
      <p className="truncate text-xs text-stone-500">
        {roleLabel(user.role)}
        {user.email ? ` · ${user.email}` : ""}
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value?: number }) {
  return (
    <div className="rounded-xl border border-[#e7e2da] bg-white px-4 py-3">
      <p className="text-xs text-stone-500">{label}</p>
      <p className="mt-1 text-xl font-semibold text-stone-900">{value ?? "—"}</p>
    </div>
  );
}

/**
 * Every time Nutsumo refused a photo or text because it showed a phone
 * number, email or other contact details. Repeat attempts are worth a look.
 */
export default function ContactBlocksPage() {
  const [page, setPage] = useState(1);
  const [source, setSource] = useState<"photo" | "text">();
  const [searchParams, setSearchParams] = useSearchParams();
  // A worker page can link here with ?user=<id> to show only that person.
  const linkedUser = searchParams.get("user");
  const [user, setUserState] = useState<ContactBlockUser | undefined>(
    linkedUser ? { _id: linkedUser } : undefined,
  );
  const setUser = (next?: ContactBlockUser) => {
    setUserState(next);
    if (!next && linkedUser) setSearchParams({}, { replace: true });
  };

  const { data: summaryRes } = useGetContactBlockSummaryQuery();
  const { data, isLoading, isFetching } = useGetContactBlocksQuery({
    page,
    limit: PAGE_SIZE,
    source,
    user: user?._id,
  });
  const summary = summaryRes?.data;

  const columns: TableProps<ContactBlock>["columns"] = [
    {
      title: "Person",
      dataIndex: "user",
      width: 240,
      render: (value: ContactBlockUser | null | undefined) => <Person user={value} />,
    },
    {
      title: "Where",
      dataIndex: "where",
      width: 170,
      render: (where: string, row) => (
        <div>
          <Tag color={row.source === "photo" ? "magenta" : "default"}>{row.source === "photo" ? "Photo" : "Text"}</Tag>
          <p className="mt-1 text-xs capitalize text-stone-600">{where}</p>
        </div>
      ),
    },
    {
      title: "Found",
      dataIndex: "found",
      width: 170,
      render: (found: string[]) =>
        found?.length ? (
          <div className="flex flex-wrap gap-1">
            {found.map((f) => (
              <Tag key={f} color="red">
                {f}
              </Tag>
            ))}
          </div>
        ) : (
          "—"
        ),
    },
    {
      title: "What they tried",
      dataIndex: "excerpt",
      render: (excerpt: string | undefined, row) =>
        row.source === "photo" ? (
          <span className="text-xs text-stone-500">Photo was refused and deleted.</span>
        ) : (
          <p className="line-clamp-3 whitespace-pre-line text-xs text-stone-700">{excerpt || "—"}</p>
        ),
    },
    {
      title: "When",
      dataIndex: "createdAt",
      width: 160,
      render: (value: string) => formatDateTime(value),
    },
  ];

  return (
    <div>
      <PageHeader description="Photos and text Nutsumo refused because they showed a phone number, email or other contact details. People who try again and again may be trying to take work off the platform." />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="All time" value={summary?.total} />
        <Stat label="Last 7 days" value={summary?.last7Days} />
        <Stat label="Photos" value={summary?.photos} />
        <Stat label="Text" value={summary?.text} />
      </div>

      {summary?.repeatOffenders?.length ? (
        <div className="mb-4 rounded-xl border border-[#e7e2da] bg-white p-4">
          <p className="mb-3 text-sm font-semibold text-stone-900">Most attempts in the last 30 days</p>
          <div className="flex flex-wrap gap-2">
            {summary.repeatOffenders.map((r) => (
              <button
                key={r.user._id}
                type="button"
                onClick={() => {
                  setUser(r.user);
                  setPage(1);
                }}
                className="flex items-center gap-2 rounded-full border border-[#e7e2da] px-3 py-1.5 text-left text-xs transition hover:border-[#FE375D] cursor-pointer"
              >
                <span className="font-medium text-stone-900">{r.user.name || r.user.email}</span>
                <span className="rounded-full bg-[#FE375D]/10 px-2 py-0.5 font-semibold text-[#FE375D]">{r.attempts}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select
          allowClear
          placeholder="Photo or text"
          className="w-40"
          value={source}
          options={[
            { value: "photo", label: "Photos" },
            { value: "text", label: "Text" },
          ]}
          onChange={(value) => {
            setSource(value);
            setPage(1);
          }}
        />
        {user ? (
          <Tag
            closable
            onClose={() => {
              setUser(undefined);
              setPage(1);
            }}
            className="px-2 py-1"
          >
            Only {user.name || user.email || "this person"}
          </Tag>
        ) : null}
      </div>

      {!isLoading && !data?.data?.length && !source && !user ? (
        <Alert
          type="success"
          showIcon
          className="mb-4"
          message="Nothing blocked yet"
          description="When someone tries to share a phone number, email or social handle in a photo or on their profile, it shows up here."
        />
      ) : null}

      <div className="overflow-hidden rounded-xl border border-[#e7e2da] bg-white">
        <Table
          rowKey="_id"
          size="middle"
          loading={isLoading || isFetching}
          columns={columns}
          dataSource={data?.data ?? []}
          scroll={{ x: 900 }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: data?.pagination?.total ?? 0,
            showSizeChanger: false,
            onChange: setPage,
          }}
        />
      </div>
    </div>
  );
}
