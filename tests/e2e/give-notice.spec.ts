import { describe, expect, it } from "vitest";
import { prisma } from "../../src/lib/prisma";
import { resetDemo } from "../../src/lib/demo-reset";
import { getNoticeContext, submitNotice } from "../../src/lib/notices";
import { noticeSchema } from "../../src/lib/validation";

describe("notice to relocation contract", () => {
  it("requires a valid destination and calendar date", () => {
    const base = {
      memberId: "usr_01598",
      leaseId: "les_01598",
      moveoutDate: "2027-01-10",
      reason: "moving_city",
    };
    expect(noticeSchema.safeParse(base).success).toBe(false);
    expect(
      noticeSchema.safeParse({
        ...base,
        targetCityId: "cty_par",
        moveoutDate: "2027-02-30",
      }).success,
    ).toBe(false);
  });
  it("creates one cascade and three persisted Paris matches offline, then resets baseline", async () => {
    await resetDemo();
    const before = await prisma.room.findUniqueOrThrow({
      where: { id: "rom_0490" },
    });
    try {
      const input = {
        memberId: "usr_01598",
        leaseId: "les_01598",
        moveoutDate: "2027-01-10",
        reason: "moving_city" as const,
        targetCityId: "cty_par" as const,
        workplaceAddress: "Station F, Paris",
      };
      const result = await submitNotice(input);
      expect(result.cascade).toMatchObject({
        roomId: "rom_0490",
        stage: "house_dibs",
        hopCount: 0,
      });
      expect(
        new Date(result.cascade.dibsExpiresAt!).getTime() -
          new Date(result.cascade.createdAt).getTime(),
      ).toBe(48 * 3600000);
      expect(result.matches).toHaveLength(3);
      expect(
        result.matches.every(
          (m) => m.cityId === "cty_par" && m.distanceKm !== null,
        ),
      ).toBe(true);
      expect(
        await prisma.roomProposal.count({
          where: { memberId: input.memberId, source: "exit_retention" },
        }),
      ).toBe(3);
      const restored = await getNoticeContext(input.memberId);
      expect(restored.result?.matches).toEqual(result.matches);
      expect(restored.result?.cascade.id).toBe(result.cascade.id);
      await expect(submitNotice(input)).rejects.toMatchObject({
        code: "NOTICE_EXISTS",
      });
      expect(
        await prisma.roomCascade.count({ where: { roomId: "rom_0490" } }),
      ).toBe(1);
      await expect(
        submitNotice({ ...input, leaseId: "les_01553" }),
      ).rejects.toMatchObject({ code: "INVALID_LEASE" });
    } finally {
      await resetDemo();
    }
    expect(
      (await prisma.room.findUniqueOrThrow({ where: { id: "rom_0490" } }))
        .availabilityDate,
    ).toEqual(before.availabilityDate);
  });
});
