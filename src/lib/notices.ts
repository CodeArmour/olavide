import { randomUUID } from "node:crypto";
import { notifyHouseDibs } from "./cascade";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { captureBaselinePatch } from "./demo-reset";
import { geocodeWorkplace, type GeocodeResult } from "./geocode";
import { CITY_HUBS, HOUSE_COORDINATES } from "./house-coordinates";
import { eligibleForNotice, scoreRoom } from "./matchmaker";
import { noticeSchema, type NoticeInput } from "./validation";

const id = (prefix: string) =>
  `${prefix}_demo_${randomUUID().replaceAll("-", "").slice(0, 18)}`;
export class NoticeError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export type RetentionMatch = ReturnType<typeof scoreRoom> & {
  roomId: string;
  houseId: string;
  houseName: string;
  cityId: string;
  number: number | null;
  rent: number;
  monthlyCharges?: number;
  deposit?: number;
  moveinDate?: string;
  currency: string;
  availableFrom: string;
  proposalId?: string;
  applicationId?: string;
  proposalStatus?: string;
  cascadeId?: string | null;
  isNewPush?: boolean;
};
type Tx = Prisma.TransactionClient;

async function findMatches(
  tx: Tx,
  input: NoticeInput,
  current: { cityId: string; houseId: string; rent: number },
  workplace: GeocodeResult | null,
): Promise<RetentionMatch[]> {
  if (input.reason === "other") return [];
  const cityId =
    input.reason === "moving_city" ? input.targetCityId! : current.cityId;
  const houses = await tx.house.findMany({ where: { cityId } });
  const houseIds = houses.map((h) => h.id);
  const [rooms, leases, cascades, preference, member, clubs, city] =
    await Promise.all([
      tx.room.findMany({
        where: {
          houseId: { in: houseIds },
          OR: [{ isOffMarket: false }, { isOffMarket: null }],
        },
      }),
      tx.lease.findMany({
        where: {
          houseId: { in: houseIds },
          status: { in: ["active", "signed"] },
        },
      }),
      tx.roomCascade.findMany({
        where: { houseId: { in: houseIds } },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      }),
      tx.applicantPreference.findFirst({ where: { memberId: input.memberId } }),
      tx.member.findUnique({ where: { id: input.memberId } }),
      tx.club.findMany({ where: { cityId } }),
      tx.city.findUnique({ where: { id: cityId } }),
    ]);
  const residents = await tx.member.findMany({
    where: {
      id: {
        in: leases
          .filter((l) => l.status === "active" && l.memberId)
          .map((l) => l.memberId!),
      },
    },
  });
  const interests = Array.isArray(preference?.interests)
    ? preference.interests.filter((i): i is string => typeof i === "string")
    : (member?.interests ?? "")
        .split(/[,;|]/)
        .map((s) => s.trim())
        .filter(Boolean);
  const application = await tx.application.findFirst({
    where: { memberId: input.memberId },
    orderBy: { createdAt: "desc" },
  });
  const candidate = {
    budgetMin: Number(application?.budgetMin ?? 0),
    budgetMax:
      input.reason === "too_expensive"
        ? current.rent
        : Number(application?.budgetMax ?? current.rent),
    moveinDate: input.moveoutDate,
    desiredAtmosphere: preference?.desiredAtmosphere ?? "",
    interests,
    workplace: workplace ?? undefined,
  };
  // Express transfers must preserve the published departure date. Filter
  // before ranking so the three offers can actually be signed.
  const latestMovein = Date.parse(input.moveoutDate);
  return rooms
    .flatMap((room) => {
      const house = houses.find((h) => h.id === room.houseId)!;
      const rent = Number(room.rent);
      if (
        !room.rent ||
        !eligibleForNotice(
          input.reason,
          current,
          { cityId, houseId: house.id, rent },
          input.targetCityId,
        )
      )
        return [];
      if (leases.some((l) => l.roomId === room.id && l.status === "signed"))
        return [];
      const cascade = cascades.find((c) => c.roomId === room.id);
      if (cascade && cascade.stage !== "live_market") return [];
      const occupied = leases.some(
        (l) => l.roomId === room.id && l.status === "active",
      );
      const available = cascade?.availableFrom ?? room.availabilityDate;
      if (occupied && !available) return [];
      if (available && available.getTime() > latestMovein) return [];
      const availableFrom = (available ?? new Date())
        .toISOString()
        .slice(0, 10);
      const residentIds = leases
        .filter((l) => l.houseId === house.id && l.status === "active")
        .map((l) => l.memberId);
      const houseInterests = residents
        .filter((m) => residentIds.includes(m.id))
        .flatMap((m) =>
          (m.interests ?? "").split(/[,;|]/).map((s) => s.trim()),
        );
      return [
        {
          roomId: room.id,
          houseId: house.id,
          houseName: house.name ?? house.id,
          cityId,
          number: room.number,
          rent,
          currency: city?.currency ?? "EUR",
          availableFrom,
          ...scoreRoom(candidate, {
            rent,
            availableFrom,
            atmosphere: house.atmosphere ?? "Unknown",
            interests: houseInterests,
            clubs: clubs.map((c) => c.name ?? "").filter(Boolean),
            coordinates: HOUSE_COORDINATES[house.id] ?? CITY_HUBS[cityId],
          }),
        },
      ];
    })
    .sort(
      (a, b) => b.totalScore - a.totalScore || a.roomId.localeCompare(b.roomId),
    )
    .slice(0, 3);
}

