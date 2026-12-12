import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { POST } from "../../src/app/api/newcomers/sign/route";
import { resetDemo } from "../../src/lib/demo-reset";
import { saveNewcomerProfile, getNewcomerPool } from "../../src/lib/newcomers";

const request = (body: unknown) =>
  new Request("http://localhost/api/newcomers/sign", {
    method: "POST",
    body: JSON.stringify(body),
  });
describe("signing HTTP contract", () => {
  beforeEach(() => resetDemo());
  afterEach(() => resetDemo());
  it("returns 400 for malformed JSON and invalid signing details", async () => {
    expect(
      (
        await POST(
          new Request("http://localhost/api/newcomers/sign", {
            method: "POST",
            body: "{",
          }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await POST(
          request({ acceptedTerms: false, idDocumentNumber: "REAL-ID" }),
        )
      ).status,
    ).toBe(400);
  });
  it("returns 201 to the winner and recoverable 409 to a stale applicant", async () => {
    const profile = {
      firstName: "Synthetic",
      lastName: "Signer",
      email: "signing@example.com",
      cityId: "cty_mad" as const,
      budgetMin: 600,
      budgetMax: 1400,
      moveinDate: "2027-01-10",
      durationMonths: 6,
      desiredAtmosphere: "Lively" as const,
      interests: ["Art"],
    };
    const first = await saveNewcomerProfile(profile);
    const second = await saveNewcomerProfile({
      ...profile,
      email: "second@example.com",
    });
    const match = first.matches[0];
    const body = {
      memberId: first.memberId,
      applicationId: match.applicationId,
      roomId: match.roomId,
      proposalId: match.proposalId,
      employment: "employed",
      idDocumentNumber: "SIMULATED-DEMO1234",
      acceptedTerms: true,
    };
    expect((await POST(request(body))).status).toBe(201);
    const otherMatch = second.matches.find((m) => m.roomId === match.roomId)!;
    const loser = await POST(
      request({
        ...body,
        memberId: second.memberId,
        applicationId: otherMatch.applicationId,
        proposalId: otherMatch.proposalId,
      }),
    );
    expect(loser.status).toBe(409);
    expect(await loser.json()).toMatchObject({ code: "ROOM_TAKEN" });
    const winnerPool = await getNewcomerPool(first.memberId);
    expect(winnerPool.matches).toEqual([]);
    expect(winnerPool).toHaveProperty("signedLease.roomId", match.roomId);
    expect(
      (await getNewcomerPool(second.memberId)).matches.some(
        (m) => m.roomId === match.roomId,
      ),
    ).toBe(false);
  });
});
