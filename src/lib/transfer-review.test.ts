import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { prisma } from "./prisma";
import { resetDemo } from "./demo-reset";
import { getMarketRooms } from "./market";
import {
  expressTransfer,
  decideTransferRequest,
  getMemberDashboard,
  claimHouseDibs,
} from "./transfers";
import { submitNotice } from "./notices";
const callSlot = () =>
  new Date(Math.floor((Date.now() + 86400000) / 1000) * 1000).toISOString();
describe("transfer review transactions", () => {
  beforeEach(() => resetDemo());
  afterEach(() => resetDemo());
  it("only offers retention rooms that are available by the published departure", async () => {
    const notice = await submitNotice({ memberId: "usr_01598", leaseId: "les_01598", reason: "moving_city", targetCityId: "cty_par", moveoutDate: "2027-01-10" });
    expect(notice.matches.length).toBeGreaterThan(0);
    expect(notice.matches.every(match => match.availableFrom <= "2027-01-10")).toBe(true);
    const result = await expressTransfer({ memberId: "usr_01598", roomId: notice.matches[0].roomId });
    expect(result.lease?.startDate?.toISOString().slice(0, 10)).toBe("2027-01-10");
  });
  it("rejects a destination after the committed departure without changing the replacement or either room", async () => {
    const notice = await submitNotice({ memberId: "usr_01598", leaseId: "les_01598", reason: "moving_city", targetCityId: "cty_par", moveoutDate: "2027-01-10" });
    await claimHouseDibs("usr_01553", "rom_0490");
    const target = (await getMarketRooms("cty_par")).rooms.find(r => r.availableFrom > "2027-01-10")!;
    expect(target).toBeDefined();
    const snapshot = async () => ({
      notice: await prisma.exitNotice.findUnique({ where: { id: notice.notice.id } }),
      cascade: await prisma.roomCascade.findUnique({ where: { id: notice.cascade.id } }),
      leases: await prisma.lease.findMany({ where: { roomId: { in: ["rom_0490", target.roomId] } }, orderBy: { id: "asc" } }),
      rooms: await prisma.room.findMany({ where: { id: { in: ["rom_0490", target.roomId] } }, orderBy: { id: "asc" } }),
    });
    const before = await snapshot();
    await expect(expressTransfer({ memberId: "usr_01598", roomId: target.roomId })).rejects.toMatchObject({ code: "DATE_COORDINATION_REQUIRED" });
    expect(await snapshot()).toEqual(before);
  });
  async function room() {
    return (await getMarketRooms()).rooms.find((r) => r.houseId !== "hse_001")!;
  }
  it("deduplicates unresolved write-up requests without reserving, then rejects and notifies", async () => {
    const target = await room();
    const old = await prisma.lease.findUniqueOrThrow({
      where: { id: "les_00003" },
    });
    const results = await Promise.all([
      expressTransfer({ memberId: "usr_00003", roomId: target.roomId }),
      expressTransfer({ memberId: "usr_00003", roomId: target.roomId }),
    ]);
    expect(results[0].request!.id).toBe(results[1].request!.id);
    expect(results[0].request).toMatchObject({
      status: "pending_review",
      reviewReason: "writeup_history",
    });
    expect(
      await prisma.lease.count({
        where: { roomId: target.roomId, status: "signed" },
      }),
    ).toBe(0);
    await decideTransferRequest(results[0].request!.id, {
      decision: "reject",
      reviewNotes: "Please discuss conduct with your house team.",
    });
    expect(await prisma.lease.findUnique({ where: { id: old.id } })).toEqual(
      old,
    );
    expect(
      await prisma.notification.findFirst({
        where: { memberId: old.memberId!, type: "review_rejected" },
      }),
    ).toMatchObject({ body: expect.stringContaining("conduct") });
  });
  it("approves through the signing transaction and carries deposit; reset restores source", async () => {
    const target = await room();
    const old = await prisma.lease.findUniqueOrThrow({
      where: { id: "les_00003" },
    });
    const { request } = await expressTransfer({
      memberId: "usr_00003",
      roomId: target.roomId,
    });
    const result = await decideTransferRequest(request!.id, {
      decision: "approve",
    });
    expect(result.lease).toMatchObject({
      status: "signed",
      depositAmount: old.depositAmount,
    });
    expect(
      await prisma.transferRequest.findUnique({ where: { id: request!.id } }),
    ).toMatchObject({ status: "approved" });
    await resetDemo();
    expect(await prisma.lease.findUnique({ where: { id: old.id } })).toEqual(
      old,
    );
  });
  it("immediately applies cooldown to a future-dated House Dibs swap and requires a future call slot", async () => {
    await submitNotice({
      memberId: "usr_01598",
      leaseId: "les_01598",
      reason: "other",
      moveoutDate: "2027-01-10",
    });
    await claimHouseDibs("usr_01553", "rom_0490");
    expect((await getMemberDashboard("usr_01553")).eligibility.status).toBe(
      "blocked_cooldown",
    );
    // The signed future lease prevents a second request, even with review.
    await expect(
      expressTransfer({
        memberId: "usr_01553",
        roomId: (await room()).roomId,
        preferredCallSlot: callSlot(),
      }),
    ).rejects.toMatchObject({ code: "TRANSFER_PENDING" });
  });
  it("does not reopen Ines' outgoing attributed notice cascade when she is retained", async () => {
    const departure = await submitNotice({
      memberId: "usr_01598",
      leaseId: "les_01598",
      reason: "moving_city",
      targetCityId: "cty_par",
      moveoutDate: "2027-01-10",
    });
    await claimHouseDibs("usr_01553", "rom_0490");
    const target = (await getMarketRooms("cty_par")).rooms[0];
    const result = await expressTransfer({
      memberId: "usr_01598",
      roomId: target.roomId,
    });
    expect(result.child!.id).toBe(departure.cascade.id);
    expect(
      await prisma.roomCascade.count({ where: { roomId: "rom_0490" } }),
    ).toBe(1);
    expect(
      await prisma.roomCascade.findUnique({
        where: { id: departure.cascade.id },
      }),
    ).toMatchObject({ stage: "attributed" });
    expect(
      await prisma.exitNotice.findFirst({ where: { leaseId: "les_01598" } }),
    ).toMatchObject({ status: "retained_transfer" });
  });
  it("routes the seeded cooldown resident to a persisted future call and validates missing/past slots", async () => {
    const target = await room();
    const input = { memberId: "usr_00010", roomId: target.roomId };
    expect((await getMemberDashboard(input.memberId)).eligibility.status).toBe(
      "blocked_cooldown",
    );
    await expect(expressTransfer(input)).rejects.toMatchObject({
      code: "CALL_SLOT_REQUIRED",
    });
    await expect(
      expressTransfer({ ...input, preferredCallSlot: "2020-01-01T10:00:00Z" }),
    ).rejects.toMatchObject({ code: "CALL_SLOT_REQUIRED" });
    const slot = callSlot();
    const result = await expressTransfer({ ...input, preferredCallSlot: slot });
    expect(result.request).toMatchObject({
      status: "call_scheduled",
      reviewReason: "six_month_cooldown",
      preferredCallSlot: new Date(Math.floor(Date.parse(slot) / 1000) * 1000),
    });
    expect((await expressTransfer(input)).request!.id).toBe(result.request!.id);
  });
  it("cannot bypass write-up review in House Dibs and signs only after approval", async () => {
    await submitNotice({
      memberId: "usr_00006",
      leaseId: "les_00006",
      reason: "other",
      moveoutDate: "2027-01-10",
    });
    await expect(claimHouseDibs("usr_00003", "rom_0002")).rejects.toMatchObject(
      { code: "REVIEW_REQUIRED" },
    );
    const result = await expressTransfer({
      memberId: "usr_00003",
      roomId: "rom_0002",
    });
    expect(result.request!.status).toBe("pending_review");
    expect(
      (await decideTransferRequest(result.request!.id, { decision: "approve" }))
        .lease,
    ).toMatchObject({ status: "signed", roomId: "rom_0002" });
  });
  it("lets exactly one of two reviewed residents win a room and leaves the losing request pending", async () => {
    const target = await room();
    const first = await expressTransfer({
      memberId: "usr_00003",
      roomId: target.roomId,
    });
    const second = await expressTransfer({
      memberId: "usr_00006",
      roomId: target.roomId,
    });
    const results = await Promise.allSettled([
      decideTransferRequest(first.request!.id, { decision: "approve" }),
      decideTransferRequest(second.request!.id, { decision: "approve" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find((r) => r.status === "rejected")).toMatchObject({
      reason: { code: "ROOM_TAKEN" },
    });
    expect(
      await prisma.lease.count({
        where: { roomId: target.roomId, status: "signed" },
      }),
    ).toBe(1);
    expect(
      await prisma.transferRequest.count({
        where: { toRoomId: target.roomId, status: "pending_review" },
      }),
    ).toBe(1);
  });
  it("rechecks off-market and attributed availability on approval, with no partial lease mutation", async () => {
    const target = await room();
    const original = await prisma.room.findUniqueOrThrow({
      where: { id: target.roomId },
    });
    const result = await expressTransfer({
      memberId: "usr_00003",
      roomId: target.roomId,
    });
    try {
      await prisma.room.update({
        where: { id: target.roomId },
        data: { isOffMarket: true },
      });
      await expect(
        decideTransferRequest(result.request!.id, { decision: "approve" }),
      ).rejects.toMatchObject({ code: "ROOM_UNAVAILABLE" });
    } finally {
      await prisma.room.update({
        where: { id: target.roomId },
        data: { isOffMarket: original.isOffMarket },
      });
    }
    await prisma.roomCascade.create({
      data: {
        id: "cascade_demo_review_taken",
        roomId: target.roomId,
        houseId: target.houseId,
        stage: "attributed",
      },
    });
    await expect(
      decideTransferRequest(result.request!.id, { decision: "approve" }),
    ).rejects.toMatchObject({ code: "ROOM_TAKEN" });
    expect(
      await prisma.lease.findUnique({ where: { id: "les_00003" } }),
    ).toMatchObject({ status: "active" });
    expect(
      await prisma.transferRequest.findUnique({
        where: { id: result.request!.id },
      }),
    ).toMatchObject({ status: "pending_review" });
  });
  it("races approved review against newcomer signing through the same room lock", async () => {
    const { getNewcomerPool } = await import("./newcomers");
    const { signAsNewcomer } = await import("./transfers");
    const pool = await getNewcomerPool("usr_02196");
    const target = pool.matches[0];
    const result = await expressTransfer({
      memberId: "usr_00003",
      roomId: target.roomId,
    });
    const results = await Promise.allSettled([
      decideTransferRequest(result.request!.id, { decision: "approve" }),
      signAsNewcomer({
        memberId: pool.memberId,
        roomId: target.roomId,
        applicationId: target.applicationId!,
        employment: "employed",
        idDocumentNumber: "SIMULATED-REVIEW",
        acceptedTerms: true,
      }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find((r) => r.status === "rejected")).toMatchObject({
      reason: { code: "ROOM_TAKEN" },
    });
    expect(
      await prisma.lease.count({
        where: { roomId: target.roomId, status: "signed" },
      }),
    ).toBe(1);
  });
  it("uses the linked signature event for imported future-dated switches without product cascades", async () => {
    const { checkTransferEligibility } = await import("./eligibility");
    const future = new Date("2027-01-10");
    await prisma.lease.create({
      data: {
        id: "les_demo_oldsw",
        memberId: "usr_00014",
        status: "finished",
        endType: "switchRoom",
        endDate: future,
      },
    });
    await prisma.lease.create({
      data: {
        id: "les_demo_newsw",
        memberId: "usr_00014",
        status: "signed",
        startDate: future,
        signatureDate: new Date(),
      },
    });
    expect((await checkTransferEligibility("usr_00014")).status).toBe(
      "blocked_cooldown",
    );
  });
});
