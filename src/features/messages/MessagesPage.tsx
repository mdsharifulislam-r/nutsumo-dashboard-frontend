import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Avatar, Badge, Button, Empty, Image, Input, Modal, Spin, Switch, Tag } from "antd";
import { ArrowLeft, ExternalLink, ImagePlus, MessagesSquare, Plus, Search, Send, X } from "lucide-react";
import dayjs from "dayjs";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/PageHeader";
import { CallButtons } from "@/features/call/CallButtons";
import { cn, getInitials } from "@/lib/utils";
import { getImageUrl } from "@/lib/getImageUrl";
import { apiErrorMessage } from "@/lib/ref";
import { roleLabel, WORKER_ROLE } from "@/lib/workerProfile";
import { useAppSelector } from "@/redux/hooks";
import { selectCurrentUser } from "@/redux/features/auth/authSlice";
import {
  useGetSupportConversationQuery,
  useGetSupportConversationsQuery,
  useGetSupportMessagesQuery,
  useLazyGetSupportMessagesQuery,
  useMarkSupportConversationReadMutation,
  useOpenSupportConversationMutation,
  useSearchSupportPeopleQuery,
  useSendSupportMessageMutation,
  type SupportChatUser,
  type SupportConversation,
  type SupportMessage,
} from "@/redux/features/supportChat/supportChatApi";

const LIST_PAGE = 30;
const MAX_IMAGES = 5;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PEOPLE_ROLES = ["USER", WORKER_ROLE];

