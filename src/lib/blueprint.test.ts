import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { prisma } from "./prisma";
import {
  cancelPriorityClaim,
  joinPriorityClaim,
  queryHouseBlueprint,
} from "./blueprint";
import { resetDemo } from "./demo-reset";
import { priorityMembers } from "./cascade";
import { submitNotice } from "./notices";
import { getMemberDashboard } from "./transfers";

const HOUSE_ID = "hse_022";
const CHIARA_ID = "usr_01553";
const ROOM_35_ID = "rom_0490";

describe("house blueprint", () => {
  beforeEach(() => resetDemo());
  afterEach(() => resetDemo());

  async function anotherHousemate() {
    const lease = await prisma.lease.findFirstOrThrow({
      where: { houseId: HOUSE_ID, status: "active", memberId: { notIn: [CHIARA_ID, "usr_01598"] } },
    });
    return lease.memberId!;
  }

  it("creates one active claim under concurrent retries", async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => joinPriorityClaim(CHIARA_ID, ROOM_35_ID)));
    expect(results.filter(result => result.action === "joined")).toHaveLength(1);
    expect(new Set(results.map(result => result.claimId)).size).toBe(1);
    expect(await prisma.roomPriorityClaim.count({ where: { memberId: CHIARA_ID, roomId: ROOM_35_ID, status: "watching" } })).toBe(1);
  });

  it("uses insertion order for same-second claims with reverse-sorted IDs in every queue reader", async () => {
    const secondMemberId = await anotherHousemate();
    const createdAt = new Date("2026-12-12T12:00:00Z");
    for (const [id, memberId] of [["claim_demo_zfirst", CHIARA_ID], ["claim_demo_asecond", secondMemberId]]) {
      await prisma.roomPriorityClaim.create({ data: { id, memberId, roomId: ROOM_35_ID, houseId: HOUSE_ID, status: "watching", createdAt } });
    }
    const blueprint = await queryHouseBlueprint(HOUSE_ID, secondMemberId);
    expect(blueprint.floors.flatMap(f => f.rooms).find(r => r.id === ROOM_35_ID)?.viewerClaimPosition).toBe(2);
    expect((await priorityMembers(prisma, ROOM_35_ID, HOUSE_ID, "usr_01598")).claims.map(c => c.memberId)).toEqual([CHIARA_ID, secondMemberId]);
    expect((await joinPriorityClaim(secondMemberId, ROOM_35_ID)).position).toBe(2);
  });

  it("cancels legacy duplicate claims and notifies the next watcher during House Dibs", async () => {
    const nextMemberId = await anotherHousemate();
    await joinPriorityClaim(CHIARA_ID, ROOM_35_ID);
    await prisma.roomPriorityClaim.create({ data: { id: "claim_demo_duplicate", memberId: CHIARA_ID, roomId: ROOM_35_ID, houseId: HOUSE_ID, status: "watching" } });
    await joinPriorityClaim(nextMemberId, ROOM_35_ID);
    const { cascade } = await submitNotice({ memberId: "usr_01598", leaseId: "les_01598", moveoutDate: "2027-01-10", reason: "other" });
    expect(await prisma.notification.count({ where: { cascadeId: cascade.id, memberId: nextMemberId } })).toBe(0);
    await cancelPriorityClaim(CHIARA_ID, ROOM_35_ID);
    expect(await prisma.roomPriorityClaim.count({ where: { memberId: CHIARA_ID, roomId: ROOM_35_ID, status: { in: ["watching", "notified"] } } })).toBe(0);
    expect(await prisma.notification.count({ where: { cascadeId: cascade.id, memberId: nextMemberId, type: "house_dibs_priority" } })).toBe(1);
    expect((await getMemberDashboard(nextMemberId)).opportunities.find(o => o.id === cascade.id)?.canClaim).toBe(true);
  });

  it("orders every Olavide 12 floor and keeps private lease timing hidden", async () => {
    const blueprint = await queryHouseBlueprint(HOUSE_ID, CHIARA_ID);
    const room35 = blueprint.floors.flatMap((floor) => floor.rooms).find((room) => room.number === 35);

    expect(blueprint.floors.map((floor) => floor.floor)).toEqual([5, 4, 3, 2, 1, 0]);
    expect(room35).toMatchObject({
      id: ROOM_35_ID,
      status: "occupied",
      currentOccupantMemberId: "usr_01598",
      leaseEnd: null,
      priorityClaimCount: 0,
    });
  });

  it("returns house chemistry from active residents and city clubs", async () => {
    const blueprint = await queryHouseBlueprint(HOUSE_ID, CHIARA_ID);

    expect(blueprint.chemistry.atmosphere).toBe("Lively");
    expect(blueprint.chemistry.ambassadorCount).toBeGreaterThan(0);
    expect(blueprint.chemistry.nationalityCount).toBeGreaterThan(0);
    expect(blueprint.chemistry.topInterests).toContain("Cinema");
    expect(blueprint.chemistry.clubs.length).toBeGreaterThan(0);
  });

  it("joins once, reports FIFO position, and prevents duplicate active claims", async () => {
    const first = await joinPriorityClaim(CHIARA_ID, ROOM_35_ID);
    const duplicate = await joinPriorityClaim(CHIARA_ID, ROOM_35_ID);
    const count = await prisma.roomPriorityClaim.count({
      where: { memberId: CHIARA_ID, roomId: ROOM_35_ID, status: "watching" },
    });

    expect(first).toMatchObject({ action: "joined", status: "watching", position: 1 });
    expect(duplicate).toMatchObject({ action: "already_watching", status: "watching", position: 1 });
    expect(count).toBe(1);
  });

  it("cancels the member claim and rejects rooms outside the member's house", async () => {
    await expect(joinPriorityClaim(CHIARA_ID, "rom_0001")).rejects.toMatchObject({
      code: "SAME_HOUSE_REQUIRED",
    });

    await joinPriorityClaim(CHIARA_ID, ROOM_35_ID);
    const cancelled = await cancelPriorityClaim(CHIARA_ID, ROOM_35_ID);

    expect(cancelled).toMatchObject({ action: "cancelled", status: "cancelled" });
    await expect(joinPriorityClaim(CHIARA_ID, ROOM_35_ID)).resolves.toMatchObject({ action: "joined" });
  });
});
