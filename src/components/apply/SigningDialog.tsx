"use client";
import { useEffect, useRef, useState } from "react";
import type { RetentionMatch } from "../../lib/notices";
import { RoomTakenState } from "./RoomTakenState";

export function SigningDialog({
  memberId,
  contact,
  match,
  onClose,
  onRefresh,
  onRestoreFocus,
}: Readonly<{
  memberId: string;
  contact: { firstName: string; lastName: string; email: string };
  match: RetentionMatch;
  onClose: () => void;
  onRefresh: () => void;
  onRestoreFocus: (useFallback: boolean) => void;
}>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(1);
  const [employment, setEmployment] = useState("");
  const [document, setDocument] = useState("SIMULATED-DEMO1234");
  const [confirmed, setConfirmed] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [taken, setTaken] = useState(false);
  const [signed, setSigned] = useState(false);
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
    return () => node?.close();
  }, []);
  useEffect(() => {
    heading.current?.focus();
  }, [step, taken, signed]);
  function close(refresh = false) {
    dialog.current?.close();
    onClose();
    if (refresh) onRefresh();
    // Unmounting a modal loses native focus restoration. Refresh also removes
    // room triggers, so completed signing returns to the stable page heading.
    requestAnimationFrame(() => onRestoreFocus(refresh));
  }
  function finish() {
    close(true);
  }
  const money = (value: number) =>
    new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: match.currency,
    }).format(value);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (step === 1) {
      setStep(2);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/newcomers/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId,
          roomId: match.roomId,
          applicationId: match.applicationId,
          proposalId: match.proposalId,
          employment,
          idDocumentNumber: document,
          acceptedTerms: terms,
        }),
      });
      const result = await response.json();
      if (response.status === 409 && result.code === "ROOM_TAKEN") {
        setTaken(true);
        return;
      }
      if (!response.ok) throw new Error(result.error);
      setSigned(true);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to sign. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="signing-dialog"
      aria-labelledby="signing-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) {
          if (taken || signed) finish();
          else close();
        }
      }}
    >
      <header className="blueprint-dialog__header">
        <div>
          <p className="eyebrow">
            {signed
              ? "CONFIRMED"
              : taken
                ? "AVAILABILITY UPDATE"
                : `STEP ${step} OF 2 · DEMO SIGNING`}
          </p>
          <h2 id="signing-title" ref={heading} tabIndex={-1}>
            {signed
              ? "Your lease is signed"
              : `Room #${match.number} · ${match.houseName}`}
          </h2>
        </div>
        <button
          type="button"
          className="ops-action-button"
          disabled={busy}
          aria-label="Close signing dialog"
          onClick={() => (taken || signed ? finish() : close())}
        >
          ×
        </button>
      </header>
      {taken ? (
        <RoomTakenState onReturn={finish} />
      ) : signed ? (
        <div role="status">
          <p>
            Your simulated lease starts{" "}
            {match.moveinDate ?? match.availableFrom}. This room is yours.
          </p>
          <button className="apply-primary" onClick={finish}>
            Back to your application →
          </button>
        </div>
      ) : (
        <form onSubmit={submit}>
          {step === 1 ? (
            <fieldset disabled={busy}>
              <legend>Confirm your demo details</legend>
              <p>
                {contact.firstName} {contact.lastName}
                <br />
                {contact.email}
              </p>
              <label className="signing-check">
                <input
                  type="checkbox"
                  required
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                These contact details are correct.
              </label>
              <label>
                Employment status
                <select
                  required
                  value={employment}
                  onChange={(e) => setEmployment(e.target.value)}
                >
                  <option value="">Choose status</option>
                  <option value="employed">Employed</option>
                  <option value="self_employed">Self employed</option>
                  <option value="student">Student</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label>
                Synthetic ID check code
                <input
                  required
                  value={document}
                  onChange={(e) => setDocument(e.target.value)}
                  pattern="SIMULATED-[A-Z0-9]{4,16}"
                  maxLength={26}
                  aria-describedby="signing-privacy"
                />
              </label>
              <p id="signing-privacy">
                Simulation only. Use SIMULATED-DEMO1234. Never enter real
                identity details or upload documents. This code is discarded.
              </p>
            </fieldset>
          ) : (
            <fieldset disabled={busy}>
              <legend>Review your lease</legend>
              <dl className="signing-summary">
                <div>
                  <dt>Monthly rent</dt>
                  <dd>{money(match.rent)}</dd>
                </div>
                <div>
                  <dt>Monthly charges</dt>
                  <dd>{money(match.monthlyCharges ?? 0)}</dd>
                </div>
                <div>
                  <dt>Total per month</dt>
                  <dd>{money(match.rent + (match.monthlyCharges ?? 0))}</dd>
                </div>
                <div>
                  <dt>Deposit</dt>
                  <dd>{money(match.deposit ?? 0)}</dd>
                </div>
                <div>
                  <dt>Move-in date</dt>
                  <dd>{match.moveinDate ?? match.availableFrom}</dd>
                </div>
              </dl>
              <p>
                The first person to sign gets the room. Availability is checked
                again when you confirm.
              </p>
              <label className="signing-check">
                <input
                  type="checkbox"
                  required
                  checked={terms}
                  onChange={(e) => setTerms(e.target.checked)}
                />
                I accept the simulated lease terms and the amounts above.
              </label>
            </fieldset>
          )}
          {error && (
            <p role="alert" className="blueprint-dialog__error">
              {error}
            </p>
          )}
          <footer>
            {step === 2 && (
              <button
                className="ops-action-button"
                type="button"
                disabled={busy}
                onClick={() => setStep(1)}
              >
                ← Back
              </button>
            )}
            <button className="apply-primary" disabled={busy} type="submit">
              {busy
                ? "Signing…"
                : step === 1
                  ? "Next · Review lease →"
                  : "Sign Lease"}
            </button>
          </footer>
        </form>
      )}
    </dialog>
  );
}
