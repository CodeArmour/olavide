import { describe, it, expect } from "vitest";
import { evaluateTransferEligibility } from "./eligibility";
const now = new Date("2026-12-12T12:00:00Z");
describe("transfer eligibility", () => {
  it.each([179, 180, 181])(
    "uses a strict 180-day boundary (%i days)",
    (days) => {
      const result = evaluateTransferEligibility(
        [],
        new Date(+now - days * 86400000),
        now,
      );
      expect(result.status).toBe(days < 180 ? "blocked_cooldown" : "eligible");
    },
  );
  it("blocks unresolved write-ups before considering cooldown", () => {
    expect(
      evaluateTransferEligibility(
        [{ resolved: false, summary: "Review kitchen conduct" }],
        now,
        now,
      ),
    ).toMatchObject({
      status: "blocked_writeup",
      writeupSummaries: ["Review kitchen conduct"],
    });
    expect(
      evaluateTransferEligibility(
        [{ resolved: true, summary: "Resolved" }],
        null,
        now,
      ).status,
    ).toBe("eligible");
  });
});
