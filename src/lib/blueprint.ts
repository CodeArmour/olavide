import { randomUUID } from "node:crypto";

import { Prisma, PrismaClient } from "@prisma/client";

import { prisma } from "./prisma";
import { lockTargetRoom, notifyHouseDibs } from "./cascade";

export type BlueprintRoomStatus =
  | "occupied"
  | "available_now"
  | "available_soon"
  | "house_dibs"
  | "live_market"
  | "attributed"
  | "off_market";

export type BlueprintClaimStatus = "watching" | "notified" | "claimed" | "cancelled";

export type BlueprintRoom = {
  id: string;
  number: number | null;
  floor: number | null;
  category: string | null;
  surface: number | null;
  rent: number | null;
  bathroom: string | null;
  hasBalcony: boolean;
  status: BlueprintRoomStatus;
  currentOccupant: string | null;
  currentOccupantMemberId: string | null;
  leaseEnd: string | null;
  availabilityDate: string | null;
  activeCascade: {
    id: string;
    stage: string;
    hopCount: number;
    availableFrom: string | null;
    dibsExpiresAt: string | null;
  } | null;
  priorityClaimCount: number;
  viewerClaim: BlueprintClaimStatus | null;
  viewerClaimPosition: number | null;
};

export type HouseChemistry = {
  atmosphere: string;
  topInterests: string[];
  nationalityCount: number;
  ambassadorCount: number;
  clubs: Array<{ id: string; name: string; category: string | null; memberCount: number }>;
};

export type HouseBlueprint = {
  house: {
    id: string;
    name: string;
    district: string | null;
    cityId: string | null;
  };
  chemistry: HouseChemistry;
  floors: Array<{ floor: number; rooms: BlueprintRoom[] }>;
};

export type PriorityClaimAction = "joined" | "already_watching" | "cancelled";

export type PriorityClaimResult = {
  action: PriorityClaimAction;
  claimId: string;
  roomId: string;
  memberId: string;
  status: BlueprintClaimStatus;
  position: number | null;
};

export class BlueprintError extends Error {
  constructor(
    public readonly code:
      | "HOUSE_NOT_FOUND"
      | "ROOM_NOT_FOUND"
      | "SAME_HOUSE_REQUIRED"
      | "ROOM_NOT_OCCUPIED"
      | "CLAIM_NOT_FOUND",
    message: string,
  ) {
    super(message);
    this.name = "BlueprintError";
  }
}

type ReadClient = Pick<PrismaClient, "house" | "room" | "lease" | "member" | "roomCascade" | "roomPriorityClaim" | "club" | "clubMember">;
type MutationClient = PrismaClient;

const ACTIVE_CLAIM_STATUSES = ["watching", "notified"];

function dateValue(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : null;
}

function claimPosition(claims: Array<{ id: string; roomId: string; createdAt: Date }>, claimId: string) {
  const index = claims.findIndex((claim) => claim.id === claimId);
  return index < 0 ? null : index + 1;
}

function parseInterests(value: string | null) {
  return (value ?? "")
    .split(/[,;|]/)
    .map((interest) => interest.trim())
    .filter(Boolean);
}

function statusForRoom(
  room: { isOffMarket: boolean | null; availabilityDate: Date | null },
  lease: { id: string } | undefined,
  cascade: { stage: string } | undefined,
): BlueprintRoomStatus {
  if (cascade?.stage === "house_dibs") return "house_dibs";
  if (cascade?.stage === "live_market") return "live_market";
  if (cascade?.stage === "attributed") return "attributed";
  if (room.isOffMarket) return "off_market";
  if (lease) return "occupied";
  return room.availabilityDate ? "available_soon" : "available_now";
}

