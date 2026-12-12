"use client";
import { useState } from "react";
import type { TransferEligibility } from "@/lib/eligibility";
export function ExpressTransferButton({
  memberId,
  roomId,
  onComplete,
  eligibility,
  disabled = false,
}: Readonly<{
  memberId: string;
  roomId: string;
  onComplete: () => Promise<void>;
  eligibility?: TransferEligibility;
  disabled?: boolean;
}>) {
  const [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [slot, setSlot] = useState("");
  const mode = eligibility?.status ?? "eligible";
  const label =
    mode === "blocked_writeup"
      ? "Request Human Review"
      : mode === "blocked_cooldown"
        ? "Book 15-min Switch Call"
        : "1-Click Express Transfer";
  async function claim() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/transfers/express", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId,
          roomId,
          preferredCallSlot:
            mode === "blocked_cooldown" && slot
              ? new Date(slot).toISOString()
              : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setMessage(
        data.request
          ? data.request.status === "call_scheduled"
            ? "Your 15-min switch call is booked. The room remains open until approval and signing."
            : "Human review requested. Your current lease is unchanged; the room remains open until approval and signing."
          : "Transfer confirmed. Your new lease is signed.",
      );
      setConfirm(false);
      await onComplete();
      window.dispatchEvent(new Event("notifications-changed"));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to complete this transfer.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="dibs-claim">
      {error && (
        <p role="alert">
          {error} <a href="/market">Refresh available homes →</a>
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {confirm ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void claim();
          }}
        >
          <p>
            {mode === "eligible"
              ? "Confirm this transfer? Your profile and deposit carry over, and your current room enters the cascade."
              : "Cohabs will review your request. Your current lease stays unchanged until approval; this request does not reserve the room."}
          </p>
          {mode === "blocked_cooldown" && (
            <label>
              Preferred 15-min call time
              <input
                type="datetime-local"
                required
                value={slot}
                min={new Date(Date.now() + 60000)
                  .toLocaleString("sv-SE")
                  .slice(0, 16)
                  .replace(" ", "T")}
                onChange={(e) => setSlot(e.target.value)}
              />
            </label>
          )}
          <div className="transfer-actions">
            <button
              className="ops-action-button"
              type="button"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              Cancel
            </button>
            <button
              className="ops-action-button dibs-primary"
              type="submit"
              disabled={busy}
            >
              {busy
                ? "Saving…"
                : mode === "eligible"
                  ? "Confirm room swap"
                  : label}
            </button>
          </div>
        </form>
      ) : (
        <button
          className="ops-action-button dibs-primary"
          disabled={disabled || Boolean(message)}
          onClick={() => setConfirm(true)}
        >
          {label}
        </button>
      )}
    </div>
  );
}
