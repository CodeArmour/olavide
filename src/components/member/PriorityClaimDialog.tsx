"use client";

import React, { useEffect, useRef, useState } from "react";

import type { BlueprintRoom, PriorityClaimResult } from "../../lib/blueprint";

type PriorityClaimDialogProps = {
  room: BlueprintRoom;
  memberId?: string;
  onClose: () => void;
  onComplete: (result: PriorityClaimResult) => void;
};

export function PriorityClaimDialog({ room, memberId, onClose, onComplete }: Readonly<PriorityClaimDialogProps>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isClaimed = room.viewerClaim === "watching" || room.viewerClaim === "notified";

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
    heading.current?.focus();
    return () => node?.close();
  }, []);

  async function submit(action: "join" | "cancel") {
    if (!memberId) return;
    setWorking(true);
    setError(null);
    try {
      const response = await fetch("/api/priority-claims", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ memberId, roomId: room.id, action }),
      });
      const payload = (await response.json()) as PriorityClaimResult & { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Priority claim is unavailable.");
      onComplete(payload);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Priority claim is unavailable.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="blueprint-dialog"
      aria-labelledby="priority-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!working) onClose();
      }}
      onClick={(event) => {
        if (!working && event.target === dialog.current) onClose();
      }}
    >
      <div className="blueprint-dialog__body">
        <div className="blueprint-dialog__header">
          <div>
            <p className="eyebrow">PRIORITY WATCH</p>
            <h2 id="priority-dialog-title" ref={heading} tabIndex={-1}>Room #{room.number ?? "—"}</h2>
          </div>
          <button className="blueprint-dialog__close" type="button" onClick={onClose} disabled={working} aria-label="Close priority claim dialog">×</button>
        </div>
        <p className="blueprint-dialog__lede">{room.rent === null ? "Room details pending." : `€${room.rent.toLocaleString("en-GB")} / month · ${room.surface ?? "—"} m² · ${room.bathroom ?? "bath unknown"}`}</p>
        <p className="blueprint-dialog__privacy">The current resident’s lease timing stays private until they formally give notice.</p>
        {isClaimed && <p className="blueprint-dialog__position" role="status">You are #{room.viewerClaimPosition ?? "—"} in the priority queue if this room opens.</p>}
        {error && <p className="blueprint-dialog__error" role="alert">{error}</p>}
        <div className="blueprint-dialog__actions">
          <button className="ops-action-button" type="button" onClick={onClose} disabled={working}>Keep browsing</button>
          {memberId && <button className={isClaimed ? "ops-action-button" : "blueprint-dialog__primary"} type="button" onClick={() => void submit(isClaimed ? "cancel" : "join")} disabled={working}>{working ? "Saving…" : isClaimed ? "Cancel priority claim" : "Join Priority Queue"}</button>}
        </div>
      </div>
    </dialog>
  );
}
