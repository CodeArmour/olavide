import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "./prisma";
import {
  cancelPriorityClaim,
  joinPriorityClaim,
  queryHouseBlueprint,
} from "./blueprint";

const HOUSE_ID = "hse_022";
const CHIARA_ID = "usr_01553";
const ROOM_35_ID = "rom_0490";

async function clearChiaraClaim() {
  await prisma.roomPriorityClaim.deleteMany({
    where: { memberId: CHIARA_ID, roomId: ROOM_35_ID },
  });
}

describe("house blueprint", () => {
  afterEach(async () => {
    await clearChiaraClaim();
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
