import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./prisma";
import { cityIdSchema } from "./validation";
import { scoreRoom } from "./matchmaker";
import { geocodeWorkplace } from "./geocode";
import { CITY_HUBS, HOUSE_COORDINATES } from "./house-coordinates";
import type { RetentionMatch } from "./notices";
import { promoteExpiredCascades } from "./cascade";
export const newcomerSchema = z
  .object({
    memberId: z.string().min(1).max(16).optional(),
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    email: z
      .email()
      .refine(
        (email) => email.toLowerCase().endsWith("@example.com"),
        "Use an example.com email for the synthetic demo.",
      ),
    cityId: cityIdSchema,
    budgetMin: z.number().min(0).max(10000),
    budgetMax: z.number().positive().max(10000),
    moveinDate: z.iso.date(),
    durationMonths: z.number().int().min(1).max(36),
    desiredAtmosphere: z.enum([
      "Lively",
      "Cosy",
      "Creative",
      "Professional",
      "Calm",
    ]),
    interests: z.array(z.string().trim().min(1).max(40)).max(15),
    workplaceAddress: z.string().trim().max(255).optional(),
    freeTextVibe: z.string().trim().max(2000).optional(),
    preferredRoomType: z.string().trim().max(64).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.budgetMin > v.budgetMax)
      ctx.addIssue({
        code: "custom",
        path: ["budgetMax"],
        message: "Maximum budget must be at least the minimum.",
      });
    if (v.moveinDate < new Date().toISOString().slice(0, 10))
      ctx.addIssue({
        code: "custom",
        path: ["moveinDate"],
        message: "Choose today or a future move-in date.",
      });
  });
export type NewcomerInput = z.infer<typeof newcomerSchema>;
export class NewcomerError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
const shortId = (prefix: string) =>
  `${prefix}_demo_${randomUUID().replaceAll("-", "").slice(0, 7)}`;

const EMMA_DEFAULT_MEMBER_ID = "usr_02196";
const EMMA_BASELINE_APPLICATION_ID = "app_02196";
const EMMA_DEFAULT_PREFERENCES = {
  cityId: "cty_mad" as const,
  budgetMin: 600,
  budgetMax: 1200,
  moveinDate: "2027-01-10",
  durationMonths: 6,
  desiredAtmosphere: "Lively",
  interests: ["Art", "Cooking"],
  workplaceAddress: "",
  freeTextVibe: "",
};

