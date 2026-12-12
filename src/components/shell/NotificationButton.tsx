"use client";

export function NotificationButton() {
  return (
    <button className="icon-button" type="button" aria-label="Notifications" title="Notifications">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </svg>
      <span className="notification-badge">0</span>
    </button>
  );
}
