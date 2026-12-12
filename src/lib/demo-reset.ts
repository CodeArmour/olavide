import { Prisma } from "@prisma/client";

import { prisma } from "./prisma";

const DEMO_PREFERENCES = [
  {
    id: "pref_demo_ines",
    memberId: "usr_01598",
    applicationId: "app_01598",
    cityId: "cty_mad",
    desiredAtmosphere: "creative",
    interests: ["Art", "Design", "Architecture"] as Prisma.InputJsonValue,
    workplaceAddress: "Station F, Paris",
    freeTextVibe:
      "I want a calm, creative home base while I relocate for work.",
    preferredBathroom: "private",
    wantsBalcony: true,
  },
  {
    id: "pref_demo_chiara",
    memberId: "usr_01553",
    applicationId: "app_01553",
    cityId: "cty_mad",
    desiredAtmosphere: "social",
    interests: ["Cinema", "Yoga", "Community"] as Prisma.InputJsonValue,
    workplaceAddress: "Gran Vía, Madrid",
    freeTextVibe: "I like an active house with thoughtful shared spaces.",
    preferredBathroom: "private",
    wantsBalcony: false,
  },
  {
    id: "pref_demo_emma",
    memberId: "usr_02196",
    applicationId: "app_02196",
    cityId: "cty_mad",
    desiredAtmosphere: "warm",
    interests: ["Climbing", "Art", "Cooking"] as Prisma.InputJsonValue,
    workplaceAddress: "Paseo de la Castellana, Madrid",
    freeTextVibe:
      "Looking for a warm, creative Madrid house with people who cook together.",
    preferredBathroom: "private",
    wantsBalcony: true,
  },
] as const;

const DEMO_WRITEUPS = [
  {
    id: "writeup_demo_cleanliness",
    memberId: "usr_00003",
    houseId: "hse_001",
    category: "cleanliness",
    severity: "warning",
    summary:
      "Repeated reports that shared kitchen surfaces were left unclean after late-night cooking.",
    reportedAt: new Date("2026-12-01T10:00:00.000Z"),
    resolved: false,
  },
  {
    id: "writeup_demo_missing_items",
    memberId: "usr_00006",
    houseId: "hse_001",
    category: "house_rules",
    severity: "serious",
    summary:
      "Housemates reported missing shared kitchen items after a move between common areas.",
    reportedAt: new Date("2026-12-02T10:00:00.000Z"),
    resolved: false,
  },
] as const;

type DemoTransaction = Prisma.TransactionClient;

export type BaselinePatchInput = {
  id: string;
  tableName: string;
  recordId: string;
  field: string;
  originalValue: string | null;
};

export async function captureBaselinePatch(
  client: Pick<Prisma.TransactionClient, "demoBaselinePatch">,
  patch: BaselinePatchInput,
) {
  const existing = await client.demoBaselinePatch.findFirst({
    where: {
      tableName: patch.tableName,
      recordId: patch.recordId,
      field: patch.field,
    },
  });

  return existing ?? client.demoBaselinePatch.create({ data: patch });
}

async function restoreBaselinePatches(tx: DemoTransaction) {
  const patches = await tx.demoBaselinePatch.findMany({
    orderBy: { createdAt: "desc" },
  });

  for (const patch of patches) {
    const value = patch.originalValue;

    if (patch.tableName === "applications" && patch.field === "status") {
      await tx.application.update({
        where: { id: patch.recordId },
        data: { status: value },
      });
      continue;
    }
    if (patch.tableName === "members" && patch.field === "employment") {
      await tx.member.update({
        where: { id: patch.recordId },
        data: { employment: value },
      });
      continue;
    }

    if (patch.tableName === "rooms" && patch.field === "availabilityDate") {
      await tx.room.update({
        where: { id: patch.recordId },
        data: { availabilityDate: value ? new Date(value) : null },
      });
      continue;
    }

    if (
      patch.tableName === "leases" &&
      (patch.field === "status" || patch.field === "endType")
    ) {
      await tx.lease.update({
        where: { id: patch.recordId },
        data: { [patch.field]: value },
      });
      continue;
    }

    if (
      patch.tableName === "leases" &&
      (patch.field === "moveoutDate" || patch.field === "endDate")
    ) {
      await tx.lease.update({
        where: { id: patch.recordId },
        data: { [patch.field]: value ? new Date(value) : null },
      });
      continue;
    }

    throw new Error(
      `Unsupported demo baseline patch: ${patch.tableName}.${patch.field}`,
    );
  }

  return patches.length;
}

