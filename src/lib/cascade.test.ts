import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { prisma } from "./prisma";
import { resetDemo } from "./demo-reset";
import { joinPriorityClaim } from "./blueprint";
import { submitNotice } from "./notices";
import { claimHouseDibs, getMemberDashboard } from "./transfers";

const notice = {
  memberId: "usr_01598",
  leaseId: "les_01598",
  moveoutDate: "2027-01-10",
  reason: "other" as const,
};
describe("House Dibs transaction", () => {
  it("does not give a departing watcher priority on a child room", async () => {
    await joinPriorityClaim("usr_01598", "rom_0473");
    await submitNotice(notice);
    const { child } = await claimHouseDibs("usr_01553", "rom_0490");
    expect(
      await prisma.notification.count({
        where: { memberId: "usr_01598", cascadeId: child.id },
      }),
    ).toBe(0);
    expect(
      await prisma.notification.count({
        where: { cascadeId: child.id, type: "house_dibs_open" },
      }),
    ).toBeGreaterThan(0);
  });
  it("does not reopen an attributed outgoing room when its departing resident tries to swap", async () => {
    await submitNotice(notice);
    await claimHouseDibs("usr_01553", "rom_0490");
    await expect(claimHouseDibs("usr_01598", "rom_0473")).rejects.toMatchObject(
      { code: "DEPARTURE_PENDING" },
    );
    expect(
      await prisma.roomCascade.count({ where: { roomId: "rom_0490" } }),
    ).toBe(1);
  });
  it("serializes a simultaneous notice and swap on the outgoing lease", async () => {
    await submitNotice(notice);
    const results = await Promise.allSettled([
      claimHouseDibs("usr_01553", "rom_0490"),
      submitNotice({ ...notice, memberId: "usr_01553", leaseId: "les_01553" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(
      await prisma.roomCascade.count({ where: { roomId: "rom_0473" } }),
    ).toBe(1);
  });
  beforeEach(() => resetDemo());
  afterEach(() => resetDemo());
  it("notifies FIFO watcher and swaps once with a child cascade, restoring the baseline", async () => {
    await joinPriorityClaim("usr_01553", "rom_0490");
    const source = await submitNotice(notice);
    const dashboard = await getMemberDashboard("usr_01553");
    expect(
      dashboard.notifications.some((n) => n.type === "house_dibs_priority"),
    ).toBe(true);
    expect(
      dashboard.opportunities.find((o) => o.id === source.cascade.id)?.canClaim,
    ).toBe(true);
    const original = await prisma.lease.findUniqueOrThrow({
      where: { id: "les_01553" },
    });
    const result = await claimHouseDibs("usr_01553", "rom_0490");
    expect(result.lease).toMatchObject({
      memberId: "usr_01553",
      roomId: "rom_0490",
      status: "signed",
    });
    expect(result.child).toMatchObject({
      roomId: "rom_0473",
      stage: "house_dibs",
      hopCount: 1,
      parentCascadeId: source.cascade.id,
    });
    expect(
      await prisma.lease.findUnique({ where: { id: "les_01553" } }),
    ).toMatchObject({ endType: "switchRoom", status: "finished" });
    await expect(claimHouseDibs("usr_01553", "rom_0490")).rejects.toMatchObject(
      { code: "ROOM_TAKEN" },
    );
    await resetDemo();
    expect(
      await prisma.lease.findUnique({ where: { id: "les_01553" } }),
    ).toMatchObject({
      endDate: original.endDate,
      endType: original.endType,
      status: original.status,
    });
  });
  it("blocks later watchers, departing members and outsiders", async () => {
    await joinPriorityClaim("usr_01553", "rom_0490");
    await submitNotice(notice);
    await expect(claimHouseDibs("usr_00003", "rom_0490")).rejects.toMatchObject(
      { code: "SAME_HOUSE_REQUIRED" },
    );
    await expect(claimHouseDibs("usr_01598", "rom_0490")).rejects.toMatchObject(
      { code: "SAME_HOUSE_REQUIRED" },
    );
    const other = await prisma.lease.findFirstOrThrow({
      where: {
        houseId: "hse_022",
        status: "active",
        memberId: { notIn: ["usr_01553", "usr_01598"] },
      },
    });
    await expect(
      claimHouseDibs(other.memberId!, "rom_0490"),
    ).rejects.toMatchObject({ code: "PRIORITY_REQUIRED" });
  });
  it("rejects expired windows and routes the second hop directly to live market", async () => {
    const source = await submitNotice(notice);
    await prisma.roomCascade.update({
      where: { id: source.cascade.id },
      data: { dibsExpiresAt: new Date("2020-01-01") },
    });
    await expect(claimHouseDibs("usr_01553", "rom_0490")).rejects.toMatchObject(
      { code: "WINDOW_EXPIRED" },
    );
    await prisma.roomCascade.update({
      where: { id: source.cascade.id },
      data: { hopCount: 1, dibsExpiresAt: new Date(Date.now() + 3600000) },
    });
    expect((await claimHouseDibs("usr_01553", "rom_0490")).child).toMatchObject(
      { stage: "live_market", hopCount: 2 },
    );
  });
});
