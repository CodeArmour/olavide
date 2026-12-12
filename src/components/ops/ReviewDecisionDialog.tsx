"use client";
import { useEffect, useRef, useState } from "react";
export function ReviewDecisionDialog({
  requestId,
  memberName,
  decision,
  onClose,
  onComplete,
}: Readonly<{
  requestId: string;
  memberName: string;
  decision: "approve" | "reject";
  onClose: () => void;
  onComplete: () => Promise<void>;
}>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [notes, setNotes] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const node = dialog.current;
    // Guard against React StrictMode double-mounting calling showModal on an open dialog.
    if (node && !node.open) node.showModal();
    heading.current?.focus();
    return () => node?.close();
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/ops/reviews/${encodeURIComponent(requestId)}/decision`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision,
            reviewNotes: notes.trim() || undefined,
          }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      await onComplete();
      onClose();
      window.dispatchEvent(new Event("notifications-changed"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save decision.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="review-dialog"
      aria-labelledby="review-decision-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form onSubmit={(event) => void submit(event)}>
        <p className="eyebrow">EMPLOYEE DECISION</p>
        <h2 id="review-decision-title" ref={heading} tabIndex={-1}>
          {decision === "approve" ? "Approve transfer" : "Reject request"}
        </h2>
        <p>{memberName}</p>
        <p>
          {decision === "approve"
            ? "Approval rechecks availability and signs the lease in one transaction. If another signer won, this request stays pending for you to coordinate an alternative."
            : "The current lease stays unchanged. Your explanation will appear in the member's updates."}
        </p>
        <label>
          Decision notes{decision === "approve" ? " (optional)" : ""}
          <textarea
            required={decision === "reject"}
            maxLength={2000}
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="transfer-actions">
          <button
            className="ops-action-button"
            type="button"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="ops-action-button dibs-primary" disabled={busy}>
            {busy
              ? "Saving…"
              : decision === "approve"
                ? "Approve & sign lease"
                : "Reject & notify member"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