export async function queryHouseBlueprint(houseId: string, viewerMemberId?: string, client: ReadClient = prisma): Promise<HouseBlueprint> {
  const house = await client.house.findUnique({
    where: { id: houseId },
    select: { id: true, name: true, district: true, cityId: true, atmosphere: true },
  });

  if (!house) throw new BlueprintError("HOUSE_NOT_FOUND", "House blueprint was not found.");

  const [rooms, activeLeases, cascades, claims, clubs] = await Promise.all([
    client.room.findMany({
      where: { houseId },
      orderBy: [{ floor: "desc" }, { number: "asc" }],
      select: {
        id: true,
        number: true,
        floor: true,
        category: true,
        surface: true,
        rent: true,
        bathroom: true,
        hasBalcony: true,
        availabilityDate: true,
        isOffMarket: true,
      },
    }),
    client.lease.findMany({
      where: { houseId, status: "active" },
      select: { id: true, memberId: true, roomId: true, endDate: true },
    }),
    client.roomCascade.findMany({
      where: { houseId },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      select: { id: true, roomId: true, stage: true, hopCount: true, availableFrom: true, dibsExpiresAt: true },
    }),
    client.roomPriorityClaim.findMany({
      where: { houseId, status: { in: ACTIVE_CLAIM_STATUSES } },
      orderBy: { queueOrder: "asc" },
      select: { id: true, roomId: true, memberId: true, status: true, createdAt: true },
    }),
    client.club.findMany({
      where: { cityId: house.cityId ?? undefined },
      orderBy: { name: "asc" },
      take: 8,
      select: { id: true, name: true, cohabsCategory: true },
    }),
  ]);

  const memberIds = activeLeases.map((lease) => lease.memberId).filter((id): id is string => Boolean(id));
  const members = memberIds.length
    ? await client.member.findMany({
        where: { id: { in: memberIds } },
        select: { id: true, firstName: true, lastName: true, nationality: true, interests: true, isHouseAmbassador: true },
      })
    : [];
  const memberById = new Map(members.map((member) => [member.id, member]));
  const leaseByRoom = new Map(activeLeases.filter((lease) => lease.roomId).map((lease) => [lease.roomId as string, lease]));
  const latestCascadeByRoom = new Map<string, (typeof cascades)[number]>();
  for (const cascade of cascades) {
    if (!latestCascadeByRoom.has(cascade.roomId)) latestCascadeByRoom.set(cascade.roomId, cascade);
  }
  const claimsByRoom = new Map<string, typeof claims>();
  for (const claim of claims) {
    const roomClaims = claimsByRoom.get(claim.roomId) ?? [];
    roomClaims.push(claim);
    claimsByRoom.set(claim.roomId, roomClaims);
  }

  const interests = new Map<string, number>();
  const nationalities = new Set<string>();
  let ambassadorCount = 0;
  for (const member of members) {
    for (const interest of parseInterests(member.interests)) {
      const key = interest.toLocaleLowerCase();
      const existing = [...interests.keys()].find((value) => value.toLocaleLowerCase() === key) ?? interest;
      interests.set(existing, (interests.get(existing) ?? 0) + 1);
    }
    if (member.nationality) nationalities.add(member.nationality);
    if (member.isHouseAmbassador) ambassadorCount += 1;
  }

  const clubIds = clubs.map((club) => club.id);
  const clubMemberCounts = clubIds.length
    ? await client.clubMember.findMany({ where: { clubId: { in: clubIds } }, select: { clubId: true } })
    : [];
  const clubCountById = new Map<string, number>();
  for (const row of clubMemberCounts) clubCountById.set(row.clubId ?? "", (clubCountById.get(row.clubId ?? "") ?? 0) + 1);

  const blueprintRooms = rooms.map((room): BlueprintRoom => {
    const lease = leaseByRoom.get(room.id);
    const cascade = latestCascadeByRoom.get(room.id);
    const roomClaims = claimsByRoom.get(room.id) ?? [];
    const viewerClaim = viewerMemberId ? roomClaims.find((claim) => claim.memberId === viewerMemberId) : undefined;
    const member = lease?.memberId ? memberById.get(lease.memberId) : undefined;
    const currentOccupant = member ? [member.firstName, member.lastName].filter(Boolean).join(" ") || null : null;
    const noticeGiven = Boolean(cascade && ["house_dibs", "live_market", "attributed"].includes(cascade.stage));

    return {
      id: room.id,
      number: room.number,
      floor: room.floor,
      category: room.category,
      surface: room.surface,
      rent: room.rent === null ? null : Number(room.rent),
      bathroom: room.bathroom,
      hasBalcony: Boolean(room.hasBalcony),
      status: statusForRoom(room, lease, cascade),
      currentOccupant,
      currentOccupantMemberId: lease?.memberId ?? null,
      // Lease timing is private until a formal notice creates a cascade.
      leaseEnd: lease && noticeGiven ? dateValue(lease.endDate) : null,
      availabilityDate: dateValue(room.availabilityDate),
      activeCascade: cascade
        ? {
            id: cascade.id,
            stage: cascade.stage,
            hopCount: cascade.hopCount,
            availableFrom: dateValue(cascade.availableFrom),
            dibsExpiresAt: cascade.dibsExpiresAt?.toISOString() ?? null,
          }
        : null,
      priorityClaimCount: roomClaims.length,
      viewerClaim: (viewerClaim?.status as BlueprintClaimStatus | undefined) ?? null,
      viewerClaimPosition: viewerClaim ? claimPosition(roomClaims, viewerClaim.id) : null,
    };
  });

  const floors = [...new Set(blueprintRooms.map((room) => room.floor).filter((floor): floor is number => floor !== null))]
    .sort((a, b) => b - a)
    .map((floor) => ({ floor, rooms: blueprintRooms.filter((room) => room.floor === floor) }));

  return {
    house: { id: house.id, name: house.name ?? house.id, district: house.district, cityId: house.cityId },
    chemistry: {
      atmosphere: house.atmosphere ?? "Unclassified",
      topInterests: [...interests.entries()]
        .sort(([leftName, leftCount], [rightName, rightCount]) => rightCount - leftCount || leftName.localeCompare(rightName))
        .slice(0, 5)
        .map(([name]) => name),
      nationalityCount: nationalities.size,
      ambassadorCount,
      clubs: clubs.slice(0, 4).map((club) => ({
        id: club.id,
        name: club.name ?? club.id,
        category: club.cohabsCategory,
        memberCount: clubCountById.get(club.id) ?? 0,
      })),
    },
    floors,
  };
}

