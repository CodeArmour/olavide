import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { captureBaselinePatch } from "./demo-reset";
import {
  lockTargetRoom,
  notifyHouseDibs,
  priorityMembers,
  pushLiveMarketRoom,
  workflowId,
} from "./cascade";
export class TransferError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function getMemberDashboard(memberId: string) {
  const lease = await prisma.lease.findFirst({
    where: { memberId, status: "active" },
    orderBy: { startDate: "desc" },
  });
  const notifications = await prisma.notification.findMany({
    where: { memberId },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  const signedLease = await prisma.lease.findFirst({
    where: { memberId, status: "signed" },
    orderBy: { startDate: "desc" },
  });
  const outgoingBlocked = lease
    ? Boolean(
        (await prisma.exitNotice.findFirst({ where: { leaseId: lease.id } })) ||
        (await prisma.lease.findFirst({
          where: { roomId: lease.roomId, status: "signed" },
        })),
      )
    : false;
  const reviewBlocked = Boolean(
    (await prisma.memberWriteup.findFirst({
      where: { memberId, resolved: false },
    })) ||
    (await prisma.lease.findFirst({
      where: {
        memberId,
        endType: "switchRoom",
        endDate: {
          gte: new Date(Date.now() - 180 * 86400000),
          lte: new Date(),
        },
      },
    })),
  );
  const cascades = lease?.houseId
    ? await prisma.roomCascade.findMany({
        where: {
          houseId: lease.houseId,
          stage: "house_dibs",
          roomId: { not: lease.roomId! },
        },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const opportunities = await Promise.all(
    cascades.map(async (c) => {
      const source = c.sourceLeaseId
        ? await prisma.lease.findUnique({ where: { id: c.sourceLeaseId } })
        : null;
      const { claims } = await priorityMembers(
        prisma,
        c.roomId,
        c.houseId,
        source?.memberId ?? null,
      );
      const room = await prisma.room.findUnique({ where: { id: c.roomId } });
      const expired =
        !c.dibsExpiresAt || c.dibsExpiresAt.getTime() <= Date.now();
      const first = claims[0];
      return {
        ...c,
        number: room?.number ?? null,
        rent: Number(room?.rent ?? 0),
        canClaim:
          !expired &&
          !signedLease &&
          !outgoingBlocked &&
          !reviewBlocked &&
          (!first || first.memberId === memberId),
        message:
          signedLease || outgoingBlocked
            ? "Your existing departure or signed lease needs coordination with Cohabs."
            : reviewBlocked
              ? "Contact Cohabs for a transfer review."
              : expired
                ? "This priority window has ended."
                : first && first.memberId !== memberId
                  ? "The first watcher has priority for this room."
                  : "Your housemate priority is ready.",
      };
    }),
  );
  return { lease, signedLease, notifications, opportunities };
}

export async function claimHouseDibs(memberId: string, roomId: string) {
  return prisma.$transaction(
    async (tx) => {
      // Serialize a member's outgoing swaps and the target room before reading
      // availability. Every competing claimant must pass through the same lock.
      await tx.$queryRaw`SELECT id FROM members WHERE id = ${memberId} FOR UPDATE`;
      await lockTargetRoom(tx, roomId);
      const cascade = await tx.roomCascade.findFirst({
        where: { roomId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
      if (
        !cascade ||
        cascade.stage === "attributed" ||
        (await tx.lease.findFirst({ where: { roomId, status: "signed" } }))
      )
        throw new TransferError(
          "ROOM_TAKEN",
          "This room has already been claimed.",
        );
      if (
        cascade.stage !== "house_dibs" ||
        !cascade.dibsExpiresAt ||
        cascade.dibsExpiresAt.getTime() <= Date.now()
      )
        throw new TransferError(
          "WINDOW_EXPIRED",
          "The House Dibs window has ended.",
        );
      let old = await tx.lease.findFirst({
        where: { memberId, status: "active" },
        orderBy: { startDate: "desc" },
      });
      if (old) {
        // Notice submission locks this same source lease. Re-read after the
        // lock before checking departures, so concurrent notices cannot race.
        await tx.$queryRaw`SELECT id FROM leases WHERE id = ${old.id} FOR UPDATE`;
        old = await tx.lease.findUnique({ where: { id: old.id } });
      }
      if (
        !old ||
        old.status !== "active" ||
        old.houseId !== cascade.houseId ||
        old.roomId === roomId
      )
        throw new TransferError(
          "SAME_HOUSE_REQUIRED",
          "Only another current resident of this house may claim this room.",
        );
      if (await tx.lease.findFirst({ where: { memberId, status: "signed" } }))
        throw new TransferError(
          "TRANSFER_PENDING",
          "You already have a signed upcoming lease.",
        );
      if (
        (await tx.exitNotice.findFirst({ where: { leaseId: old.id } })) ||
        (await tx.lease.findFirst({
          where: { roomId: old.roomId, status: "signed" },
        })) ||
        (await tx.roomCascade.findFirst({
          where: {
            roomId: old.roomId!,
            stage: { in: ["house_dibs", "live_market"] },
          },
        }))
      )
        throw new TransferError(
          "DEPARTURE_PENDING",
          "Your current room already has an active departure. Contact Cohabs to coordinate the move.",
        );
      const source = cascade.sourceLeaseId
        ? await tx.lease.findUnique({ where: { id: cascade.sourceLeaseId } })
        : null;
      const { claims } = await priorityMembers(
        tx,
        roomId,
        cascade.houseId,
        source?.memberId ?? null,
      );
      if (claims[0] && claims[0].memberId !== memberId)
        throw new TransferError(
          "PRIORITY_REQUIRED",
          "The first watcher has priority during this window.",
        );
      // Full review routing arrives in Task 11. Never bypass these guardrails
      // while the first eligible House Dibs signing path is being introduced.
      if (
        await tx.memberWriteup.findFirst({
          where: { memberId, resolved: false },
        })
      )
        throw new TransferError(
          "REVIEW_REQUIRED",
          "This transfer needs a Cohabs review before signing.",
        );
      const since = new Date(Date.now() - 180 * 86400000);
      if (
        await tx.lease.findFirst({
          where: {
            memberId,
            endType: "switchRoom",
            endDate: { gte: since, lte: new Date() },
          },
        })
      )
        throw new TransferError(
          "REVIEW_REQUIRED",
          "A recent switch requires a Cohabs interview.",
        );
      const room = await tx.room.findUniqueOrThrow({ where: { id: roomId } });
      const available = cascade.availableFrom;
      if (
        !available ||
        available.getTime() < new Date().setUTCHours(0, 0, 0, 0)
      )
        throw new TransferError(
          "INVALID_DATE",
          "This room's move-in date needs an update from Cohabs.",
        );
      for (const field of ["status", "endType", "endDate"] as const)
        await captureBaselinePatch(tx, {
          id: workflowId("patch"),
          tableName: "leases",
          recordId: old.id,
          field,
          originalValue:
            old[field] instanceof Date
              ? (old[field] as Date).toISOString()
              : (old[field] as string | null),
        });
      const oldRoom = await tx.room.findUniqueOrThrow({
        where: { id: old.roomId! },
      });
      await captureBaselinePatch(tx, {
        id: workflowId("patch"),
        tableName: "rooms",
        recordId: oldRoom.id,
        field: "availabilityDate",
        originalValue: oldRoom.availabilityDate?.toISOString() ?? null,
      });
      const lease = await tx.lease.create({
        data: {
          id: `les_demo_${randomUUID().replaceAll("-", "").slice(0, 7)}`,
          memberId,
          roomId,
          houseId: cascade.houseId,
          status: "signed",
          signatureDate: new Date(),
          startDate: available,
          moveInDate: available,
          rentAmount: room.rent,
          depositAmount: old.depositAmount,
        },
      });
      await tx.lease.update({
        where: { id: old.id },
        data: { status: "finished", endType: "switchRoom", endDate: available },
      });
      await tx.room.update({
        where: { id: oldRoom.id },
        data: { availabilityDate: available },
      });
      await tx.roomCascade.update({
        where: { id: cascade.id },
        data: {
          stage: "attributed",
          attributedToMemberId: memberId,
          newLeaseId: lease.id,
        },
      });
      await tx.roomPriorityClaim.updateMany({
        where: { roomId, memberId, status: { in: ["watching", "notified"] } },
        data: { status: "claimed" },
      });
      await tx.roomProposal.updateMany({
        where: {
          roomId,
          memberId: { not: memberId },
          status: { in: ["proposed", "viewed", "accepted"] },
        },
        data: { status: "expired_taken" },
      });
      const hopCount = Math.min(2, cascade.hopCount + 1);
      const child = await tx.roomCascade.create({
        data: {
          id: workflowId("cascade"),
          roomId: oldRoom.id,
          houseId: cascade.houseId,
          sourceLeaseId: old.id,
          parentCascadeId: cascade.id,
          hopCount,
          stage: hopCount >= 2 ? "live_market" : "house_dibs",
          availableFrom: available,
          dibsExpiresAt:
            hopCount >= 2 ? null : new Date(Date.now() + 48 * 3600000),
        },
      });
      await notifyHouseDibs(tx, child, memberId);
      if (child.stage === "live_market") {
        await lockTargetRoom(tx, child.roomId);
        await pushLiveMarketRoom(tx, child);
      }
      await tx.notification.create({
        data: {
          id: workflowId("notif"),
          memberId,
          type: "transfer_confirmed",
          title: `Room #${room.number} is yours`,
          body: `Your signed lease starts ${available.toISOString().slice(0, 10)}. Your previous room is now in the cascade.`,
          roomId,
          cascadeId: cascade.id,
        },
      });
      return { lease, child, cascadeId: cascade.id };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      timeout: 15000,
    },
  );
}
