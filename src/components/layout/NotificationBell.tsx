import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, Button, Popover, Spin } from "antd";
import { Bell } from "lucide-react";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/ref";
import { dashboardPathFor } from "@/lib/notificationPath";
import {
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  type AppNotification,
} from "@/redux/features/notifications/notificationsApi";

dayjs.extend(relativeTime);

function NotificationItem({
  item,
  onOpen,
}: {
  item: AppNotification;
  onOpen: (item: AppNotification) => void;
}) {
  const unread = !item.seen;
  const target = dashboardPathFor(item.path);
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className={cn(
        "flex w-full gap-3 px-4 py-3 text-left hover:bg-[#faf6f6]",
        unread ? "bg-[#fff7f8]" : "bg-white",
      )}
    >
      <span
        className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", unread ? "bg-[#FE375D]" : "bg-transparent")}
        aria-hidden
      />
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[13px] text-stone-900", unread ? "font-semibold" : "font-medium")}>
          {item.title}
        </span>
        {item.message ? (
          <span className="mt-0.5 line-clamp-2 block text-xs text-stone-500">{item.message}</span>
        ) : null}
        <span className="mt-1 block text-[11px] text-stone-400">
          {dayjs(item.createdAt).fromNow()}
          {target ? "" : " · no page to open"}
        </span>
      </span>
      {unread ? <span className="sr-only">Unread</span> : null}
    </button>
  );
}

export function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError, refetch } = useGetNotificationsQuery(
    { limit: 20 },
    { pollingInterval: 60_000, skipPollingIfUnfocused: true, refetchOnFocus: true },
  );
  const [markRead] = useMarkNotificationReadMutation();
  const [markAll, { isLoading: markingAll }] = useMarkAllNotificationsReadMutation();

  const items = data?.data?.data ?? [];
  const unreadCount = data?.data?.unreadCount ?? items.filter((n) => !n.seen).length;

  const handleOpen = (item: AppNotification) => {
    if (!item.seen) {
      markRead(item._id).catch(() => undefined);
    }
    const target = dashboardPathFor(item.path);
    if (target) {
      setOpen(false);
      navigate(target);
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAll().unwrap();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't mark notifications as read"));
    }
  };

  const content = (
    <div className="w-[340px] max-w-[calc(100vw-32px)]">
      <div className="flex items-center justify-between border-b border-[#f0ebe3] px-4 py-3">
        <p className="text-sm font-semibold text-stone-900">Notifications</p>
        <Button
          type="link"
          size="small"
          className="px-0"
          disabled={unreadCount === 0}
          loading={markingAll}
          onClick={handleMarkAll}
        >
          Mark all read
        </Button>
      </div>
      <div className="max-h-[420px] overflow-y-auto divide-y divide-[#f3eee8]">
        {isLoading ? (
          <div className="py-10 text-center">
            <Spin />
          </div>
        ) : isError && !items.length ? (
          <div className="px-4 py-8 text-center text-sm text-stone-500">
            Couldn&apos;t load notifications.{" "}
            <button type="button" className="font-medium text-[#FE375D]" onClick={() => refetch()}>
              Try again
            </button>
          </div>
        ) : items.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-stone-500">You&apos;re all caught up.</p>
        ) : (
          items.map((item) => <NotificationItem key={item._id} item={item} onOpen={handleOpen} />)
        )}
      </div>
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={setOpen}
      arrow={false}
      styles={{ container: { padding: 0 } }}
    >
      <button
        type="button"
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-stone-600 hover:bg-white"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
      >
        <Badge count={unreadCount} size="small" overflowCount={99} offset={[-2, 2]}>
          <Bell size={18} strokeWidth={1.75} className="text-stone-600" />
        </Badge>
      </button>
    </Popover>
  );
}
