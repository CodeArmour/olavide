import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
const COOLDOWN_MS = 180 * 86400000;
export type TransferEligibility = {
  status: "eligible" | "blocked_writeup" | "blocked_cooldown";
  nextEligibleDate: string | null;
  lastTransferAt: string | null;
  writeupSummaries: string[];
};
export function evaluateTransferEligibility(
  writeups: { resolved: boolean; summary: string }[],
  lastTransfer: Date | null,
  now = new Date(),
): TransferEligibility {
  const active = writeups.filter((w) => !w.resolved);
  const next = lastTransfer ? new Date(+lastTransfer + COOLDOWN_MS) : null;
  return {
    status: active.length
      ? "blocked_writeup"
      : next && +next > +now
        ? "blocked_cooldown"
        : "eligible",
    nextEligibleDate: next?.toISOString() ?? null,
    lastTransferAt: lastTransfer?.toISOString() ?? null,
    writeupSummaries: active.map((w) => w.summary),
  };
}
export async function checkTransferEligibility(
  memberId: string,
  db: Prisma.TransactionClient = prisma,
  now = new Date(),
) {
  const writeups = await db.memberWriteup.findMany({
    where: { memberId, resolved: false },
  });
  const switches = await db.lease.findMany({
    where: { memberId, endType: "switchRoom" },
  });
  const events: Date[] = [];
  for (const old of switches) {
    // A future move-out date is not the decision date. Prefer the linked
    // attribution event; imported switches can fall back to signature date.
    const child = await db.roomCascade.findFirst({
      where: { sourceLeaseId: old.id },
      orderBy: { createdAt: "desc" },
    });
    const signed = await db.lease.findFirst({
      where: {
        memberId,
        status: { in: ["signed", "active", "finished"] },
        startDate: old.endDate,
        id: { not: old.id },
      },
      orderBy: { signatureDate: "desc" },
    });
    const attribution = signed
      ? await db.roomCascade.findFirst({
          where: { newLeaseId: signed.id, attributedToMemberId: memberId },
        })
      : null;
    if (attribution) events.push(attribution.updatedAt);
    else if (child && child.parentCascadeId) events.push(child.createdAt);
    else if (signed?.signatureDate && +signed.signatureDate <= +now)
      events.push(signed.signatureDate);
    else if (old.endDate && +old.endDate <= +now) events.push(old.endDate);
  }
  return evaluateTransferEligibility(
    writeups,
    events.length ? new Date(Math.max(...events.map(Number))) : null,
    now,
  );
}
