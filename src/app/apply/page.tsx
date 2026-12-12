"use client";
import { useEffect, useRef, useState } from "react";
import { usePersona } from "@/lib/persona-context";
import type { NewcomerInput } from "@/lib/newcomers";
import type { RetentionMatch } from "@/lib/notices";
import {
  PreferencesForm,
  type ProfileFields,
} from "@/components/apply/PreferencesForm";
import { RoomPool } from "@/components/apply/RoomPool";
import { SigningDialog } from "@/components/apply/SigningDialog";
type Pool = {
  memberId: string;
  matches: RetentionMatch[];
  profile: ProfileFields | null;
  geocode: { source: string } | null;
  signedLease?: { roomId: string | null; startDate: string | null } | null;
};
function Workspace({
  initialMemberId,
  focusFallback,
}: Readonly<{ initialMemberId: string | null; focusFallback: () => void }>) {
  const [memberId, setMemberId] = useState(initialMemberId),
    [pool, setPool] = useState<Pool | null>(null),
    [showPool, setShowPool] = useState(false),
    [loading, setLoading] = useState(Boolean(initialMemberId)),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [formKey, setFormKey] = useState(0),
    [retry, setRetry] = useState(0);
  const mounted = useRef(true);
  const signingTrigger = useRef<HTMLButtonElement | null>(null);
  const [signing, setSigning] = useState<RetentionMatch | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    const saved = new URLSearchParams(window.location.search).get("applicant");
    if (saved && /^usr_demo_[a-f0-9]{7}$/.test(saved)) setMemberId(saved);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    if (!memberId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`/api/newcomers/${memberId}/pool`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) {
          if (r.status === 404 && memberId.startsWith("usr_demo_")) {
            window.history.replaceState(null, "", "/apply");
            setMemberId(null);
            setPool(null);
            setFormKey((k) => k + 1);
          }
          throw new Error(data.error);
        }
        setPool(data);
        setShowPool(true);
        setFormKey((k) => k + 1);
        setError("");
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [memberId, retry]);
  async function save(profile: NewcomerInput) {
    setBusy(true);
    setShowPool(false);
    setError("");
    try {
      const [response] = await Promise.all([
        fetch("/api/newcomers/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...profile, memberId: memberId ?? undefined }),
        }),
        new Promise((resolve) => setTimeout(resolve, 1000)),
      ]);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (!mounted.current) return;
      setPool(data);
      setShowPool(true);
      setMemberId(data.memberId);
      if (data.memberId.startsWith("usr_demo_"))
        window.history.replaceState(
          null,
          "",
          `/apply?applicant=${encodeURIComponent(data.memberId)}`,
        );
    } catch (e) {
      if (mounted.current)
        setError(e instanceof Error ? e.message : "Unable to save profile.");
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <>
      <div className="apply-toolbar">
        <p>
          Choose your next home, then the people and atmosphere that make it
          yours.
        </p>
      </div>
      {pool?.profile && (
        <p className="eyebrow">
          APPLICANT · {pool.profile.firstName} {pool.profile.lastName}
        </p>
      )}
      {error && (
        <div className="member-state member-state--error" role="alert">
          <p>{error}</p>
          {!pool && memberId && (
            <button
              className="ops-action-button"
              onClick={() => setRetry((r) => r + 1)}
            >
              Retry pool
            </button>
          )}
        </div>
      )}
      {pool?.signedLease ? (
        <div className="member-state" role="status">
          <h2>Your lease is signed</h2>
          <p>
            Your simulated home is reserved. Move-in:{" "}
            {pool.signedLease.startDate?.slice(0, 10)}.
          </p>
        </div>
      ) : loading ? (
        <div className="member-state" role="status">
          Loading your saved preferences…
        </div>
      ) : (
        <PreferencesForm
          key={formKey}
          initial={pool?.profile}
          existing={Boolean(memberId)}
          busy={busy}
          onSubmit={save}
        />
      )}
      {busy && (
        <div className="apply-pool-loading" role="status" aria-live="polite">
          <span className="apply-spinner" aria-hidden="true" />
          <span>Finding your best room matches…</span>
        </div>
      )}
      {pool && showPool && !loading && !busy && !pool.signedLease && (
        <RoomPool
          matches={pool.matches}
          locationSource={pool.geocode?.source}
          onSign={(match, trigger) => {
            signingTrigger.current = trigger;
            setSigning(match);
          }}
        />
      )}
      {signing && memberId && pool?.profile && (
        <SigningDialog
          key={signing.roomId}
          memberId={memberId}
          contact={pool.profile}
          match={signing}
          onClose={() => setSigning(null)}
          onRestoreFocus={(useFallback) => {
            if (!useFallback && signingTrigger.current?.isConnected)
              signingTrigger.current.focus();
            else focusFallback();
          }}
          onRefresh={() => setRetry((r) => r + 1)}
        />
      )}
      <p className="notice-attribution">
        Location estimates use curated hubs and approximate house district
        points. Online lookup, when enabled: ©{" "}
        <a href="https://www.openstreetmap.org/copyright">
          OpenStreetMap contributors
        </a>
        . Preferences and explanations work offline.
      </p>
    </>
  );
}
export default function ApplyPage() {
  const applicationHeading = useRef<HTMLHeadingElement>(null);
  const { selectedPersona } = usePersona();
  return (
    <section className="member-page">
      <header className="member-page-header">
        <div>
          <p className="eyebrow">NEWCOMER / FIND YOUR PEOPLE</p>
          <h1 ref={applicationHeading} tabIndex={-1}>
            Your home. Your people.
          </h1>
          <p className="member-page-header__lede">
            A room is only the beginning. Find the house that feels like you.
          </p>
        </div>
      </header>
      <Workspace
        key={selectedPersona.id}
        focusFallback={() => applicationHeading.current?.focus()}
        initialMemberId={
          selectedPersona.kind === "newcomer" ? selectedPersona.memberId : null
        }
      />
    </section>
  );
}
