"use client";
import { useRef, useState } from "react";
import type { NewcomerInput } from "../../lib/newcomers";
import { CITY_HUBS } from "../../lib/house-coordinates";
export type ProfileFields = Omit<NewcomerInput, "desiredAtmosphere"> & {
  desiredAtmosphere: string;
};
export function PreferencesForm({
  initial,
  existing,
  busy,
  onSubmit,
}: Readonly<{
  initial?: ProfileFields | null;
  existing: boolean;
  busy: boolean;
  onSubmit: (profile: NewcomerInput) => Promise<void>;
}>) {
  const [step, setStep] = useState(1),
    [atmosphere, setAtmosphere] = useState(
      ["Lively", "Cosy", "Creative", "Professional", "Calm"].includes(
        initial?.desiredAtmosphere ?? "",
      )
        ? initial!.desiredAtmosphere
        : "Lively",
    );
  const ref = useRef<HTMLFormElement>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    await onSubmit({
      firstName: String(data.get("firstName")),
      lastName: String(data.get("lastName")),
      email: String(data.get("email")),
      cityId: String(data.get("cityId")) as NewcomerInput["cityId"],
      budgetMin: Number(data.get("budgetMin")),
      budgetMax: Number(data.get("budgetMax")),
      moveinDate: String(data.get("moveinDate")),
      durationMonths: Number(data.get("durationMonths")),
      desiredAtmosphere: atmosphere as NewcomerInput["desiredAtmosphere"],
      interests: String(data.get("interests"))
        .split(",")
        .map((i) => i.trim())
        .filter(Boolean),
      workplaceAddress: String(data.get("workplaceAddress") ?? ""),
      freeTextVibe: String(data.get("freeTextVibe") ?? ""),
    });
  }
  return (
    <form ref={ref} className="apply-form" onSubmit={submit}>
      <div className="apply-steps" aria-label="Profile progress">
        <span aria-current={step === 1 ? "step" : undefined}>
          01 · Your next home
        </span>
        <span aria-current={step === 2 ? "step" : undefined}>
          02 · Your house vibe
        </span>
      </div>
      <fieldset disabled={busy}>
        <legend className="sr-only">Applicant preferences</legend>
        <div className="apply-fields" hidden={step !== 1}>
          <label>
            First name
            <input
              name="firstName"
              required
              maxLength={80}
              defaultValue={initial?.firstName ?? ""}
              readOnly={existing}
            />
          </label>
          <label>
            Last name
            <input
              name="lastName"
              required
              maxLength={80}
              defaultValue={initial?.lastName ?? ""}
              readOnly={existing}
            />
          </label>
          <label className="apply-wide">
            Email
            <input
              name="email"
              required
              type="email"
              defaultValue={initial?.email ?? ""}
              placeholder="you@example.com"
              readOnly={existing}
            />
            <small>
              {existing
                ? "Contact details come from your existing demo profile."
                : "Use an example.com address for this synthetic demo."}
            </small>
          </label>
          <label>
            Destination city
            <select name="cityId" defaultValue={initial?.cityId ?? "cty_mad"}>
              {Object.entries(CITY_HUBS).map(([id, c]) => (
                <option key={id} value={id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Move-in date
            <input
              name="moveinDate"
              type="date"
              required
              min={new Date().toISOString().slice(0, 10)}
              defaultValue={initial?.moveinDate ?? "2027-01-10"}
            />
          </label>
          <label>
            Minimum monthly budget
            <input
              name="budgetMin"
              type="number"
              required
              min={0}
              max={10000}
              defaultValue={initial?.budgetMin ?? 600}
            />
          </label>
          <label>
            Maximum monthly budget
            <input
              name="budgetMax"
              type="number"
              required
              min={1}
              max={10000}
              defaultValue={initial?.budgetMax ?? 1200}
            />
          </label>
          <label>
            Duration (months)
            <input
              name="durationMonths"
              type="number"
              required
              min={1}
              max={36}
              defaultValue={initial?.durationMonths ?? 6}
            />
          </label>
        </div>
        <div className="apply-fields" hidden={step !== 2}>
          <label className="apply-wide">
            Preferred house atmosphere
            <select
              value={atmosphere}
              onChange={(e) => setAtmosphere(e.target.value)}
            >
              {["Lively", "Cosy", "Creative", "Professional", "Calm"].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
          </label>
          <label className="apply-wide">
            Interests (separate with commas)
            <input
              name="interests"
              maxLength={600}
              defaultValue={initial?.interests.join(", ") ?? "Art, Cooking"}
              placeholder="Art, Yoga, Cooking"
            />
          </label>
          <label className="apply-wide">
            Workplace or neighbourhood (optional)
            <input
              name="workplaceAddress"
              maxLength={255}
              defaultValue={initial?.workplaceAddress ?? ""}
              placeholder="e.g. Gran Vía, Madrid"
            />
            <small>
              Used for approximate straight-line distances. Matching also works
              without it.
            </small>
          </label>
          <label className="apply-wide">
            What makes a house feel like home? (optional)
            <textarea
              name="freeTextVibe"
              rows={3}
              maxLength={2000}
              defaultValue={initial?.freeTextVibe ?? ""}
            />
          </label>
        </div>
      </fieldset>
      <footer>
        {step === 1 ? (
          <button
            type="button"
            className="apply-primary"
            disabled={busy}
            onClick={() => {
              if (ref.current?.reportValidity()) setStep(2);
            }}
          >
            Next · House vibe →
          </button>
        ) : (
          <>
            <button
              type="button"
              className="ops-action-button"
              disabled={busy}
              onClick={() => setStep(1)}
            >
              ← Back to preferences
            </button>
            <button type="submit" className="apply-primary" disabled={busy}>
              {busy
                ? "Finding your matches…"
                : "Save preferences & find rooms →"}
            </button>
          </>
        )}
      </footer>
    </form>
  );
}
