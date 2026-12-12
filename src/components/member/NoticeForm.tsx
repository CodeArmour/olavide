"use client";
import React, { useEffect, useState } from "react";
import type { NoticeReason } from "../../lib/matchmaker";
import type { RetentionMatch } from "../../lib/notices";
import {
  TransferEligibilityPanel,
  useMemberTransferState,
} from "./TransferEligibilityPanel";
import { MatchCard } from "./MatchCard";
type Context = {
  lease: {
    id: string;
    roomId: string;
    endDate?: string;
    houseName: string;
    cityId: string;
  } | null;
  cities: Array<{ id: string; name: string }>;
  existingNotice: { moveoutDate: string; reason: NoticeReason } | null;
  result: Result | null;
};
type Result = {
  cascade: { id: string };
  matches: RetentionMatch[];
  geocode: { source: string } | null;
};
export function NoticeForm({ memberId }: Readonly<{ memberId: string }>) {
  const transfer = useMemberTransferState(memberId);
  const [context, setContext] = useState<Context | null>(null);
  const [reason, setReason] = useState<NoticeReason>("moving_city");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/notices?memberId=${encodeURIComponent(memberId)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (r) => {
        const data: Context & { error?: string } = await r.json();
        if (!r.ok) throw new Error(data.error);
        setContext(data);
        setResult(data.result);
        if (data.existingNotice) setReason(data.existingNotice.reason);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [memberId, retry]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!context?.lease) return;
    const form = new FormData(event.currentTarget);
    setWorking(true);
    setError("");
    try {
      const response = await fetch("/api/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId,
          leaseId: context.lease.id,
          moveoutDate: form.get("moveoutDate"),
          reason,
          targetCityId:
            reason === "moving_city" ? form.get("targetCityId") : undefined,
          workplaceAddress: form.get("workplaceAddress") || undefined,
          notes: form.get("notes") || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Notice could not be saved.");
    } finally {
      setWorking(false);
    }
  }
  return (
    <section className="notice-workspace" aria-labelledby="notice-title">
      <header className="notice-heading">
        <p className="eyebrow">GIVE NOTICE / YOUR NEXT CHAPTER</p>
        <h2 id="notice-title">A move can still feel like home.</h2>
        <p>
          Tell us what’s changing. We’ll open your room to housemates for 48
          hours and find alternatives that fit your next chapter.
        </p>
      </header>
      <TransferEligibilityPanel data={transfer.data} error={transfer.error} />
      {error && (
        <div className="member-state member-state--error" role="alert">
          <p>{error}</p>
          {!context && (
            <button
              className="ops-action-button"
              onClick={() => {
                setError("");
                setRetry((n) => n + 1);
              }}
            >
              Retry loading
            </button>
          )}
        </div>
      )}
      {!context && !error && <p role="status">Loading your current lease…</p>}
      {transfer.data?.signedLease ? (
        <div className="notice-confirmation" role="status">
          <p className="eyebrow">TRANSFER CONFIRMED</p>
          <h3>Your new lease is signed.</h3>
          <p>
            Your new home starts{" "}
            {transfer.data.signedLease.startDate.slice(0, 10)}. Check the Member
            Hub for your previous room’s current attribution.
          </p>
          <a href="/member">View your transfer and house updates →</a>
        </div>
      ) : result ? (
        <>
          <div className="notice-confirmation" role="status">
            <p className="eyebrow">NOTICE SAVED</p>
            <h3>Your notice is saved.</h3>
            <p>
              Check the Member Hub for your room’s current priority window or
              attribution.
            </p>
            <a href="/member">View the updated house blueprint →</a>
          </div>
          <div className="notice-results">
            <div>
              <p className="eyebrow">YOUR NEXT CHAPTER</p>
              <h3>
                {result.matches.length
                  ? `${result.matches.length} matches worth exploring`
                  : reason === "other"
                    ? "Your notice is complete"
                    : "No suitable rooms right now"}
              </h3>
              <p>
                Scores combine budget, move-in timing, house vibe
                {result.geocode ? ", and workplace proximity" : ""}.{" "}
                {result.geocode?.source === "city_hub"
                  ? "Address not located: distances use the city centre."
                  : result.geocode
                    ? "Distances use approximate house locations."
                    : "Without a workplace, its weight goes to the other factors."}
              </p>
            </div>
            <div className="notice-match-grid">
              {result.matches.map((match, index) => (
                <MatchCard
                  key={match.roomId}
                  match={match}
                  index={index}
                  memberId={memberId}
                  eligibility={transfer.data?.eligibility}
                  disabled={
                    !transfer.data || Boolean(transfer.data.signedLease)
                  }
                  onComplete={async () => {
                    await transfer.reload();
                    setRetry((value) => value + 1);
                  }}
                />
              ))}
            </div>
          </div>
        </>
      ) : context?.existingNotice ? (
        <div className="notice-confirmation" role="status">
          <h3>You’ve already given notice.</h3>
          <p>
            Your departure date is{" "}
            {context.existingNotice.moveoutDate.slice(0, 10)}. Check your room’s
            current attribution in the Member Hub.
          </p>
          <a href="/member">View house blueprint →</a>
        </div>
      ) : context?.lease ? (
        <form className="notice-form" onSubmit={submit}>
          <p className="notice-current">
            Current home <strong>{context.lease.houseName}</strong>
          </p>
          <div className="notice-form__fields">
            <label>
              Move-out date
              <input
                required
                type="date"
                name="moveoutDate"
                min={new Date().toISOString().slice(0, 10)}
                defaultValue={context.lease.endDate}
              />
            </label>
            <label>
              What’s changing?
              <select
                name="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as NoticeReason)}
              >
                <option value="too_expensive">Too expensive</option>
                <option value="house_or_roommate_issues">
                  Issues in the house / roommates
                </option>
                <option value="moving_city">Moving to another city</option>
                <option value="other">Other</option>
              </select>
            </label>
            {reason === "moving_city" && (
              <label>
                Destination city
                <select name="targetCityId" required defaultValue="">
                  <option value="" disabled>
                    Choose your next city
                  </option>
                  {context.cities
                    .filter((c) => c.id !== context.lease!.cityId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {reason !== "other" && (
              <label>
                Workplace or neighbourhood (optional)
                <input
                  name="workplaceAddress"
                  maxLength={255}
                  placeholder="e.g. Station F, Paris"
                />
                <small>
                  Helps estimate proximity. Offline city locations are
                  available.
                </small>
              </label>
            )}
            <label className="notice-form__notes">
              Anything you’d like us to know? (optional)
              <textarea name="notes" maxLength={2000} rows={3} />
            </label>
          </div>
          <div className="notice-form__footer">
            <p>
              {reason === "too_expensive"
                ? "We’ll show cheaper rooms in your city."
                : reason === "house_or_roommate_issues"
                  ? "We’ll look in other houses in your city."
                  : reason === "moving_city"
                    ? "We’ll find up to three rooms in your destination city."
                    : "We’ll save your notice without retention offers."}
            </p>
            <button disabled={working} type="submit">
              {working
                ? "Saving your notice…"
                : "Submit notice & see next steps →"}
            </button>
          </div>
        </form>
      ) : (
        context && (
          <div className="member-state">
            <p>No active lease found for this persona.</p>
          </div>
        )
      )}
      <p className="notice-attribution">
        Location estimates: curated city hubs and district approximations.
        Online lookup, when enabled: ©{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap contributors
        </a>
        . Scores and explanations remain available offline.
      </p>
    </section>
  );
}
