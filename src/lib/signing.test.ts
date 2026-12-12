import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { prisma } from "./prisma";
import { resetDemo } from "./demo-reset";
import { saveNewcomerProfile } from "./newcomers";
import { signAsNewcomer, newcomerSignSchema } from "./transfers";

const profile = {
  firstName: "Synthetic",
  lastName: "Applicant",
  email: "signer@example.com",
  cityId: "cty_mad" as const,
  budgetMin: 600,
  budgetMax: 1400,
  moveinDate: "2027-01-10",
  durationMonths: 6,
  desiredAtmosphere: "Lively" as const,
  interests: ["Art"],
};
const details = {
  employment: "employed" as const,
  idDocumentNumber: "SIMULATED-1234",
  acceptedTerms: true as const,
};

describe("newcomer first-to-sign", () => {
  beforeEach(() => resetDemo());
  afterEach(() => resetDemo());
  async function applicant() {
    const pool = await saveNewcomerProfile(profile);
    const match = pool.matches[0];
    return {
      memberId: pool.memberId,
      roomId: match.roomId,
      applicationId: match.applicationId!,
      proposalId: match.proposalId!,
      ...details,
    };
  }
  it("creates exactly one lease under concurrent signers and expires/notifies the loser", async () => {
    const first = await applicant();
    const other = await saveNewcomerProfile({
      ...profile,
      email: "other@example.com",
    });
    const match = other.matches.find((m) => m.roomId === first.roomId)!;
    const second = {
      ...first,
      memberId: other.memberId,
      applicationId: match.applicationId!,
      proposalId: match.proposalId!,
    };
    const results = await Promise.allSettled([
      signAsNewcomer(first),
      signAsNewcomer(second),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find((r) => r.status === "rejected")).toMatchObject({
      reason: { code: "ROOM_TAKEN" },
    });
    const lease = await prisma.lease.findFirstOrThrow({
      where: { roomId: first.roomId, status: "signed" },
    });
    expect(
      await prisma.lease.count({
        where: { roomId: first.roomId, status: "signed" },
      }),
    ).toBe(1);
    const winner = lease.memberId === first.memberId ? first : second;
    const loser = winner === first ? second : first;
    expect(
      await prisma.application.findUnique({
        where: { id: winner.applicationId },
      }),
    ).toMatchObject({ status: "won" });
    expect(
      await prisma.roomProposal.findUnique({
        where: { id: winner.proposalId },
      }),
    ).toMatchObject({ status: "signed" });
    expect(
      await prisma.roomProposal.findUnique({ where: { id: loser.proposalId } }),
    ).toMatchObject({ status: "expired_taken" });
    expect(
      await prisma.notification.findFirst({
        where: {
          memberId: loser.memberId,
          roomId: first.roomId,
          type: "room_taken",
        },
      }),
    ).not.toBeNull();
    expect(
      await prisma.roomCascade.findFirst({ where: { roomId: first.roomId } }),
    ).toMatchObject({ stage: "attributed", newLeaseId: lease.id });
  });
  it("validates synthetic identity simulation, employment, terms and IDs", () => {
    const valid = {
      memberId: "usr_02196",
      roomId: "rom_0473",
      applicationId: "app_02196",
      ...details,
    };
    expect(newcomerSignSchema.safeParse(valid).success).toBe(true);
    for (const change of [
      { acceptedTerms: false },
      { employment: "" },
      { idDocumentNumber: "REAL1234" },
      { memberId: "" },
      { applicationId: "x".repeat(17) },
    ])
      expect(
        newcomerSignSchema.safeParse({ ...valid, ...change }).success,
      ).toBe(false);
  });
  it("rejects another applicant's application and current residents", async () => {
    const input = await applicant();
    await expect(
      signAsNewcomer({ ...input, applicationId: "app_02196" }),
    ).rejects.toMatchObject({ code: "INVALID_APPLICATION" });
    await expect(
      signAsNewcomer({ ...input, memberId: "usr_01553" }),
    ).rejects.toMatchObject({ code: "RESIDENT_PROFILE" });
  });
  it("rechecks off-market and House Dibs availability rather than trusting proposals", async () => {
    const input = await applicant();
    const room = await prisma.room.findUniqueOrThrow({
      where: { id: input.roomId },
    });
    try {
      await prisma.room.update({
        where: { id: room.id },
        data: { isOffMarket: true },
      });
      await expect(signAsNewcomer(input)).rejects.toMatchObject({
        code: "ROOM_UNAVAILABLE",
      });
    } finally {
      await prisma.room.update({
        where: { id: room.id },
        data: { isOffMarket: room.isOffMarket },
      });
    }
    await prisma.roomCascade.create({
      data: {
        id: "cascade_demo_signing",
        roomId: room.id,
        houseId: room.houseId!,
        stage: "house_dibs",
        hopCount: 0,
        availableFrom: new Date("2027-01-10"),
      },
    });
    await expect(signAsNewcomer(input)).rejects.toMatchObject({
      code: "ROOM_UNAVAILABLE",
    });
  });
  it("restores supplied application status and employment after signing", async () => {
    const application = await prisma.application.findUniqueOrThrow({
      where: { id: "app_02196" },
    });
    const member = await prisma.member.findUniqueOrThrow({
      where: { id: "usr_02196" },
    });
    const { getNewcomerPool } = await import("./newcomers");
    const pool = await getNewcomerPool(member.id);
    const match = pool.matches[0];
    await signAsNewcomer({
      memberId: member.id,
      roomId: match.roomId,
      applicationId: application.id,
      ...details,
    });
    await resetDemo();
    expect(
      await prisma.application.findUnique({ where: { id: application.id } }),
    ).toMatchObject({ status: application.status });
    expect(
      await prisma.member.findUnique({ where: { id: member.id } }),
    ).toMatchObject({ employment: member.employment });
  });
  it("rejects closed and wrong-city applications without creating a lease", async () => {
    const input = await applicant();
    await prisma.application.update({
      where: { id: input.applicationId },
      data: { status: "won" },
    });
    await expect(signAsNewcomer(input)).rejects.toMatchObject({
      code: "INVALID_APPLICATION",
    });
    await prisma.application.update({
      where: { id: input.applicationId },
      data: { status: "pending", cityId: "cty_par" },
    });
    await expect(signAsNewcomer(input)).rejects.toMatchObject({
      code: "ROOM_UNAVAILABLE",
    });
    expect(
      await prisma.lease.count({ where: { memberId: input.memberId } }),
    ).toBe(0);
  });
  it("rejects a stale proposal identity and a signed replacement", async () => {
    const input = await applicant();
    await expect(
      signAsNewcomer({ ...input, proposalId: "offer_demo_missing" }),
    ).rejects.toMatchObject({ code: "INVALID_PROPOSAL" });
    await prisma.lease.create({
      data: {
        id: "les_demo_taken",
        roomId: input.roomId,
        memberId: "usr_02196",
        status: "signed",
      },
    });
    await expect(signAsNewcomer(input)).rejects.toMatchObject({
      code: "ROOM_TAKEN",
    });
  });
  it("serializes the same applicant trying two rooms", async () => {
    const input = await applicant();
    const { getNewcomerPool } = await import("./newcomers");
    const other = (await getNewcomerPool(input.memberId)).matches.find(
      (m) => m.roomId !== input.roomId,
    )!;
    const results = await Promise.allSettled([
      signAsNewcomer(input),
      signAsNewcomer({
        ...input,
        roomId: other.roomId,
        proposalId: other.proposalId,
      }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(
      await prisma.lease.count({
        where: { memberId: input.memberId, status: "signed" },
      }),
    ).toBe(1);
  });
  it("signs a pushed Live Market room and attributes its existing cascade", async () => {
    const { submitNotice } = await import("./notices");
    const { claimHouseDibs } = await import("./transfers");
    const { promoteToLiveMarket } = await import("./cascade");
    const { getNewcomerPool } = await import("./newcomers");
    await submitNotice({
      memberId: "usr_01598",
      leaseId: "les_01598",
      moveoutDate: "2027-01-10",
      reason: "other",
    });
    const { child } = await claimHouseDibs("usr_01553", "rom_0490");
    await promoteToLiveMarket(child.id, { force: true });
    const pool = await getNewcomerPool("usr_02196");
    const match = pool.matches.find((m) => m.roomId === child.roomId)!;
    expect(match.isNewPush).toBe(true);
    const signed = await signAsNewcomer({
      memberId: pool.memberId,
      roomId: match.roomId,
      applicationId: match.applicationId!,
      proposalId: match.proposalId!,
      ...details,
    });
    expect(signed.cascadeId).toBe(child.id);
    expect(signed.lease.startDate?.toISOString().slice(0, 10)).toBe(
      match.moveinDate,
    );
    expect(
      await prisma.roomCascade.findUnique({ where: { id: child.id } }),
    ).toMatchObject({
      stage: "attributed",
      attributedToMemberId: pool.memberId,
      newLeaseId: signed.lease.id,
    });
  });
});