export async function getNewcomerPool(
  memberId: string,
  client: Prisma.TransactionClient = prisma,
) {
  // Promotion scores pools inside its own room-locked transaction. Only the
  // public read sweeps expiry, avoiding recursive transactions and self-locks.
  if (client === prisma) await promoteExpiredCascades();
  const member = await client.member.findUnique({ where: { id: memberId } });
  if (!member)
    throw new NewcomerError(
      "NOT_FOUND",
      "This demo applicant was not found. Start a new profile.",
    );
  const preference = await client.applicantPreference.findFirst({
    where: { memberId },
    orderBy: { updatedAt: "desc" },
  });
  if (!preference)
    return {
      memberId,
      matches: [] as RetentionMatch[],
      profile:
        memberId === EMMA_DEFAULT_MEMBER_ID
          ? {
              memberId,
              firstName: member.firstName ?? "Emma",
              lastName: member.lastName ?? "Dupont",
              email: member.email ?? "emma.dupont@example.com",
              ...EMMA_DEFAULT_PREFERENCES,
              preferredRoomType: "",
            }
          : null,
      geocode: null,
    };
  const application = await client.application.findUnique({
    where: { id: preference.applicationId },
  });
  if (!application)
    throw new NewcomerError(
      "NOT_FOUND",
      "Save your preferences to start a room pool.",
    );
  const cityId = preference.cityId;
  const signedLease = await client.lease.findFirst({
    where: { memberId, status: "signed" },
    orderBy: { signatureDate: "desc" },
    select: { roomId: true, startDate: true },
  });
  const city = await client.city.findUniqueOrThrow({ where: { id: cityId } });
  const houses = await client.house.findMany({ where: { cityId } }),
    houseIds = houses.map((h) => h.id);
  const [rooms, leases, cascades, clubs] = await Promise.all([
    client.room.findMany({
      where: {
        houseId: { in: houseIds },
        OR: [{ isOffMarket: false }, { isOffMarket: null }],
      },
    }),
    client.lease.findMany({
      where: {
        houseId: { in: houseIds },
        status: { in: ["active", "signed"] },
      },
    }),
    client.roomCascade.findMany({
      where: { houseId: { in: houseIds } },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    }),
    client.club.findMany({ where: { cityId } }),
  ]);
  const members = await client.member.findMany({
    where: {
      id: {
        in: leases
          .filter((l) => l.status === "active" && l.memberId)
          .map((l) => l.memberId!),
      },
    },
  });
  const isDefaultEmmaBaseline =
    memberId === EMMA_DEFAULT_MEMBER_ID &&
    application.id === EMMA_BASELINE_APPLICATION_ID;
  const interests = isDefaultEmmaBaseline
    ? [...EMMA_DEFAULT_PREFERENCES.interests]
    : Array.isArray(preference.interests)
      ? preference.interests.filter((i): i is string => typeof i === "string")
      : [];
  const moveinDate = isDefaultEmmaBaseline
    ? EMMA_DEFAULT_PREFERENCES.moveinDate
    : (application.moveinDate ?? new Date()).toISOString().slice(0, 10);
  const workplace =
    !isDefaultEmmaBaseline &&
    preference.workplaceLat !== null &&
    preference.workplaceLng !== null
      ? {
          lat: Number(preference.workplaceLat),
          lng: Number(preference.workplaceLng),
        }
      : undefined;
  const candidate = {
    budgetMin: isDefaultEmmaBaseline
      ? EMMA_DEFAULT_PREFERENCES.budgetMin
      : Number(application.budgetMin ?? 0),
    budgetMax: isDefaultEmmaBaseline
      ? EMMA_DEFAULT_PREFERENCES.budgetMax
      : Number(application.budgetMax ?? 1000),
    moveinDate,
    desiredAtmosphere: isDefaultEmmaBaseline
      ? EMMA_DEFAULT_PREFERENCES.desiredAtmosphere
      : (({ warm: "Cosy", social: "Lively" } as Record<string, string>)[
          preference.desiredAtmosphere?.toLowerCase() ?? ""
        ] ??
        ["Lively", "Cosy", "Creative", "Professional", "Calm"].find(
          (v) =>
            v.toLowerCase() === preference.desiredAtmosphere?.toLowerCase(),
        ) ??
        "Lively"),
    interests,
    workplace,
  };
  const horizon = Date.parse(moveinDate) + 90 * 86400000;
  const proposals = await client.roomProposal.findMany({
    where: {
      memberId,
      applicationId: application.id,
      status: { in: ["proposed", "viewed", "accepted"] },
    },
    orderBy: [{ isNewPush: "desc" }, { createdAt: "desc" }],
  });
  const matches: RetentionMatch[] = rooms
    .flatMap((room) => {
      const house = houses.find((h) => h.id === room.houseId)!;
      if (
        room.rent === null ||
        leases.some((l) => l.roomId === room.id && l.status === "signed")
      )
        return [];
      const cascade = cascades.find((c) => c.roomId === room.id);
      const proposal = proposals.find((p) => p.roomId === room.id);
      if (cascade && cascade.stage !== "live_market") return [];
      const available = cascade?.availableFrom ?? room.availabilityDate;
      const occupied = leases.some(
        (l) => l.roomId === room.id && l.status === "active",
      );
      if (
        (occupied && !available) ||
        (available && available.getTime() > horizon)
      )
        return [];
      const residentIds = leases
        .filter((l) => l.houseId === house.id && l.status === "active")
        .map((l) => l.memberId);
      const houseInterests = members
        .filter((m) => residentIds.includes(m.id))
        .flatMap((m) =>
          (m.interests ?? "").split(/[,;|]/).map((s) => s.trim()),
        );
      const availableFrom = (available ?? new Date())
          .toISOString()
          .slice(0, 10),
        rent = Number(room.rent);
      return [
        {
          roomId: room.id,
          houseId: house.id,
          houseName: house.name ?? house.id,
          cityId,
          number: room.number,
          rent,
          monthlyCharges: Number(house.monthlyCharges ?? 0),
          deposit: Number(room.deposit ?? 0),
          moveinDate: new Date(
            Math.max(
              Date.parse(availableFrom),
              Date.parse(moveinDate),
              new Date().setUTCHours(0, 0, 0, 0),
            ),
          )
            .toISOString()
            .slice(0, 10),
          currency: city.currency ?? "EUR",
          availableFrom,
          applicationId: application.id,
          proposalId: proposal?.id,
          proposalStatus: proposal?.status,
          isNewPush: proposal?.isNewPush ?? false,
          cascadeId: cascade?.id ?? null,
          ...scoreRoom(candidate, {
            rent,
            availableFrom,
            atmosphere: house.atmosphere ?? "Unknown",
            interests: houseInterests,
            clubs: clubs.map((c) => c.name ?? ""),
            coordinates: HOUSE_COORDINATES[house.id] ?? CITY_HUBS[cityId],
          }),
        },
      ];
    })
    .sort(
      (a, b) => b.totalScore - a.totalScore || a.roomId.localeCompare(b.roomId),
    );
  return {
    memberId,
    matches: signedLease ? [] : matches,
    signedLease,
    geocode: workplace ? { source: "saved_estimate" } : null,
    profile: {
      memberId,
      firstName: member.firstName ?? "",
      lastName: member.lastName ?? "",
      email: member.email ?? "",
      cityId,
      budgetMin: candidate.budgetMin,
      budgetMax: candidate.budgetMax,
      moveinDate,
      durationMonths: isDefaultEmmaBaseline
        ? EMMA_DEFAULT_PREFERENCES.durationMonths
        : (application.durationMonths ?? 6),
      desiredAtmosphere: candidate.desiredAtmosphere,
      interests,
      workplaceAddress: isDefaultEmmaBaseline
        ? EMMA_DEFAULT_PREFERENCES.workplaceAddress
        : (preference.workplaceAddress ?? ""),
      freeTextVibe: isDefaultEmmaBaseline
        ? EMMA_DEFAULT_PREFERENCES.freeTextVibe
        : (preference.freeTextVibe ?? ""),
      preferredRoomType: application.preferredRoomType ?? "",
    },
  };
}