async function activeClaimsForRoom(tx: Prisma.TransactionClient, roomId: string) {
  return tx.roomPriorityClaim.findMany({
    where: { roomId, status: { in: ACTIVE_CLAIM_STATUSES } },
    orderBy: { queueOrder: "asc" },
    select: { id: true, roomId: true, memberId: true, status: true, createdAt: true },
  });
}

async function assertSameHouseResident(tx: Prisma.TransactionClient, memberId: string, roomId: string) {
  const [room, lease] = await Promise.all([
    tx.room.findUnique({ where: { id: roomId }, select: { id: true, houseId: true } }),
    tx.lease.findFirst({ where: { memberId, status: "active" }, select: { houseId: true } }),
  ]);

  if (!room) throw new BlueprintError("ROOM_NOT_FOUND", "That room is not in the house blueprint.");
  if (!lease?.houseId || lease.houseId !== room.houseId) {
    throw new BlueprintError("SAME_HOUSE_REQUIRED", "Priority claims are only available to current housemates.");
  }

  const occupant = await tx.lease.findFirst({ where: { roomId, status: "active" }, select: { id: true } });
  if (!occupant) throw new BlueprintError("ROOM_NOT_OCCUPIED", "Priority Watch is for occupied rooms that may open later.");
}

export async function joinPriorityClaim(memberId: string, roomId: string, client: MutationClient = prisma): Promise<PriorityClaimResult> {
  return client.$transaction(async (tx) => {
    // Share signing's lock order. Concurrent retries must observe the claim
    // committed by the previous room-lock holder before checking duplicates.
    await tx.$queryRaw`SELECT id FROM members WHERE id = ${memberId} FOR UPDATE`;
    await lockTargetRoom(tx, roomId);
    await assertSameHouseResident(tx, memberId, roomId);
    const claims = await activeClaimsForRoom(tx, roomId);
    const existing = claims.find((claim) => claim.memberId === memberId);
    if (existing) {
      return {
        action: "already_watching",
        claimId: existing.id,
        roomId,
        memberId,
        status: existing.status as BlueprintClaimStatus,
        position: claimPosition(claims, existing.id),
      };
    }

    const id = `claim_demo_${randomUUID().replaceAll("-", "").slice(0, 20)}`;
    const claim = await tx.roomPriorityClaim.create({
      data: { id, roomId, houseId: (await tx.room.findUniqueOrThrow({ where: { id: roomId }, select: { houseId: true } })).houseId as string, memberId, status: "watching" },
      select: { id: true, roomId: true, memberId: true, status: true, createdAt: true },
    });
    // The database sequence is increasing even when timestamps are identical.
    const nextClaims = [...claims, claim];
    return { action: "joined", claimId: claim.id, roomId, memberId, status: "watching", position: claimPosition(nextClaims, claim.id) };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function cancelPriorityClaim(memberId: string, roomId: string, client: MutationClient = prisma): Promise<PriorityClaimResult> {
  return client.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM members WHERE id = ${memberId} FOR UPDATE`;
    await lockTargetRoom(tx, roomId);
    const existing = await tx.roomPriorityClaim.findFirst({
      where: { memberId, roomId, status: { in: ACTIVE_CLAIM_STATUSES } },
      orderBy: { queueOrder: "asc" },
      select: { id: true },
    });
    if (!existing) throw new BlueprintError("CLAIM_NOT_FOUND", "No active priority claim exists for this room.");
    // Also clear duplicates left by older versions of the join endpoint.
    await tx.roomPriorityClaim.updateMany({
      where: { memberId, roomId, status: { in: ACTIVE_CLAIM_STATUSES } },
      data: { status: "cancelled" },
    });
    const cascade = await tx.roomCascade.findFirst({
      where: { roomId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    if (cascade?.stage === "house_dibs" && cascade.dibsExpiresAt && +cascade.dibsExpiresAt > Date.now()) {
      const source = cascade.sourceLeaseId
        ? await tx.lease.findUnique({ where: { id: cascade.sourceLeaseId } })
        : null;
      await notifyHouseDibs(tx, cascade, source?.memberId ?? null);
    }
    return { action: "cancelled", claimId: existing.id, roomId, memberId, status: "cancelled", position: null };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
