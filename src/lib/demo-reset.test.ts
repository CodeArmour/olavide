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
