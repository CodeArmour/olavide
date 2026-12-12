"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

type Notification = {
  id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  createdAt: string;
};

export function NotificationInbox({
  memberId,
  newcomer,
  disabled = false,
}: Readonly<{ memberId: string | null; newcomer: boolean; disabled?: boolean }>) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!memberId) return;
      setLoading(true);
      try {
        const response = await fetch(
          `/api/notifications?memberId=${encodeURIComponent(memberId)}`,
          { cache: "no-store", signal },
        );
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setNotifications(data.notifications);
        setUnread(data.unreadCount);
        setError("");
      } catch (e) {
        if (!signal?.aborted)
          setError(e instanceof Error ? e.message : "Unable to load updates.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [memberId],
  );
  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => void load(controller.signal);
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("notifications-changed", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("notifications-changed", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [load]);
  async function markRead(id: string) {
    if (!memberId) return;
    setBusy(id);
    try {
      const response = await fetch(
        `/api/notifications/${encodeURIComponent(id)}/read`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ memberId }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save read state.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <div
      className="notification-control"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        disabled={disabled}
        className="icon-button"
        type="button"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
        aria-controls="notification-inbox"
        onClick={() => {
          setOpen(!open);
          if (!open) void load();
        }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
        </svg>
        <span className="notification-badge">
          {unread > 99 ? "99+" : unread}
        </span>
      </button>
      {open && (
        <section
          id="notification-inbox"
          className="notification-inbox"
          aria-label="Your notifications"
        >
          <header>
            <h2>Notifications</h2>
            <button
              className="ops-action-button"
              onClick={() => {
                setOpen(false);
                trigger.current?.focus();
              }}
            >
              Close
            </button>
          </header>
          {!memberId && (
            <p>Select a member or newcomer persona to view personal updates.</p>
          )}
          {memberId && (
            <button
              className="ops-action-button"
              disabled={loading}
              onClick={() => void load()}
            >
              Refresh inbox
            </button>
          )}
          {loading && <p role="status">Loading updates…</p>}
          {error && <p role="alert">{error}</p>}
          {memberId && !loading && !error && !notifications.length && (
            <p>You are up to date. New room matches will appear here.</p>
          )}
          <div>
            {notifications.map((notification) => (
              <article
                key={notification.id}
                className={
                  notification.read
                    ? "inbox-item"
                    : "inbox-item inbox-item--new"
                }
              >
                <p className="eyebrow">
                  {notification.read ? "Read" : "Unread"} ·{" "}
                  {new Date(notification.createdAt).toLocaleDateString("en-GB")}
                </p>
                <h3>{notification.title}</h3>
                <p>{notification.body}</p>
                <Link
                  href={
                    notification.type === "dynamic_room_push" || newcomer
                      ? "/apply"
                      : "/member"
                  }
                  onClick={() => setOpen(false)}
                >
                  View {newcomer ? "room pool" : "updates"} →
                </Link>
                {!notification.read && (
                  <button
                    className="ops-action-button"
                    disabled={Boolean(busy)}
                    onClick={() => void markRead(notification.id)}
                  >
                    {busy === notification.id ? "Saving…" : "Mark read"}
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
