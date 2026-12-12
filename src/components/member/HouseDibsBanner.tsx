"use client";
import { useCallback, useEffect, useState } from "react";
import {
  TransferEligibilityPanel,
  type MemberTransferState,
} from "./TransferEligibilityPanel";
import { ExpressTransferButton } from "./ExpressTransferButton";
type Dashboard = MemberTransferState & {
  opportunities: Array<{
    id: string;
    roomId: string;
    number: number | null;
    rent: number;
    canClaim: boolean;
    message: string;
    availableFrom: string | null;
    dibsExpiresAt: string | null;
    hopCount: number;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    body: string;
    type: string;
  }>;
  signedLease: { roomId: string; startDate: string } | null;
};
export function HouseDibsBanner({
  memberId,
  onSwap,
}: Readonly<{ memberId: string; onSwap?: () => Promise<void> }>) {
  const [data, setData] = useState<Dashboard | null>(null),
    [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const reload = useCallback(async () => {
    const response = await fetch(
      `/api/members/${encodeURIComponent(memberId)}/dashboard`,
      { cache: "no-store" },
    );
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    setData(result);
    setError("");
  }, [memberId]);
  useEffect(() => {
    let active = true;
    void reload().catch((e) => {
      if (active) setError(e.message);
    });
    return () => {
      active = false;
    };
  }, [reload]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  return (
    <section
      className="dibs-dashboard"
      aria-label="House Dibs and your updates"
    >
      <header>
        <div>
          <p className="eyebrow">HOUSEMATES FIRST</p>
          <h2>House Dibs</h2>
        </div>
        <button
          className="ops-action-button"
          onClick={() => void reload().catch((e) => setError(e.message))}
        >
          Refresh updates
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      {data && <TransferEligibilityPanel data={data} />}
      {!data && !error && (
        <p role="status">Loading your housemate opportunities…</p>
      )}
      {data?.signedLease && (
        <div className="dibs-success" role="status">
          <h3>Your swap is confirmed.</h3>
          <p>
            Your signed room lease begins{" "}
            {data.signedLease.startDate.slice(0, 10)}. The blueprint below shows
            the room attribution and your previous room’s new cascade.
          </p>
        </div>
      )}
      {data?.opportunities.map((o) => {
        const minutes = Math.max(
          0,
          Math.ceil(
            ((o.dibsExpiresAt ? Date.parse(o.dibsExpiresAt) : 0) - now) / 60000,
          ),
        );
        return (
          <article className="dibs-opportunity" key={o.id}>
            <div>
              <p className="eyebrow">PRIORITY WINDOW · HOP {o.hopCount}</p>
              <h3>Room #{o.number}</h3>
              <p>
                €{o.rent} / month · Move in {o.availableFrom?.slice(0, 10)}
              </p>
              <p>{o.message}</p>
              <strong>
                {minutes
                  ? `${Math.floor(minutes / 60)}h ${minutes % 60}m remaining`
                  : "Priority window ended"}
              </strong>
            </div>
            {o.canClaim && minutes > 0 && (
              <ExpressTransferButton
                eligibility={data?.eligibility}
                memberId={memberId}
                roomId={o.roomId}
                onComplete={async () => {
                  await reload();
                  await onSwap?.();
                }}
              />
            )}
          </article>
        );
      })}
      {data && !data.opportunities.length && !data.signedLease && (
        <p>
          No open priority windows in your house. Join a room’s queue below to
          be first when it opens.
        </p>
      )}
      {Boolean(data?.notifications.length) && (
        <div className="dibs-updates">
          <h3>Your updates</h3>
          {data!.notifications.slice(0, 5).map((n) => (
            <article key={n.id}>
              <strong>{n.title}</strong>
              <p>{n.body}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