export async function getNoticeContext(memberId: string) {
  const lease = await prisma.lease.findFirst({
    where: { memberId, status: "active" },
    orderBy: { startDate: "desc" },
  });
  const cities = await prisma.city.findMany({ orderBy: { name: "asc" } });
  const house = lease?.houseId
    ? await prisma.house.findUnique({ where: { id: lease.houseId } })
    : null;
  const existing = lease
    ? await prisma.exitNotice.findFirst({
        where: { leaseId: lease.id },
        orderBy: { createdAt: "desc" },
      })
    : null;
  const cascade = existing
    ? await prisma.roomCascade.findFirst({
        where: { sourceLeaseId: existing.leaseId },
        orderBy: { createdAt: "desc" },
      })
    : null;
  const proposals = existing
    ? await prisma.roomProposal.findMany({
        where: {
          memberId,
          source: "exit_retention",
          createdAt: { gte: existing.createdAt },
        },
        orderBy: [{ matchScore: "desc" }, { roomId: "asc" }],
      })
    : [];
  // Keep the original ranking/explanation stable across refreshes instead of
  // recomputing a different offer after room data or preferences change.
  const snapshots = proposals.flatMap((p) => {
    const data = p.scoreBreakdown as {
      snapshot?: RetentionMatch;
      geocode?: GeocodeResult | null;
    } | null;
    return data?.snapshot ? [data] : [];
  });
  const result = cascade
    ? {
        cascade,
        matches: snapshots.map((s) => s.snapshot!),
        geocode: snapshots[0]?.geocode ?? null,
      }
    : null;
  return {
    lease: lease
      ? {
          id: lease.id,
          roomId: lease.roomId,
          rent: Number(lease.rentAmount),
          endDate: lease.endDate?.toISOString().slice(0, 10),
          houseName: house?.name,
          cityId: house?.cityId,
        }
      : null,
    cities,
    existingNotice: existing,
    result,
  };
}

