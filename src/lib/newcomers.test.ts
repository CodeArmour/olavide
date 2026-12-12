import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { resetDemo } from "./demo-reset";
import { prisma } from "./prisma";
import { submitNotice } from "./notices";
import { claimHouseDibs } from "./transfers";
import { promoteToLiveMarket } from "./cascade";
import {
  newcomerSchema,
  saveNewcomerProfile,
  getNewcomerPool,
} from "./newcomers";
const profile = {
  memberId: "usr_02196",
  firstName: "Emma",
  lastName: "Dupont",
  email: "emma@example.com",
  cityId: "cty_mad" as const,
  budgetMin: 600,
  budgetMax: 1200,
  moveinDate: "2027-01-10",
  durationMonths: 6,
  desiredAtmosphere: "Lively" as const,
  interests: ["Art", "Cooking"],
  workplaceAddress: "Gran Vía, Madrid",
};
describe("newcomer matched pool", () => {
  beforeEach(() => resetDemo());
  afterEach(() => resetDemo());
  async function promoteRoom18() {
    await submitNotice({
      memberId: "usr_01598",
      leaseId: "les_01598",
      moveoutDate: "2027-01-10",
      reason: "other",
    });
    const { child } = await claimHouseDibs("usr_01553", "rom_0490");
    await promoteToLiveMarket(child.id, { force: true });
    return prisma.roomProposal.findFirstOrThrow({
      where: {
        memberId: "usr_02196",
        roomId: "rom_0473",
        source: "dynamic_push",
      },
    });
  }

  it("keeps the original push identity when a supplied application becomes editable", async () => {
    const pushed = await promoteRoom18();
    expect(pushed.applicationId).toBe("app_02196");
    const result = await saveNewcomerProfile(profile);
    const match = result.matches.find((m) => m.roomId === "rom_0473")!;
    expect(match).toMatchObject({ proposalId: pushed.id, isNewPush: true });
    expect(match.applicationId).toMatch(/^app_demo_/);
    const persisted = await prisma.roomProposal.findUniqueOrThrow({
      where: { id: pushed.id },
    });
    expect(persisted.applicationId).toBe(match.applicationId);
    expect(Number(persisted.matchScore)).toBe(match.totalScore);
    expect(persisted.scoreBreakdown).toMatchObject({
      ...match.breakdown,
      snapshot: { totalScore: match.totalScore },
    });
    expect(
      persisted.distanceKm === null ? null : Number(persisted.distanceKm),
    ).toBe(match.distanceKm);
    expect(persisted.aiReason).toBe(match.aiReason);
    expect(
      await prisma.roomProposal.count({
        where: {
          memberId: "usr_02196",
          roomId: "rom_0473",
          status: { in: ["proposed", "viewed"] },
        },
      }),
    ).toBe(1);
    expect(
      await prisma.notification.count({
        where: {
          memberId: "usr_02196",
          type: "dynamic_room_push",
          roomId: "rom_0473",
        },
      }),
    ).toBe(1);
  });

  it("refreshes a pending push score and explanation when preferences change", async () => {
    await saveNewcomerProfile(profile);
    const pushed = await promoteRoom18();
    const result = await saveNewcomerProfile({
      ...profile,
      budgetMax: 650,
      desiredAtmosphere: "Calm",
      workplaceAddress: "",
    });
    const match = result.matches.find((m) => m.roomId === "rom_0473")!;
    expect(match).toMatchObject({ proposalId: pushed.id, isNewPush: true });
    expect(match.totalScore).not.toBe(Number(pushed.matchScore));
    const persisted = await prisma.roomProposal.findUniqueOrThrow({
      where: { id: pushed.id },
    });
    expect(Number(persisted.matchScore)).toBe(match.totalScore);
    expect(persisted.scoreBreakdown).toMatchObject({
      ...match.breakdown,
      snapshot: { totalScore: match.totalScore },
    });
    expect(persisted.distanceKm).toBeNull();
    expect(persisted.aiReason).toBe(match.aiReason);
    expect(
      await prisma.roomProposal.count({
        where: {
          memberId: "usr_02196",
          roomId: "rom_0473",
          status: { in: ["proposed", "viewed"] },
        },
      }),
    ).toBe(1);
  });
  it("rejects inverted budgets and invalid dates", () => {
    expect(
      newcomerSchema.safeParse({ ...profile, budgetMin: 1500 }).success,
    ).toBe(false);
    expect(
      newcomerSchema.safeParse({ ...profile, moveinDate: "2027-02-30" })
        .success,
    ).toBe(false);
  });
  it("persists preferences, ranks city-only rooms and excludes reserved rooms", async () => {
    const result = await saveNewcomerProfile(profile);
    expect(result.memberId).toBe("usr_02196");
    expect(result.matches.length).toBeGreaterThan(0);
    expect(
      result.matches.every((match) =>
        Boolean(match.proposalId && match.applicationId),
      ),
    ).toBe(true);
    expect(result.matches.every((m) => m.cityId === "cty_mad")).toBe(true);
    expect(
      result.matches.every(
        (m, i, a) => i === 0 || a[i - 1].totalScore >= m.totalScore,
      ),
    ).toBe(true);
    const target = result.matches[0];
    await prisma.roomCascade.create({
      data: {
        id: "cascade_demo_pool",
        roomId: target.roomId,
        houseId: target.houseId,
        stage: "house_dibs",
        hopCount: 0,
        availableFrom: new Date("2027-01-10"),
      },
    });
    expect(
      (await getNewcomerPool(result.memberId)).matches.some(
        (m) => m.roomId === target.roomId,
      ),
    ).toBe(false);
    const changed = await saveNewcomerProfile({
      ...profile,
      budgetMax: 650,
      desiredAtmosphere: "Calm",
    });
    expect(changed.matches.map((m) => m.totalScore)).not.toEqual(
      result.matches.map((m) => m.totalScore),
    );
    expect(
      await prisma.applicantPreference.findFirst({
        where: { memberId: result.memberId },
      }),
    ).toMatchObject({ desiredAtmosphere: "Calm" });
    expect(
      await prisma.application.count({
        where: { memberId: result.memberId, id: { startsWith: "app_demo_" } },
      }),
    ).toBe(1);
  });
  it("creates a recoverable demo applicant without changing supplied members", async () => {
    const before = await prisma.member.count();
    const { memberId, ...fresh } = profile;
    void memberId;
    const result = await saveNewcomerProfile({
      ...fresh,
      email: "newcomer@example.com",
    });
    expect(result.memberId).toMatch(/^usr_demo_/);
    expect(await prisma.member.count()).toBe(before + 1);
    await resetDemo();
    expect(await prisma.member.count()).toBe(before);
  });
});
