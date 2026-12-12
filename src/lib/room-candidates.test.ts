import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { prisma } from "./prisma";
import { resetDemo } from "./demo-reset";
import { joinPriorityClaim } from "./blueprint";
import { submitNotice } from "./notices";
import { expressTransfer } from "./transfers";
import { promoteToLiveMarket } from "./cascade";
import { getRoomCandidates } from "./room-candidates";
import { GET } from "../app/api/ops/rooms/[roomId]/candidates/route";

describe("Ops candidate tiers", () => {
  beforeEach(() => resetDemo());
  afterEach(() => resetDemo());
  it("skips a watcher who gave notice and shows the next housemate as first", async () => {
    const other = await prisma.lease.findFirstOrThrow({
      where: {
        houseId: "hse_022",
        status: "active",
        memberId: { notIn: ["usr_01553", "usr_01598"] },
      },
      orderBy: { id: "asc" },
    });
    const first = await joinPriorityClaim("usr_01553", "rom_0490");
    const next = await joinPriorityClaim(other.memberId!, "rom_0490");
    await prisma.roomPriorityClaim.update({
      where: { id: first.claimId },
      data: { createdAt: new Date("2026-12-01T00:00:00Z") },
    });
    await prisma.roomPriorityClaim.update({
      where: { id: next.claimId },
      data: { createdAt: new Date("2026-12-02T00:00:00Z") },
    });
    await submitNotice({
      memberId: "usr_01553",
      leaseId: "les_01553",
      reason: "other",
      moveoutDate: "2027-01-10",
    });
    await submitNotice({
      memberId: "usr_01598",
      leaseId: "les_01598",
      reason: "other",
      moveoutDate: "2027-01-10",
    });
    const result = await getRoomCandidates("rom_0490");
    expect(result!.tiers[0].candidates).toMatchObject([
      { memberId: other.memberId, priority: 1, status: "notified" },
    ]);
    expect(
      result!.tiers[0].candidates.some((c) => c.memberId === "usr_01553"),
    ).toBe(false);
  });
  it("returns typed HTTP data, 404 for a missing room and 400 for an invalid identifier", async () => {
    const request = new Request(
      "http://localhost/api/ops/rooms/rom_0480/candidates",
    );
    const response = await GET(request, {
      params: Promise.resolve({ roomId: "rom_0480" }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      roomId: "rom_0480",
      tiers: [{ id: "house_dibs" }, { id: "members" }, { id: "newcomers" }],
    });
    expect(
      (
        await GET(request, {
          params: Promise.resolve({ roomId: "rom_missing" }),
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await GET(request, {
          params: Promise.resolve({ roomId: "x".repeat(17) }),
        })
      ).status,
    ).toBe(400);
  });
  it("shows the same-house watcher first and removes signed winners from actionable candidates", async () => {
    await joinPriorityClaim("usr_01553", "rom_0490");
    const notice = await submitNotice({
      memberId: "usr_01598",
      leaseId: "les_01598",
      reason: "moving_city",
      targetCityId: "cty_par",
      moveoutDate: "2027-01-10",
    });
    const dibs = await getRoomCandidates("rom_0490");
    expect(dibs!.tiers[0].candidates).toMatchObject([
      { memberId: "usr_01553", status: "notified", priority: 1 },
    ]);
    const swap = await expressTransfer({
      memberId: "usr_01553",
      roomId: "rom_0490",
    });
    const taken = await getRoomCandidates("rom_0490");
    expect(taken!.winner?.memberId).toBe("usr_01553");
    expect(taken!.tiers.every((t) => t.candidates.length === 0)).toBe(true);
    expect(taken!.cascadeId).toBe(notice.cascade.id);
    await promoteToLiveMarket(swap.child!.id, { force: true });
    const market = await getRoomCandidates("rom_0473");
    const emma = market!.tiers[2].candidates.find(
      (c) => c.memberId === "usr_02196",
    );
    expect(emma).toMatchObject({ isNewPush: true, status: "proposed" });
    expect(emma!.score).toBeGreaterThanOrEqual(65);
    expect(emma!.breakdown).toMatchObject({
      budget: expect.any(Number),
      dates: expect.any(Number),
      vibe: expect.any(Number),
    });
    const before = await prisma.roomProposal.count();
    await getRoomCandidates("rom_0473");
    expect(await prisma.roomProposal.count()).toBe(before);
  });
  it("shows internal retention matches separately from newcomers and excludes closed applications", async () => {
    const notice = await submitNotice({
      memberId: "usr_01598",
      leaseId: "les_01598",
      reason: "moving_city",
      targetCityId: "cty_par",
      moveoutDate: "2027-01-10",
    });
    const candidates = await getRoomCandidates(notice.matches[0].roomId);
    expect(candidates!.tiers[1].candidates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          memberId: "usr_01598",
          eligibility: "eligible",
        }),
      ]),
    );
    expect(
      candidates!.tiers[2].candidates.some((c) => c.memberId === "usr_01598"),
    ).toBe(false);
    const original = await prisma.application.findUniqueOrThrow({
      where: { id: "app_02196" },
    });
    try {
      await prisma.application.update({
        where: { id: original.id },
        data: { status: "won" },
      });
      await prisma.roomProposal.create({
        data: {
          id: "prop_demo_closed",
          memberId: "usr_02196",
          applicationId: original.id,
          roomId: "rom_0480",
          source: "dynamic_push",
          matchScore: 90,
          status: "proposed",
        },
      });
      const room = await getRoomCandidates("rom_0480");
      expect(
        room!.tiers[2].candidates.some((c) => c.memberId === "usr_02196"),
      ).toBe(false);
    } finally {
      await prisma.application.update({
        where: { id: original.id },
        data: { status: original.status },
      });
    }
    expect(await getRoomCandidates("rom_missing")).toBeNull();
  });
});
