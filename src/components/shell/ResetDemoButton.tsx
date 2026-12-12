"use client";

import { useState } from "react";

type ResetState = "idle" | "loading" | "success" | "error";

export function ResetDemoButton({ onReset }: Readonly<{ onReset?: () => Promise<void> }>) {
  const [state, setState] = useState<ResetState>("idle");

  async function handleReset() {
    setState("loading");
    try {
      const response = await fetch("/api/demo/reset", { method: "POST" });
      if (!response.ok) throw new Error(`Reset returned ${response.status}`);
      await onReset?.();
      setState("success");
      window.setTimeout(() => setState("idle"), 2200);
    } catch {
      setState("error");
    }
  }

  const label = state === "loading" ? "Resetting…" : state === "success" ? "Demo reset" : state === "error" ? "Try reset again" : "Reset demo";

  return (
    <button className="reset-button" type="button" onClick={handleReset} disabled={state === "loading"} aria-live="polite">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M4 4v6h6M20 20v-6h-6M5.2 15a7 7 0 0 0 11.6 2.2L20 14M4 10l3.2-3.2A7 7 0 0 1 18.8 9" />
      </svg>
      <span>{label}</span>
    </button>
  );
}
