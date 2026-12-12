import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { getNewcomerPool } from "./newcomers";
import type { RoomCascade } from "@prisma/client";

export class CascadeError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function lockTargetRoom(
  tx: Prisma.TransactionClient,
  roomId: string,
) {
  // Signing and promotion share this lock so a newly attributed room cannot
  // be reopened while proposals are being created.
  await tx.$queryRaw`SELECT id FROM rooms WHERE id = ${roomId} FOR UPDATE`;
}

export const qualifiesForDynamicPush = (score: number) =>
  Number.isFinite(score) && score >= 65;

export async function pushLiveMarketRoom(
  tx: Prisma.TransactionClient,
  cascade: RoomCascade,
) {
  if (cascade.stage !== "live_market") return 0;
  const house = await tx.house.findUniqueOrThrow({
    where: { id: cascade.houseId },
  });
  const preferences = await tx.applicantPreference.findMany({
    where: { cityId: house.cityId ?? "" },
  });
  let pushed = 0;
  for (const memberId of new Set(preferences.map((p) => p.memberId))) {
    if (
      await tx.lease.findFirst({
        where: { memberId, status: { in: ["active", "signed"] } },
      })
    )
      continue;
    const preference = await tx.applicantPreference.findFirst({
      where: { memberId },
      orderBy: { updatedAt: "desc" },
    });
    if (!preference || preference.cityId !== house.cityId) continue;
    const application = await tx.application.findUnique({
      where: { id: preference.applicationId },
    });
    if (
      !application ||
      !["pending", "open", "nurture"].includes(
        application.status?.toLowerCase() ?? "",
      )
    )
      continue;
    const match = (await getNewcomerPool(memberId, tx)).matches.find(
      (m) => m.roomId === cascade.roomId,
    );
    if (!match || !qualifiesForDynamicPush(match.totalScore)) continue;
    if (
      await tx.roomProposal.findFirst({
        where: { memberId, cascadeId: cascade.id, source: "dynamic_push" },
      })
    )
      continue;
    // Reuse a still-pending form proposal instead of presenting the same room
    // twice. The room lock makes both retries and concurrent pushes idempotent.
    const existing = await tx.roomProposal.findFirst({
      where: {
        memberId,
        roomId: cascade.roomId,
        applicationId: application.id,
        status: { in: ["proposed", "viewed"] },
      },
    });
    const data = {
      memberId,
      roomId: cascade.roomId,
      applicationId: application.id,
      cascadeId: cascade.id,
      source: "dynamic_push",
      isNewPush: true,
      matchScore: match.totalScore,
      scoreBreakdown: { ...match.breakdown, snapshot: match },
      distanceKm: match.distanceKm,
      aiReason: match.aiReason,
      status: "proposed",
    };
    if (existing)
      await tx.roomProposal.update({ where: { id: existing.id }, data });
    else
      await tx.roomProposal.create({
        data: { id: workflowId("offer"), ...data },
      });
    await tx.notification.create({
      data: {
        id: workflowId("notif"),
        memberId,
        type: "dynamic_room_push",
        title: `Room #${match.number} is newly freed`,
        body: `${match.houseName} fits your preferences (${match.totalScore}/100). View your room pool to compare budget, timing and community.`,
        roomId: cascade.roomId,
        cascadeId: cascade.id,
      },
    });
    pushed++;
  }
  return pushed;
}