export async function saveNewcomerProfile(raw: NewcomerInput) {
  const input = newcomerSchema.parse(raw);
  const workplace = input.workplaceAddress
    ? await geocodeWorkplace(input.workplaceAddress, input.cityId)
    : null;
  return prisma.$transaction(
    async (tx) => {
      let member = input.memberId
        ? await tx.member.findUnique({ where: { id: input.memberId } })
        : null;
      if (input.memberId && !member)
        throw new NewcomerError(
          "NOT_FOUND",
          "This applicant no longer exists. Start a new profile.",
        );
      if (member) {
        await tx.$queryRaw`SELECT id FROM members WHERE id = ${member.id} FOR UPDATE`;
        if (
          await tx.lease.findFirst({
            where: {
              memberId: member.id,
              status: { in: ["active", "signed"] },
            },
          })
        )
          throw new NewcomerError(
            "RESIDENT_PROFILE",
            "Current residents use the Member Hub.",
          );
      } else
        member = await tx.member.create({
          data: {
            id: shortId("usr"),
            firstName: input.firstName,
            lastName: input.lastName,
            email: input.email,
            interests: input.interests.join(", "),
            createdAt: new Date(),
          },
        });
      // Supplied identity/application rows stay untouched. Editable preferences use
      // a demo application, which Reset Demo can remove without losing baseline data.
      let application = await tx.application.findFirst({
        where: { memberId: member.id, id: { startsWith: "app_demo_" } },
        orderBy: { createdAt: "desc" },
      });
      const data = {
        memberId: member.id,
        cityId: input.cityId,
        budgetMin: input.budgetMin,
        budgetMax: input.budgetMax,
        moveinDate: new Date(input.moveinDate),
        durationMonths: input.durationMonths,
        preferredRoomType: input.preferredRoomType,
        status: "pending",
      };
      application = application
        ? await tx.application.update({ where: { id: application.id }, data })
        : await tx.application.create({
            data: { id: shortId("app"), ...data, createdAt: new Date() },
          });
      const existing = await tx.applicantPreference.findFirst({
        where: { memberId: member.id },
      });
      // Editing a supplied application creates a recoverable demo application.
      // Keep pending push identities attached to the applicant's current pool.
      if (existing && existing.applicationId !== application.id)
        await tx.roomProposal.updateMany({
          where: {
            memberId: member.id,
            applicationId: existing.applicationId,
            source: "dynamic_push",
            status: { in: ["proposed", "viewed"] },
          },
          data: { applicationId: application.id },
        });
      const prefs = {
        memberId: member.id,
        applicationId: application.id,
        cityId: input.cityId,
        desiredAtmosphere: input.desiredAtmosphere,
        interests: input.interests as Prisma.InputJsonValue,
        workplaceAddress: input.workplaceAddress || null,
        workplaceLat: workplace?.lat ?? null,
        workplaceLng: workplace?.lng ?? null,
        freeTextVibe: input.freeTextVibe || null,
      };
      if (existing)
        await tx.applicantPreference.update({
          where: { id: existing.id },
          data: prefs,
        });
      else
        await tx.applicantPreference.create({
          data: { id: shortId("pref"), ...prefs },
        });
      const memberId = member.id;
      const pool = await getNewcomerPool(memberId, tx);
      await tx.roomProposal.deleteMany({
        where: {
          memberId,
          source: "newcomer_form",
          status: { in: ["proposed", "viewed"] },
        },
      });
      const pref = await tx.applicantPreference.findFirstOrThrow({
        where: { memberId },
      });
      for (const match of pool.matches) {
        const pushed = await tx.roomProposal.findFirst({
          where: {
            memberId,
            applicationId: pref.applicationId,
            roomId: match.roomId,
            source: "dynamic_push",
            status: { in: ["proposed", "viewed"] },
          },
        });
        const scoring = {
          matchScore: match.totalScore,
          scoreBreakdown: { ...match.breakdown, snapshot: match },
          distanceKm: match.distanceKm,
          aiReason: match.aiReason,
        };
        if (pushed) {
          await tx.roomProposal.update({
            where: { id: pushed.id },
            data: scoring,
          });
          continue;
        }
        await tx.roomProposal.create({
          data: {
            id: shortId("offer"),
            memberId,
            roomId: match.roomId,
            applicationId: pref.applicationId,
            source: "newcomer_form",
            ...scoring,
            status: "proposed",
          },
        });
      }
      return { ...(await getNewcomerPool(memberId, tx)), geocode: workplace };
    },
    {
      timeout: 15000,
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    },
  );
}
