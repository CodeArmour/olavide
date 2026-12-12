import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "./prisma";
import { resetDemo } from "./demo-reset";
import { submitNotice } from "./notices";
import { claimHouseDibs } from "./transfers";
import * as cascade from "./cascade";
import { getNewcomerPool } from "./newcomers";

async function childCascade() {
  await submitNotice({
    memberId: "usr_01598",
    leaseId: "les_01598",
    moveoutDate: "2027-01-10",
    reason: "other",
  });
  return (await claimHouseDibs("usr_01553", "rom_0490")).child;
}

describe("Live Market promotion", () => {
  beforeEach(() => resetDemo());
  afterEach(() => resetDemo());

  it("includes the 65 boundary and excludes lower or invalid scores", () => {
    expect(cascade.qualifiesForDynamicPush?.(64.99)).toBe(false);
    expect(cascade.qualifiesForDynamicPush?.(65)).toBe(true);
    expect(cascade.qualifiesForDynamicPush?.(100)).toBe(true);
    expect(cascade.qualifiesForDynamicPush?.(Number.NaN)).toBe(false);
  });

  it("keeps priority until expiry, then promotes at the exact boundary", async () => {
    const child = await childCascade();
    await expect(
      cascade.promoteToLiveMarket?.(child.id, {
        now: new Date(child.dibsExpiresAt!.getTime() - 1),
      }),
    ).rejects.toMatchObject({ code: "WINDOW_OPEN" });
    const result = await cascade.promoteToLiveMarket?.(child.id, {
      now: child.dibsExpiresAt!,
    });
    expect(result?.cascade.stage).toBe("live_market");
  });

  it("fast-forwards Room 18, pushes once under concurrent retries and exposes new-push metadata", async () => {
    const child = await childCascade();
    expect(
      (await getNewcomerPool("usr_02196")).matches.some(
        (m) => m.roomId === "rom_0473",
      ),
    ).toBe(false);
    expect(cascade.promoteToLiveMarket).toBeTypeOf("function");
    await Promise.all([
      cascade.promoteToLiveMarket(child.id, { force: true }),
      cascade.promoteToLiveMarket(child.id, { force: true }),
    ]);
    const proposals = await prisma.roomProposal.findMany({
      where: {
        cascadeId: child.id,
        memberId: "usr_02196",
        source: "dynamic_push",
      },
    });
    expect(proposals).toHaveLength(1);
    expect(proposals[0]).toMatchObject({ isNewPush: true, status: "proposed" });
    expect(Number(proposals[0].matchScore)).toBeGreaterThanOrEqual(65);
    expect(
      await prisma.notification.count({
        where: {
          cascadeId: child.id,
          memberId: "usr_02196",
          type: "dynamic_room_push",
        },
      }),
    ).toBe(1);
    expect(
      (await getNewcomerPool("usr_02196")).matches.find(
        (m) => m.roomId === "rom_0473",
      ),
    ).toMatchObject({
      isNewPush: true,
      applicationId: "app_02196",
      proposalId: proposals[0].id,
    });
  });

  it("promotes expired windows through the expiry sweep without opening future windows", async () => {
    const child = await childCascade();
    expect(cascade.promoteExpiredCascades).toBeTypeOf("function");
    await cascade.promoteExpiredCascades(
      new Date(child.dibsExpiresAt!.getTime() - 1),
    );
    expect(
      (await prisma.roomCascade.findUniqueOrThrow({ where: { id: child.id } }))
        .stage,
    ).toBe("house_dibs");
    await cascade.promoteExpiredCascades(child.dibsExpiresAt!);
    expect(
      (await prisma.roomCascade.findUniqueOrThrow({ where: { id: child.id } }))
        .stage,
    ).toBe("live_market");
  });

  it("publishes a promoted room to all market browsers and hides a signed replacement", async () => {
    const market = await import("./market");
    const child = await childCascade();
    expect(
      (await market.getMarketRooms("cty_mad")).rooms.some(
        (r) => r.roomId === "rom_0473",
      ),
    ).toBe(false);
    await cascade.promoteToLiveMarket(child.id, { force: true });
    expect(
      (await market.getMarketRooms("cty_mad")).rooms.find(
        (r) => r.roomId === "rom_0473",
      ),
    ).toMatchObject({ cascadeId: child.id, number: 18, stage: "live_market" });
    await prisma.lease.create({
      data: {
        id: "les_demo_taken",
        roomId: "rom_0473",
        memberId: "usr_02196",
        status: "signed",
      },
    });
    expect(
      (await market.getMarketRooms("cty_mad")).rooms.some(
        (r) => r.roomId === "rom_0473",
      ),
    ).toBe(false);
  });
});