export async function promoteToLiveMarket(
  cascadeId: string,
  options: { force?: boolean; now?: Date } = {},
) {
  return prisma.$transaction(
    async (tx) => {
      const initial = await tx.roomCascade.findUnique({
        where: { id: cascadeId },
      });
      if (!initial)
        throw new CascadeError(
          "NOT_FOUND",
          "This cascade no longer exists. Refresh the vacancy list.",
        );
      await lockTargetRoom(tx, initial.roomId);
      const current = await tx.roomCascade.findUniqueOrThrow({
        where: { id: cascadeId },
      });
      const latest = await tx.roomCascade.findFirst({
        where: { roomId: current.roomId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
      if (
        latest?.id !== current.id ||
        current.stage === "attributed" ||
        (await tx.lease.findFirst({
          where: { roomId: current.roomId, status: "signed" },
        }))
      )
        throw new CascadeError(
          "ROOM_TAKEN",
          "This room is already attributed. Refresh the vacancy list.",
        );
      if (current.stage === "live_market")
        return { cascade: current, pushed: 0 };
      if (current.stage !== "house_dibs")
        throw new CascadeError(
          "INVALID_STAGE",
          "Only a House Dibs room can enter the Live Market.",
        );
      if (
        !options.force &&
        (!current.dibsExpiresAt ||
          current.dibsExpiresAt > (options.now ?? new Date()))
      )
        throw new CascadeError(
          "WINDOW_OPEN",
          "Housemates still have priority. Use Fast-forward to end the demo window.",
        );
      const promoted = await tx.roomCascade.update({
        where: { id: cascadeId },
        data: { stage: "live_market", dibsExpiresAt: null },
      });
      await tx.roomPriorityClaim.updateMany({
        where: {
          roomId: current.roomId,
          status: { in: ["watching", "notified"] },
        },
        data: { status: "expired" },
      });
      return {
        cascade: promoted,
        pushed: await pushLiveMarketRoom(tx, promoted),
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      timeout: 30000,
    },
  );
}

export async function promoteExpiredCascades(now = new Date()) {
  const expired = await prisma.roomCascade.findMany({
    where: { stage: "house_dibs", dibsExpiresAt: { lte: now } },
  });
  for (const cascade of expired) {
    try {
      await promoteToLiveMarket(cascade.id, { now });
    } catch (error) {
      if (!(
        error instanceof CascadeError &&
        ["ROOM_TAKEN", "NOT_FOUND"].includes(error.code)
      ))
        throw error;
    }
  }
}
export const workflowId = (prefix: string) =>
  `${prefix}_demo_${randomUUID().replaceAll("-", "").slice(0, 16)}`;

export async function priorityMembers(
  tx: Prisma.TransactionClient,
  roomId: string,
  houseId: string,
  departingMemberId: string | null,
) {
  const leases = await tx.lease.findMany({
    where: {
      houseId,
      status: "active",
      memberId: { not: departingMemberId ?? "" },
    },
  });
  const departures = await tx.exitNotice.findMany({
    where: { leaseId: { in: leases.map((l) => l.id) } },
  });
  const signed = await tx.lease.findMany({
    where: {
      memberId: {
        in: leases
          .map((l) => l.memberId)
          .filter((id): id is string => Boolean(id)),
      },
      status: "signed",
    },
  });
  // A resident who already departed or reserved a new home cannot hold up the
  // child's FIFO queue while their move requires coordination.
  const ids = leases
    .filter(
      (l) =>
        !departures.some((n) => n.leaseId === l.id) &&
        !signed.some((s) => s.memberId === l.memberId),
    )
    .map((l) => l.memberId)
    .filter((id): id is string => Boolean(id));
  const claims = await tx.roomPriorityClaim.findMany({
    where: {
      roomId,
      status: { in: ["watching", "notified"] },
      memberId: { in: ids },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return { ids, claims };
}
export async function notifyHouseDibs(
  tx: Prisma.TransactionClient,
  cascade: {
    id: string;
    roomId: string;
    houseId: string;
    stage: string;
    dibsExpiresAt: Date | null;
  },
  departingMemberId: string | null,
) {
  if (cascade.stage !== "house_dibs") return;
  const { ids, claims } = await priorityMembers(
    tx,
    cascade.roomId,
    cascade.houseId,
    departingMemberId,
  );
  const first = claims[0];
  const recipients = first ? [first.memberId] : [...new Set(ids)];
  if (recipients.length) {
    // Two database round trips instead of a lookup and insert per housemate.
    // Keep deduplication inside the caller's locked transaction so retries
    // preserve FIFO priority and never create repeated recipient notifications.
    const existing = await tx.notification.findMany({
      where: {
        memberId: { in: recipients },
        cascadeId: cascade.id,
        type: { in: ["house_dibs_priority", "house_dibs_open"] },
      },
      select: { memberId: true },
    });
    const notified = new Set(existing.map((n) => n.memberId));
    const data = recipients
      .filter((memberId) => !notified.has(memberId))
      .map((memberId) => ({
        id: workflowId("notif"),
        memberId,
        type: first ? "house_dibs_priority" : "house_dibs_open",
        title: first ? "Your priority room is open" : "House Dibs is open",
        body: first
          ? "You are first in the queue. Claim this room before the 48-hour window ends."
          : "A room in your house is available for a priority swap.",
        roomId: cascade.roomId,
        cascadeId: cascade.id,
      }));
    if (data.length) await tx.notification.createMany({ data });
  }
  if (first)
    await tx.roomPriorityClaim.update({
      where: { id: first.id },
      data: {
        status: "notified",
        notifiedAt: new Date(),
        expiresAt: cascade.dibsExpiresAt,
      },
    });
}