export async function submitNotice(raw: NoticeInput, client = prisma) {
  const input = noticeSchema.parse(raw);
  const initial = await client.lease.findUnique({
    where: { id: input.leaseId },
  });
  if (
    !initial ||
    initial.memberId !== input.memberId ||
    initial.status !== "active" ||
    !initial.houseId ||
    !initial.roomId
  )
    throw new NoticeError("INVALID_LEASE", "Choose your current active lease.");
  const house = await client.house.findUniqueOrThrow({
    where: { id: initial.houseId },
  });
  if (input.reason === "moving_city" && input.targetCityId === house.cityId)
    throw new NoticeError(
      "INVALID_DESTINATION",
      "Choose a different destination city.",
    );
  const workplace = input.workplaceAddress
    ? await geocodeWorkplace(
        input.workplaceAddress,
        input.reason === "moving_city" ? input.targetCityId! : house.cityId!,
      )
    : null;
  return client.$transaction(
    async (tx) => {
      // Lock the source lease before duplicate checks; concurrent retries must not
      // create multiple notices or House Dibs windows for the same departure.
      await tx.$queryRaw`SELECT id FROM leases WHERE id = ${input.leaseId} FOR UPDATE`;
      const lease = await tx.lease.findUniqueOrThrow({
        where: { id: input.leaseId },
      });
      if (lease.memberId !== input.memberId || lease.status !== "active")
        throw new NoticeError(
          "INVALID_LEASE",
          "This lease is no longer active.",
        );
      if (await tx.exitNotice.findFirst({ where: { leaseId: lease.id } }))
        throw new NoticeError(
          "NOTICE_EXISTS",
          "Notice has already been submitted for this lease.",
        );
      if (
        await tx.roomCascade.findFirst({
          where: {
            roomId: lease.roomId!,
            stage: { in: ["house_dibs", "live_market"] },
          },
        })
      )
        throw new NoticeError(
          "NOTICE_EXISTS",
          "This room already has an active departure window.",
        );
      const room = await tx.room.findUniqueOrThrow({
        where: { id: lease.roomId! },
      });
      for (const patch of [
        {
          tableName: "rooms",
          recordId: room.id,
          field: "availabilityDate",
          originalValue: room.availabilityDate?.toISOString() ?? null,
        },
        {
          tableName: "leases",
          recordId: lease.id,
          field: "moveoutDate",
          originalValue: lease.moveoutDate?.toISOString() ?? null,
        },
      ])
        await captureBaselinePatch(tx, { id: id("patch"), ...patch });
      const date = new Date(input.moveoutDate);
      await tx.room.update({
        where: { id: room.id },
        data: { availabilityDate: date },
      });
      await tx.lease.update({
        where: { id: lease.id },
        data: { moveoutDate: date },
      });
      const notice = await tx.exitNotice.create({
        data: {
          id: id("notice"),
          leaseId: lease.id,
          memberId: input.memberId,
          roomId: room.id,
          houseId: house.id,
          reason: input.reason,
          targetCityId:
            input.reason === "moving_city" ? input.targetCityId : null,
          workplaceAddress: input.workplaceAddress,
          workplaceLat: workplace?.lat,
          workplaceLng: workplace?.lng,
          notes: input.notes,
          moveoutDate: date,
          status: "submitted",
        },
      });
      const now = new Date(Math.floor(Date.now() / 1000) * 1000);
      const cascade = await tx.roomCascade.create({
        data: {
          id: id("cascade"),
          roomId: room.id,
          houseId: house.id,
          sourceLeaseId: lease.id,
          stage: "house_dibs",
          hopCount: 0,
          availableFrom: date,
          dibsExpiresAt: new Date(now.getTime() + 48 * 3600000),
          createdAt: now,
        },
      });
      await notifyHouseDibs(tx, cascade, input.memberId);
      const matches = await findMatches(
        tx,
        input,
        {
          cityId: house.cityId!,
          houseId: house.id,
          rent: Number(lease.rentAmount),
        },
        workplace,
      );
      for (const match of matches)
        await tx.roomProposal.create({
          data: {
            id: id("proposal"),
            roomId: match.roomId,
            memberId: input.memberId,
            source: "exit_retention",
            matchScore: match.totalScore,
            scoreBreakdown: {
              ...match.breakdown,
              snapshot: match,
              geocode: workplace,
            },
            distanceKm: match.distanceKm,
            aiReason: match.aiReason,
            status: "proposed",
          },
        });
      return { notice, cascade, matches, geocode: workplace };
    },
    {
      // Hosted MySQL latency must not roll back a valid notice halfway through
      // the atomic notice, House Dibs notifications and retention proposals.
      maxWait: 10000,
      timeout: 30000,
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    },
  );
}