async function seedPreferences(tx: DemoTransaction) {
  for (const preference of DEMO_PREFERENCES) {
    await tx.applicantPreference.upsert({
      where: { id: preference.id },
      create: preference,
      update: {
        memberId: preference.memberId,
        applicationId: preference.applicationId,
        cityId: preference.cityId,
        desiredAtmosphere: preference.desiredAtmosphere,
        interests: preference.interests,
        workplaceAddress: preference.workplaceAddress,
        freeTextVibe: preference.freeTextVibe,
        preferredBathroom: preference.preferredBathroom,
        wantsBalcony: preference.wantsBalcony,
      },
    });
  }
}

async function seedWriteups(tx: DemoTransaction) {
  for (const writeup of DEMO_WRITEUPS) {
    await tx.memberWriteup.upsert({
      where: { id: writeup.id },
      create: writeup,
      update: {
        memberId: writeup.memberId,
        houseId: writeup.houseId,
        category: writeup.category,
        severity: writeup.severity,
        summary: writeup.summary,
        reportedAt: writeup.reportedAt,
        resolved: writeup.resolved,
      },
    });
  }
}

export async function resetDemo(client = prisma) {
  // Hosted MySQL round trips can exceed Prisma's five-second default. Keep
  // restoration, cleanup and reseeding atomic, with a bounded reset-only budget.
  return client.$transaction(async (tx) => {
    const restoredPatches = await restoreBaselinePatches(tx);

    const deletedAdditiveRows = (
      await Promise.all([
        tx.roomPriorityClaim.deleteMany(),
        tx.roomCascade.deleteMany(),
        tx.exitNotice.deleteMany(),
        tx.applicantPreference.deleteMany(),
        tx.roomProposal.deleteMany(),
        tx.memberWriteup.deleteMany(),
        tx.transferRequest.deleteMany(),
        tx.notification.deleteMany(),
      ])
    ).reduce((total, result) => total + result.count, 0);

    await tx.demoBaselinePatch.deleteMany();

    const [deletedLeases, deletedApplications, deletedMembers] =
      await Promise.all([
        tx.lease.deleteMany({ where: { id: { startsWith: "les_demo_" } } }),
        tx.application.deleteMany({
          where: { id: { startsWith: "app_demo_" } },
        }),
        tx.member.deleteMany({ where: { id: { startsWith: "usr_demo_" } } }),
      ]);

    await seedPreferences(tx);
    await seedWriteups(tx);
    // Synthetic completed switch makes the call-booking guardrail demo reachable
    // without modifying the supplied resident's real lease history.
    await tx.lease.create({
      data: {
        id: "les_demo_cool",
        memberId: "usr_00010",
        status: "finished",
        endType: "switchRoom",
        endDate: new Date(Date.now() - 30 * 86400000),
      },
    });

    return {
      restoredPatches,
      deletedAdditiveRows,
      deletedDemoLeases: deletedLeases.count,
      deletedDemoApplications: deletedApplications.count,
      deletedDemoMembers: deletedMembers.count,
      preferencesSeeded: DEMO_PREFERENCES.length,
      writeupsSeeded: DEMO_WRITEUPS.length,
    };
  }, { maxWait: 10000, timeout: 30000 });
}

export const demoSeed = {
  preferences: DEMO_PREFERENCES,
  writeups: DEMO_WRITEUPS,
};