function useDebounced<T>(value: T, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

const personLink = (user?: SupportChatUser | null) =>
  user?._id ? (user.role === WORKER_ROLE ? `/workers/${user._id}` : `/users/${user._id}`) : null;

function listTime(date?: string) {
  if (!date) return "";
  const d = dayjs(date);
  if (d.isSame(dayjs(), "day")) return d.format("h:mm A");
  if (d.isSame(dayjs().subtract(1, "day"), "day")) return "Yesterday";
  if (d.isSame(dayjs(), "year")) return d.format("MMM D");
  return d.format("MMM D, YYYY");
}

function messageTime(date: string) {
  const d = dayjs(date);
  return d.isSame(dayjs(), "day") ? d.format("h:mm A") : d.format("MMM D · h:mm A");
}

function PersonAvatar({ user, size = 40 }: { user?: SupportChatUser | null; size?: number }) {
  const src = getImageUrl(user?.image);
  return (
    <Avatar size={size} src={src || undefined} className="shrink-0 bg-[#fff1f3] font-medium text-[#d4234c]">
      {getInitials(user?.name || user?.email)}
    </Avatar>
  );
}

function RoleTag({ role }: { role?: string }) {
  return (
    <Tag color={role === WORKER_ROLE ? "magenta" : "blue"} className="m-0 text-[11px]">
      {roleLabel(role)}
    </Tag>
  );
}

/* ------------------------------------------------------------------ */
/* Conversation list                                                   */
/* ------------------------------------------------------------------ */

function ConversationList({
  selectedId,
  onSelect,
  onNew,
}: {
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
}) {
  const [search, setSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [limit, setLimit] = useState(LIST_PAGE);
  const debouncedSearch = useDebounced(search);

  const { data, isLoading, isFetching, isError } = useGetSupportConversationsQuery(
    { search: debouncedSearch, unread: unreadOnly, page: 1, limit },
    { pollingInterval: 20_000, skipPollingIfUnfocused: true, refetchOnFocus: true },
  );
  const conversations = data?.data ?? [];
  const total = data?.pagination?.total ?? conversations.length;
  const filtered = Boolean(debouncedSearch.trim()) || unreadOnly;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-3 border-b border-[#f0e4e6] p-4">
        <div className="flex items-center gap-2">
          <Input
            allowClear
            prefix={<Search size={15} className="text-stone-400" />}
            placeholder="Search name, email or phone"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setLimit(LIST_PAGE);
            }}
          />
          <Button type="primary" icon={<Plus size={15} />} onClick={onNew} className="shrink-0">
            New
          </Button>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-600">
          <Switch
            size="small"
            checked={unreadOnly}
            onChange={(checked) => {
              setUnreadOnly(checked);
              setLimit(LIST_PAGE);
            }}
          />
          Unread only
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="py-16 text-center">
            <Spin />
          </div>
        ) : isError ? (
          <p className="px-6 py-16 text-center text-sm text-stone-500">Couldn&apos;t load conversations. Retrying shortly.</p>
        ) : conversations.length === 0 ? (
          <Empty
            className="px-6 py-12"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              filtered ? (
                <span className="text-sm text-stone-500">No conversations match.</span>
              ) : (
                <span className="text-sm text-stone-500">
                  No conversations yet. When a customer or worker writes to the Nutsumo team it shows up here, or
                  start one with <b>New</b>.
                </span>
              )
            }
          />
        ) : (
          <ul>
            {conversations.map((conv) => (
              <ConversationRow
                key={conv._id}
                conv={conv}
                active={conv._id === selectedId}
                onClick={() => onSelect(conv._id)}
              />
            ))}
          </ul>
        )}
        {conversations.length > 0 && conversations.length < total ? (
          <div className="p-3 text-center">
            <Button size="small" loading={isFetching} onClick={() => setLimit((l) => l + LIST_PAGE)}>
              Show more
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ConversationRow({ conv, active, onClick }: { conv: SupportConversation; active: boolean; onClick: () => void }) {
  const unread = conv.unreadCount > 0;
  const preview = conv.lastMessage?.trim() || (conv.lastMessageAt ? "Photo" : "No messages yet");
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "flex w-full cursor-pointer items-start gap-3 border-b border-[#f6eef0] px-4 py-3 text-left transition",
          active ? "bg-[#fff1f3]" : "hover:bg-[#faf6f6]",
        )}
      >
        <PersonAvatar user={conv.user} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className={cn("truncate text-sm text-stone-900", unread ? "font-semibold" : "font-medium")}>
              {conv.user?.name || conv.user?.email || "Unknown person"}
            </span>
            <span className={cn("shrink-0 text-[11px]", unread ? "font-medium text-[#FE375D]" : "text-stone-400")}>
              {listTime(conv.lastMessageAt || conv.createdAt)}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <RoleTag role={conv.user?.role} />
            <span className={cn("min-w-0 flex-1 truncate text-xs", unread ? "text-stone-800" : "text-stone-500")}>
              {conv.lastFromTeam ? "Team: " : ""}
              {preview}
            </span>
            {unread ? <Badge count={conv.unreadCount} size="small" color="#FE375D" /> : null}
          </div>
        </div>
      </button>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Thread                                                              */
/* ------------------------------------------------------------------ */

interface Attachment {
  file: File;
  url: string;
}

function Thread({ conversationId, onBack }: { conversationId: string; onBack: () => void }) {
  const me = useAppSelector(selectCurrentUser);
  const { data: convRes, isError: convError } = useGetSupportConversationQuery(conversationId);
  const conv = convRes?.data;

  const { data: latestRes, isLoading } = useGetSupportMessagesQuery(
    { id: conversationId },
    { pollingInterval: 8_000, skipPollingIfUnfocused: true, refetchOnFocus: true },
  );
  const [fetchOlder, { isFetching: loadingOlder }] = useLazyGetSupportMessagesQuery();
  const [older, setOlder] = useState<{ messages: SupportMessage[]; hasMore: boolean } | null>(null);
  const [markRead] = useMarkSupportConversationReadMutation();
  const [send, { isLoading: sending }] = useSendSupportMessageMutation();

  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const prependFrom = useRef<number | null>(null);
  const attachmentsRef = useRef<Attachment[]>([]);
  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  // Free preview URLs when leaving the thread.
  useEffect(() => () => attachmentsRef.current.forEach((a) => URL.revokeObjectURL(a.url)), []);

  const messages = useMemo(() => {
    const byId = new Map<string, SupportMessage>();
    for (const m of older?.messages ?? []) byId.set(m._id, m);
    for (const m of latestRes?.data?.messages ?? []) byId.set(m._id, m);
    return [...byId.values()].sort((a, b) => dayjs(a.createdAt).valueOf() - dayjs(b.createdAt).valueOf());
  }, [older, latestRes]);
  const hasMore = older ? older.hasMore : Boolean(latestRes?.data?.hasMore);
  const lastId = messages[messages.length - 1]?._id;
  const lastIncomingId = [...messages].reverse().find((m) => !m.fromTeam)?._id;

  // Mark the team's side read on open and whenever the person writes again.
  const loaded = Boolean(latestRes);
  useEffect(() => {
    if (!loaded) return;
    markRead(conversationId);
  }, [conversationId, lastIncomingId, loaded, markRead]);

  // Keep the view pinned to the bottom for new messages; keep position when loading older ones.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (prependFrom.current !== null) {
      el.scrollTop = el.scrollHeight - prependFrom.current;
      prependFrom.current = null;
      return;
    }
    if (nearBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages.length, lastId]);

  const loadOlder = async () => {
    const oldest = messages[0];
    if (!oldest) return;
    try {
      const res = await fetchOlder({ id: conversationId, before: oldest.createdAt }).unwrap();
      prependFrom.current = scroller.current?.scrollHeight ?? null;
      setOlder((prev) => ({
        messages: [...res.data.messages, ...(prev?.messages ?? [])],
        hasMore: res.data.hasMore,
      }));
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't load older messages"));
    }
  };

  const addFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    const valid = picked.filter((f) => IMAGE_TYPES.includes(f.type));
    if (valid.length < picked.length) toast.error("Only JPEG, PNG or WebP images can be sent.");
    const room = MAX_IMAGES - attachments.length;
    if (valid.length > room) toast.error(`You can attach up to ${MAX_IMAGES} images.`);
    const added = valid.slice(0, Math.max(room, 0)).map((file) => ({ file, url: URL.createObjectURL(file) }));
    if (added.length) setAttachments((prev) => [...prev, ...added]);
  };

  const removeAttachment = (url: string) => {
    URL.revokeObjectURL(url);
    setAttachments((prev) => prev.filter((a) => a.url !== url));
  };

  const canSend = (text.trim().length > 0 || attachments.length > 0) && !sending;

  const handleSend = async () => {
    if (!canSend) return;
    try {
      await send({ id: conversationId, text: text.trim() || undefined, images: attachments.map((a) => a.file) }).unwrap();
      attachments.forEach((a) => URL.revokeObjectURL(a.url));
      setAttachments([]);
      setText("");
      nearBottom.current = true;
    } catch (err) {
      toast.error(apiErrorMessage(err, "Message not sent"));
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void handleSend();
    }
  };

  const user = conv?.user;
  const profileHref = personLink(user);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-[#f0e4e6] px-4 py-3">
        <Button type="text" icon={<ArrowLeft size={16} />} onClick={onBack} className="lg:hidden" aria-label="Back" />
        {conv ? (
          <>
            <PersonAvatar user={user} size={38} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-stone-900">{user?.name || "Unknown person"}</span>
                <RoleTag role={user?.role} />
                {user?.status && user.status !== "active" ? (
                  <Tag color="red" className="m-0 text-[11px] capitalize">
                    {user.status}
                  </Tag>
                ) : null}
              </div>
              <p className="truncate text-xs text-stone-500">
                {[user?.email, user?.phone].filter(Boolean).join(" · ") || "—"}
              </p>
            </div>
            {user?._id ? (
              <CallButtons
                calleeId={user._id}
                name={user.name}
                image={user.image}
                role={user.role}
                conversationId={conversationId}
                disabled={user.status === "blocked"}
              />
            ) : null}
            {profileHref ? (
              <Link to={profileHref}>
                <Button size="small" icon={<ExternalLink size={13} />}>
                  <span className="hidden sm:inline">Open {user?.role === WORKER_ROLE ? "worker" : "customer"} page</span>
                </Button>
              </Link>
            ) : null}
          </>
        ) : convError ? (
          <span className="text-sm text-stone-500">This conversation could not be found.</span>
        ) : (
          <Spin size="small" />
        )}
      </div>

      {/* Messages */}
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto bg-[#fbf9f8] px-4 py-4"
      >
        {isLoading ? (
          <div className="py-16 text-center">
            <Spin />
          </div>
        ) : messages.length === 0 ? (
          <Empty
            className="py-12"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <span className="text-sm text-stone-500">
                No messages yet. Say hello — {user?.name || "they"} will see it in the Nutsumo app as a message from the
                Nutsumo team.
              </span>
            }
          />
        ) : (
          <div className="space-y-3">
            {hasMore ? (
              <div className="text-center">
                <Button size="small" loading={loadingOlder} onClick={loadOlder}>
                  Load older messages
                </Button>
              </div>
            ) : null}
            {messages.map((m) => (
              <MessageBubble key={m._id} message={m} myId={me?._id} />
            ))}
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-[#f0e4e6] bg-white p-3">
        {attachments.length ? (
          <div className="mb-2 flex flex-wrap gap-2">
            {attachments.map((a) => (
              <div key={a.url} className="relative h-16 w-16 overflow-hidden rounded-lg border border-[#e7e2da]">
                <img src={a.url} alt={a.file.name} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeAttachment(a.url)}
                  className="absolute right-0.5 top-0.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white"
                  aria-label="Remove image"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <div className="flex items-end gap-2">
          <input
            ref={fileInput}
            type="file"
            accept={IMAGE_TYPES.join(",")}
            multiple
            hidden
            onChange={addFiles}
          />
          <Button
            icon={<ImagePlus size={16} />}
            onClick={() => fileInput.current?.click()}
            disabled={attachments.length >= MAX_IMAGES || sending}
            aria-label="Attach images"
            title={`Attach up to ${MAX_IMAGES} images`}
          />
          <Input.TextArea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            autoSize={{ minRows: 1, maxRows: 6 }}
            placeholder="Write a message… (Enter to send, Shift+Enter for a new line)"
            disabled={!conv}
          />
          <Button
            type="primary"
            icon={<Send size={15} />}
            loading={sending}
            disabled={!canSend || !conv}
            onClick={handleSend}
          >
            Send
          </Button>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message, myId }: { message: SupportMessage; myId?: string }) {
  const mine = message.fromTeam;
  const images = message.images ?? [];
  const senderName =
    message.sender?._id && message.sender._id === myId
      ? "You"
      : `${message.sender?.name || "Staff"} (Nutsumo team)`;

  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div className={cn("flex max-w-[80%] flex-col", mine ? "items-end" : "items-start")}>
        {mine ? <span className="mb-0.5 px-1 text-[11px] text-stone-400">{senderName}</span> : null}
        {images.length ? (
          <div className={cn("mb-1 flex flex-wrap gap-1.5", mine ? "justify-end" : "justify-start")}>
            <Image.PreviewGroup>
              {images.map((src) => (
                <Image
                  key={src}
                  src={getImageUrl(src)}
                  width={112}
                  height={112}
                  className="rounded-lg object-cover"
                  style={{ objectFit: "cover", borderRadius: 8 }}
                />
              ))}
            </Image.PreviewGroup>
          </div>
        ) : null}
        {message.text ? (
          <div
            className={cn(
              "whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
              mine
                ? "rounded-br-md bg-[#FE375D] text-white"
                : "rounded-bl-md border border-[#ece6e2] bg-white text-stone-800",
            )}
          >
            {message.text}
          </div>
        ) : null}
        <span className="mt-0.5 px-1 text-[10.5px] text-stone-400">{messageTime(message.createdAt)}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* New message modal                                                   */
/* ------------------------------------------------------------------ */

function NewMessageModal({
  open,
  onClose,
  onPick,
  opening,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (userId: string) => void;
  opening: string | null;
}) {
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search);
  const { data, isFetching, isError, error } = useSearchSupportPeopleQuery(
    { search: debounced, limit: 20 },
    { skip: !open },
  );
  const people = (data?.data ?? []).filter((u) => PEOPLE_ROLES.includes(u.role ?? ""));

  return (
    <Modal open={open} onCancel={onClose} footer={null} title="New message" destroyOnHidden>
      <p className="mb-3 text-sm text-stone-500">Find a customer or worker to message. Their past conversation opens if there is one.</p>
      <Input
        autoFocus
        allowClear
        prefix={<Search size={15} className="text-stone-400" />}
        placeholder="Search by name, email or phone"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="mt-3 max-h-[360px] min-h-[120px] overflow-y-auto">
        {isFetching && !people.length ? (
          <div className="py-10 text-center">
            <Spin />
          </div>
        ) : isError ? (
          <p className="py-10 text-center text-sm text-stone-500">
            {apiErrorMessage(error, "Couldn't search people. Please try again.")}
          </p>
        ) : people.length === 0 ? (
          <p className="py-10 text-center text-sm text-stone-500">
            {debounced.trim() ? "No customers or workers match." : "Start typing to find someone."}
          </p>
        ) : (
          <ul className="divide-y divide-[#f3ecee]">
            {people.map((u) => (
              <li key={u._id}>
                <button
                  type="button"
                  disabled={Boolean(opening)}
                  onClick={() => onPick(u._id)}
                  className="flex w-full cursor-pointer items-center gap-3 px-1 py-2.5 text-left transition hover:bg-[#faf6f6] disabled:cursor-wait"
                >
                  <PersonAvatar user={u} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-stone-900">{u.name || u.email}</p>
                    <p className="truncate text-xs text-stone-500">{[u.email, u.phone].filter(Boolean).join(" · ")}</p>
                  </div>
                  {opening === u._id ? <Spin size="small" /> : <RoleTag role={u.role} />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

/**
 * Staff inbox: chat with customers and workers as "the Nutsumo team".
 * ?c=<conversationId> selects a thread; ?user=<userId> opens (or creates) the
 * conversation with that person and then switches to ?c=.
 */
export default function MessagesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("c");
  const linkedUser = searchParams.get("user");
  const [newOpen, setNewOpen] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [openConversation] = useOpenSupportConversationMutation();
  const handledUser = useRef<string | null>(null);

  const openFor = async (userId: string) => {
    setOpening(userId);
    try {
      const res = await openConversation({ userId }).unwrap();
      setSearchParams({ c: res.data._id });
      setNewOpen(false);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't open a conversation with this person"));
    } finally {
      setOpening(null);
    }
  };
  // ?user=<id> (from a profile page's Message button): open or create, then switch to ?c=.
  useEffect(() => {
    if (!linkedUser || handledUser.current === linkedUser) return;
    handledUser.current = linkedUser;
    openConversation({ userId: linkedUser })
      .unwrap()
      .then((res) => setSearchParams({ c: res.data._id }, { replace: true }))
      .catch((err: unknown) => {
        toast.error(apiErrorMessage(err, "Couldn't open a conversation with this person"));
        setSearchParams({}, { replace: true });
      });
  }, [linkedUser, openConversation, setSearchParams]);

  return (
    <div>
      <PageHeader description="Chat with customers and workers. They see your replies in the Nutsumo app as messages from the Nutsumo team." />

      <div className="grid h-[calc(100dvh-13rem)] min-h-[480px] overflow-hidden rounded-xl border border-[#e7e2da] bg-white lg:grid-cols-[340px_1fr]">
        <div className={cn("min-h-0 border-[#f0e4e6] lg:block lg:border-r", selectedId || linkedUser ? "hidden" : "block")}>
          <ConversationList
            selectedId={selectedId}
            onSelect={(id) => setSearchParams({ c: id })}
            onNew={() => setNewOpen(true)}
          />
        </div>

        <div className={cn("min-h-0 lg:block", selectedId || linkedUser ? "block" : "hidden")}>
          {selectedId ? (
            <Thread key={selectedId} conversationId={selectedId} onBack={() => setSearchParams({})} />
          ) : linkedUser ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-stone-500">
              <Spin />
              Opening conversation…
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#fff1f3] text-[#FE375D]">
                <MessagesSquare size={22} />
              </span>
              <p className="text-sm font-medium text-stone-900">Pick a conversation</p>
              <p className="mt-1 max-w-sm text-sm text-stone-500">
                Choose someone on the left, or start a new message to a customer or worker. You can also use the
                Message button on their profile page.
              </p>
              <Button type="primary" icon={<Plus size={15} />} className="mt-4" onClick={() => setNewOpen(true)}>
                New message
              </Button>
            </div>
          )}
        </div>
      </div>

      <NewMessageModal open={newOpen} onClose={() => setNewOpen(false)} onPick={openFor} opening={opening} />
    </div>
  );
}
