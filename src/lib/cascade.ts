import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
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
  for (const memberId of recipients) {
    if (
      await tx.notification.findFirst({
        where: {
          memberId,
          cascadeId: cascade.id,
          type: { in: ["house_dibs_priority", "house_dibs_open"] },
        },
      })
    )
      continue;
    await tx.notification.create({
      data: {
        id: workflowId("notif"),
        memberId,
        type: first ? "house_dibs_priority" : "house_dibs_open",
        title: first ? "Your priority room is open" : "House Dibs is open",
        body: first
          ? "You are first in the queue. Claim this room before the 48-hour window ends."
          : "A room in your house is available for a priority swap.",
        roomId: cascade.roomId,
        cascadeId: cascade.id,
      },
    });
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
