import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "./prisma";
import { HERO_PERSONAS } from "../../tests/fixtures/hero-personas";
import { captureBaselinePatch, resetDemo } from "./demo-reset";

describe("resetDemo", () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("can run twice and produce the same seeded demo state", async () => {
    const first = await resetDemo();
    const firstPreferences = await prisma.applicantPreference.findMany({
      orderBy: { id: "asc" },
      select: { id: true, memberId: true, applicationId: true, cityId: true, desiredAtmosphere: true, interests: true },
    });
    const firstWriteups = await prisma.memberWriteup.findMany({
      orderBy: { id: "asc" },
      select: { id: true, memberId: true, houseId: true, category: true, severity: true, summary: true, resolved: true },
    });

    const second = await resetDemo();
    const secondPreferences = await prisma.applicantPreference.findMany({
      orderBy: { id: "asc" },
      select: { id: true, memberId: true, applicationId: true, cityId: true, desiredAtmosphere: true, interests: true },
    });
    const secondWriteups = await prisma.memberWriteup.findMany({
      orderBy: { id: "asc" },
      select: { id: true, memberId: true, houseId: true, category: true, severity: true, summary: true, resolved: true },
    });

    expect(first).toMatchObject({ preferencesSeeded: 3, writeupsSeeded: 2 });
    expect(second).toMatchObject({ preferencesSeeded: 3, writeupsSeeded: 2 });
    expect(secondPreferences).toEqual(firstPreferences);
    expect(secondWriteups).toEqual(firstWriteups);
    expect(firstPreferences.map(({ memberId }) => memberId)).toEqual(
      expect.arrayContaining(["usr_01598", "usr_01553", "usr_02196"]),
    );
  });

  it("defines the four fixed hero personas", () => {
    expect(HERO_PERSONAS.map(({ label }) => label)).toEqual([
      "Cohabs Ops",
      "Ines García",
      "Chiara Dubois",
      "Emma Dupont",
    ]);
  });

  it("commits the reset when hosted database latency exceeds five seconds", async () => {
    // Keep Prisma's real transaction and queries; delay the first query to
    // reproduce the hosted P2028 failure without touching the hosted database.
    const delayedClient = prisma.$extends({
      query: {
        demoBaselinePatch: {
          async findMany({ args, query }) {
            await new Promise((resolve) => setTimeout(resolve, 5200));
            return query(args);
          },
        },
      },
    });

    // The extension preserves the API resetDemo uses; Prisma's extended-client
    // type omits unrelated lifecycle methods from the base client type.
    const result = await resetDemo(delayedClient as unknown as typeof prisma);

    expect(result).toMatchObject({ preferencesSeeded: 3, writeupsSeeded: 2 });
    expect(await prisma.applicantPreference.count()).toBe(3);
    expect(await prisma.memberWriteup.count()).toBe(2);
    expect(await prisma.demoBaselinePatch.count()).toBe(0);
    expect(
      await prisma.lease.count({ where: { id: "les_demo_cool" } }),
    ).toBe(1);
  }, 20000);

  it("restores a recorded supplied-room baseline during reset", async () => {
    const roomId = "rom_0490";
    const patchId = "patch_demo_task2_room";
    const originalRoom = await prisma.room.findUniqueOrThrow({
      where: { id: roomId },
      select: { availabilityDate: true },
    });

    await prisma.demoBaselinePatch.deleteMany({ where: { id: patchId } });
    await prisma.room.update({
      where: { id: roomId },
      data: { availabilityDate: new Date("2099-01-01T00:00:00.000Z") },
    });
    await captureBaselinePatch(prisma, {
      id: patchId,
      tableName: "rooms",
      recordId: roomId,
      field: "availabilityDate",
      originalValue: originalRoom.availabilityDate?.toISOString() ?? null,
    });

    await resetDemo();

    const restoredRoom = await prisma.room.findUniqueOrThrow({
      where: { id: roomId },
      select: { availabilityDate: true },
    });
    expect(restoredRoom.availabilityDate?.toISOString()).toBe(
      originalRoom.availabilityDate?.toISOString(),
    );
  });
});
