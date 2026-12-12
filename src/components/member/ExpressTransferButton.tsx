"use client";
import { useState } from "react";
export function ExpressTransferButton({
  memberId,
  roomId,
  onComplete,
}: Readonly<{
  memberId: string;
  roomId: string;
  onComplete: () => Promise<void>;
}>) {
  const [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function claim() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/transfers/express", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId, roomId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      await onComplete();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to claim this room.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="dibs-claim">
      {error && <p role="alert">{error}</p>}
      {confirm ? (
        <>
          <p>
            Confirm this swap? A signed lease will be created and your current
            room will open to the next housemate.
          </p>
          <div>
            <button
              className="ops-action-button"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              Keep my room
            </button>
            <button
              className="ops-action-button dibs-primary"
              disabled={busy}
              onClick={() => void claim()}
            >
              {busy ? "Confirming…" : "Confirm room swap"}
            </button>
          </div>
        </>
      ) : (
        <button
          className="ops-action-button dibs-primary"
          onClick={() => setConfirm(true)}
        >
          Claim room · Express swap →
        </button>
      )}
    </div>
  );
}
