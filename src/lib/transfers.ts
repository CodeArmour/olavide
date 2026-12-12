import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { Room, RoomCascade } from "@prisma/client";
import { z } from "zod";
import { checkTransferEligibility } from "./eligibility";
import { getNewcomerPool } from "./newcomers";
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

const signingId = z.string().trim().min(1).max(16);
export const newcomerSignSchema = z.object({
  memberId: signingId,
  roomId: signingId,
  applicationId: signingId,
  proposalId: z.string().trim().min(1).max(32).optional(),
  employment: z.enum(["employed", "self_employed", "student", "other"]),
  idDocumentNumber: z
    .string()
    .regex(
      /^SIMULATED-[A-Z0-9]{4,16}$/,
      "Use a synthetic SIMULATED- code only.",
    ),
  acceptedTerms: z.literal(true),
});
export type NewcomerSignInput = z.infer<typeof newcomerSignSchema>;

// Caller holds member → target room locks and validates its own eligibility.
// Shared by newcomer signing and transfers so proposal expiry stays atomic.
export async function attributeRoom(
  tx: Prisma.TransactionClient,
  input: {
    memberId: string;
    room: Room;
    availableFrom: Date;
    deposit: Prisma.Decimal | null;
    cascade: RoomCascade | null;
    proposalId?: string;
  },
) {
  const { memberId, room, availableFrom } = input;
  const lease = await tx.lease.create({
    data: {
      id: `les_demo_${randomUUID().replaceAll("-", "").slice(0, 7)}`,
      memberId,
      roomId: room.id,
      houseId: room.houseId,
      status: "signed",
      signatureDate: new Date(),
      startDate: availableFrom,
      moveInDate: availableFrom,
      rentAmount: room.rent,
      depositAmount: input.deposit,
    },
  });
  const attribution = {
    stage: "attributed",
    attributedToMemberId: memberId,
    newLeaseId: lease.id,
  };
  const cascade = input.cascade
    ? await tx.roomCascade.update({
        where: { id: input.cascade.id },
        data: attribution,
      })
    : await tx.roomCascade.create({
        data: {
          id: workflowId("cascade"),
          roomId: room.id,
          houseId: room.houseId!,
          hopCount: 0,
          availableFrom,
          ...attribution,
        },
      });
  const pending = {
    roomId: room.id,
    status: { in: ["proposed", "viewed", "accepted"] },
  };
  const losers = await tx.roomProposal.findMany({
    where: { ...pending, memberId: { not: memberId } },
  });
  await tx.roomProposal.updateMany({
    where: pending,
    data: { status: "expired_taken" },
  });
  if (input.proposalId)
    await tx.roomProposal.update({
      where: { id: input.proposalId },
      data: { status: "signed", cascadeId: cascade.id },
    });
  for (const loserId of new Set(losers.map((p) => p.memberId)))
    await tx.notification.create({
      data: {
        id: workflowId("notif"),
        memberId: loserId,
        roomId: room.id,
        cascadeId: cascade.id,
        type: "room_taken",
        title: "Room was just claimed",
        body: `Room #${room.number} has been signed by another applicant. Return to your room pool to find another match.`,
      },
    });
  return { lease, cascadeId: cascade.id };
}

export async function signAsNewcomer(raw: NewcomerSignInput) {
  const input = newcomerSignSchema.parse(raw);
  return prisma.$transaction(
    async (tx) => {
      // Keep the same order as House Dibs and market transfers. Read committed
      // ensures a waiting signer observes the winner after acquiring the lock.
      await tx.$queryRaw`SELECT id FROM members WHERE id = ${input.memberId} FOR UPDATE`;
      await lockTargetRoom(tx, input.roomId);
      const member = await tx.member.findUnique({
        where: { id: input.memberId },
      });
      const room = await tx.room.findUnique({ where: { id: input.roomId } });
      if (!member || !room)
        throw new TransferError(
          "NOT_FOUND",
          "Applicant or room no longer exists.",
        );
      const cascade = await tx.roomCascade.findFirst({
        where: { roomId: room.id },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
      if (
        cascade?.stage === "attributed" ||
        (await tx.lease.findFirst({
          where: { roomId: room.id, status: "signed" },
        }))
      )
        throw new TransferError(
          "ROOM_TAKEN",
          "Room was just claimed. Return to your pool for another match.",
        );
      if (
        await tx.lease.findFirst({
          where: { memberId: member.id, status: { in: ["active", "signed"] } },
        })
      )
        throw new TransferError(
          "RESIDENT_PROFILE",
          "Current residents use the Member Hub.",
        );
      const application = await tx.application.findUnique({
        where: { id: input.applicationId },
      });
      const preference = await tx.applicantPreference.findFirst({
        where: { memberId: member.id },
        orderBy: { updatedAt: "desc" },
      });
      if (
        !application ||
        application.memberId !== member.id ||
        preference?.applicationId !== application.id ||
        !["pending", "open", "nurture"].includes(
          application.status?.toLowerCase() ?? "",
        )
      )
        throw new TransferError(
          "INVALID_APPLICATION",
          "Save an open application before signing this room.",
        );
      const house = room.houseId
        ? await tx.house.findUnique({ where: { id: room.houseId } })
        : null;
      if (
        !house ||
        house.cityId !== application.cityId ||
        house.cityId !== preference.cityId ||
        room.isOffMarket ||
        room.rent === null ||
        (cascade && cascade.stage !== "live_market")
      )
        throw new TransferError(
          "ROOM_UNAVAILABLE",
          "This room is no longer available in your city pool.",
        );
      const match = (await getNewcomerPool(member.id, tx)).matches.find(
        (m) => m.roomId === room.id,
      );
      if (!match)
        throw new TransferError(
          "ROOM_UNAVAILABLE",
          "Refresh your pool to choose an available room.",
        );
      let proposal = input.proposalId
        ? await tx.roomProposal.findUnique({ where: { id: input.proposalId } })
        : await tx.roomProposal.findFirst({
            where: {
              memberId: member.id,
              applicationId: application.id,
              roomId: room.id,
              status: { in: ["proposed", "viewed", "accepted"] },
            },
          });
      if (
        (input.proposalId && !proposal) ||
        (proposal &&
          (proposal.memberId !== member.id ||
            proposal.roomId !== room.id ||
            proposal.applicationId !== application.id ||
            !["proposed", "viewed", "accepted"].includes(proposal.status)))
      )
        throw new TransferError(
          "INVALID_PROPOSAL",
          "This offer changed. Refresh your pool before signing.",
        );
      // Seeded applicants may browse before form proposals exist; persist the
      // current validated match rather than trusting a client-supplied snapshot.
      if (!proposal)
        proposal = await tx.roomProposal.create({
          data: {
            id: workflowId("offer"),
            memberId: member.id,
            applicationId: application.id,
            roomId: room.id,
            cascadeId: cascade?.id,
            source: "newcomer_form",
            status: "proposed",
            matchScore: match.totalScore,
            scoreBreakdown: { ...match.breakdown },
            distanceKm: match.distanceKm,
            aiReason: match.aiReason,
          },
        });
      const availableFrom = new Date(
        Math.max(
          Date.parse(match.availableFrom),
          application.moveinDate?.getTime() ?? 0,
          new Date().setUTCHours(0, 0, 0, 0),
        ),
      );
      await captureBaselinePatch(tx, {
        id: workflowId("patch"),
        tableName: "applications",
        recordId: application.id,
        field: "status",
        originalValue: application.status,
      });
      await captureBaselinePatch(tx, {
        id: workflowId("patch"),
        tableName: "members",
        recordId: member.id,
        field: "employment",
        originalValue: member.employment,
      });
      // Simulation code is deliberately validated then discarded; no identity
      // document, upload or document identifier is stored in this prototype.
      await tx.member.update({
        where: { id: member.id },
        data: { employment: input.employment },
      });
      const result = await attributeRoom(tx, {
        memberId: member.id,
        room,
        availableFrom,
        deposit: room.deposit,
        cascade,
        proposalId: proposal.id,
      });
      await tx.application.update({
        where: { id: application.id },
        data: { status: "won" },
      });
      await tx.notification.create({
        data: {
          id: workflowId("notif"),
          memberId: member.id,
          roomId: room.id,
          cascadeId: result.cascadeId,
          type: "lease_signed",
          title: `Room #${room.number} is yours`,
          body: `Your simulated signed lease starts ${availableFrom.toISOString().slice(0, 10)}.`,
        },
      });
      return result;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      timeout: 15000,
    },
  );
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
  const eligibility = await checkTransferEligibility(memberId);
  const reviewBlocked = eligibility.status !== "eligible";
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
  const requests = await prisma.transferRequest.findMany({
    where: { memberId },
    orderBy: { createdAt: "desc" },
  });
  return {
    lease,
    signedLease,
    notifications,
    opportunities,
    eligibility,
    requests,
  };
}

export const expressTransferSchema = z.object({
  memberId: signingId,
  roomId: signingId,
  preferredCallSlot: z.iso.datetime().optional(),
});
export const reviewDecisionSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  reviewNotes: z.string().trim().min(1).max(2000).optional(),
});
type TransferResult = {
  request?: Awaited<
    ReturnType<Prisma.TransactionClient["transferRequest"]["findUniqueOrThrow"]>
  >;
  lease?: Awaited<
    ReturnType<Prisma.TransactionClient["lease"]["findUniqueOrThrow"]>
  >;
  child?: RoomCascade;
  cascadeId?: string;
};
const transactionOptions = {
  isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
  timeout: 15000,
};

// All signing paths take member -> target room -> source lease locks. Review
// creation reserves nothing; approval runs these exact same availability checks.
async function executeMemberTransfer(
  tx: Prisma.TransactionClient,
  input: z.infer<typeof expressTransferSchema>,
  options: {
    routeReview: boolean;
    approved?: boolean;
    strictDibs?: boolean;
    fromLeaseId?: string;
  },
): Promise<TransferResult> {
  const { memberId, roomId } = input;
  await tx.$queryRaw`SELECT id FROM members WHERE id = ${memberId} FOR UPDATE`;
  await lockTargetRoom(tx, roomId);
  let cascade = await tx.roomCascade.findFirst({
    where: { roomId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  const room = await tx.room.findUnique({ where: { id: roomId } });
  if (!room || !room.houseId)
    throw new TransferError("NOT_FOUND", "Room no longer exists.");
  if (
    cascade?.stage === "attributed" ||
    (await tx.lease.findFirst({ where: { roomId, status: "signed" } }))
  )
    throw new TransferError(
      "ROOM_TAKEN",
      "Room was just claimed. Refresh to choose another home.",
    );
  const dibs = cascade?.stage === "house_dibs";
  if (options.strictDibs && !cascade)
    throw new TransferError(
      "ROOM_TAKEN",
      "This room has already been claimed.",
    );
  if (
    (options.strictDibs && !dibs) ||
    (dibs && (!cascade!.dibsExpiresAt || +cascade!.dibsExpiresAt <= Date.now()))
  )
    throw new TransferError(
      "WINDOW_EXPIRED",
      "The House Dibs window has ended.",
    );
  if (
    room.isOffMarket ||
    room.rent === null ||
    (cascade && !["house_dibs", "live_market"].includes(cascade.stage))
  )
    throw new TransferError(
      "ROOM_UNAVAILABLE",
      "This room is no longer available.",
    );
  if (await tx.lease.findFirst({ where: { memberId, status: "signed" } }))
    throw new TransferError(
      "TRANSFER_PENDING",
      "You already have a signed upcoming lease.",
    );
  let old = await tx.lease.findFirst({
    where: { memberId, status: "active" },
    orderBy: { startDate: "desc" },
  });
  if (old) {
    await tx.$queryRaw`SELECT id FROM leases WHERE id = ${old.id} FOR UPDATE`;
    old = await tx.lease.findUnique({ where: { id: old.id } });
  }
  if (
    !old ||
    old.status !== "active" ||
    !old.roomId ||
    (dibs && old.houseId !== room.houseId) ||
    old.roomId === roomId
  )
    throw new TransferError(
      "SAME_HOUSE_REQUIRED",
      dibs
        ? "Only another current resident of this house may claim this room."
        : "Choose another room from an active resident profile.",
    );
  if (options.fromLeaseId && old.id !== options.fromLeaseId)
    throw new TransferError(
      "STALE_REQUEST",
      "This request no longer matches the resident's lease.",
    );
  const notice = await tx.exitNotice.findFirst({ where: { leaseId: old.id } });
  const outgoing = await tx.roomCascade.findFirst({
    where: { sourceLeaseId: old.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  const replacement = await tx.lease.findFirst({
    where: { roomId: old.roomId, status: "signed" },
  });
  if (
    (options.strictDibs && (notice || outgoing || replacement)) ||
    (!notice && (outgoing || replacement))
  )
    throw new TransferError(
      "DEPARTURE_PENDING",
      "Your current room already has an active departure. Contact Cohabs to coordinate the move.",
    );
  if (dibs) {
    const source = cascade!.sourceLeaseId
      ? await tx.lease.findUnique({ where: { id: cascade!.sourceLeaseId } })
      : null;
    const { claims } = await priorityMembers(
      tx,
      roomId,
      room.houseId,
      source?.memberId ?? null,
    );
    if (claims[0] && claims[0].memberId !== memberId)
      throw new TransferError(
        "PRIORITY_REQUIRED",
        "The first watcher has priority during this window.",
      );
  }
  const published = cascade?.availableFrom ?? room.availabilityDate;
  if (
    !published &&
    (await tx.lease.findFirst({ where: { roomId, status: "active" } }))
  )
    throw new TransferError(
      "ROOM_UNAVAILABLE",
      "This occupied room has no published departure.",
    );
  const available = new Date(
    Math.max(
      published?.getTime() ?? 0,
      notice?.moveoutDate?.getTime() ?? 0,
      new Date().setUTCHours(0, 0, 0, 0),
    ),
  );
  if (dibs && (!published || +published < new Date().setUTCHours(0, 0, 0, 0)))
    throw new TransferError(
      "INVALID_DATE",
      "This room's move-in date needs an update from Cohabs.",
    );
  // Retention must honor the departure already published to the next resident.
  if (notice?.moveoutDate && +available !== +notice.moveoutDate)
    throw new TransferError(
      "DATE_COORDINATION_REQUIRED",
      "Choose a home available by your published move-out date or ask Cohabs to coordinate dates.",
    );
  const eligibility = await checkTransferEligibility(memberId, tx);
  if (!options.approved && eligibility.status !== "eligible") {
    if (!options.routeReview)
      throw new TransferError(
        "REVIEW_REQUIRED",
        "This transfer needs a Cohabs review before signing.",
      );
    const reviewReason =
      eligibility.status === "blocked_writeup"
        ? "writeup_history"
        : "six_month_cooldown";
    const existing = await tx.transferRequest.findFirst({
      where: {
        memberId,
        toRoomId: roomId,
        status: { in: ["pending_review", "call_scheduled"] },
      },
    });
    if (existing) return { request: existing };
    if (
      reviewReason === "six_month_cooldown" &&
      (!input.preferredCallSlot ||
        Date.parse(input.preferredCallSlot) <= Date.now())
    )
      throw new TransferError(
        "CALL_SLOT_REQUIRED",
        "Choose a future time for your 15-min switch call.",
      );
    const request = await tx.transferRequest.create({
      data: {
        id: workflowId("review"),
        memberId,
        fromRoomId: old.roomId,
        fromLeaseId: old.id,
        toRoomId: roomId,
        cascadeId: cascade?.id,
        reviewReason,
        status:
          reviewReason === "writeup_history"
            ? "pending_review"
            : "call_scheduled",
        preferredCallSlot:
          reviewReason === "six_month_cooldown"
            ? new Date(input.preferredCallSlot!)
            : null,
      },
    });
    await tx.notification.create({
      data: {
        id: workflowId("notif"),
        memberId,
        roomId,
        type: "review_required",
        title:
          reviewReason === "writeup_history"
            ? "Human review requested"
            : "15-min switch call booked",
        body: "Cohabs will review your request. Your current lease is unchanged; the requested room remains available to other signers.",
      },
    });
    return { request };
  }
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
    where: { id: old.roomId },
  });
  if (!outgoing)
    await captureBaselinePatch(tx, {
      id: workflowId("patch"),
      tableName: "rooms",
      recordId: oldRoom.id,
      field: "availabilityDate",
      originalValue: oldRoom.availabilityDate?.toISOString() ?? null,
    });
  const proposal = await tx.roomProposal.findFirst({
    where: {
      memberId,
      roomId,
      status: { in: ["proposed", "viewed", "accepted"] },
    },
  });
  const result = await attributeRoom(tx, {
    memberId,
    room,
    availableFrom: available,
    deposit: old.depositAmount,
    cascade,
    proposalId: proposal?.id,
  });
  cascade = await tx.roomCascade.findUniqueOrThrow({
    where: { id: result.cascadeId },
  });
  await tx.lease.update({
    where: { id: old.id },
    data: { status: "finished", endType: "switchRoom", endDate: available },
  });
  await tx.roomPriorityClaim.updateMany({
    where: { roomId, memberId, status: { in: ["watching", "notified"] } },
    data: { status: "claimed" },
  });
  let child = outgoing;
  if (!child) {
    await tx.room.update({
      where: { id: oldRoom.id },
      data: { availabilityDate: available },
    });
    const hopCount = Math.min(2, cascade.hopCount + 1);
    child = await tx.roomCascade.create({
      data: {
        id: workflowId("cascade"),
        roomId: oldRoom.id,
        houseId: oldRoom.houseId!,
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
  }
  if (notice)
    await tx.exitNotice.update({
      where: { id: notice.id },
      data: { status: "retained_transfer" },
    });
  await tx.notification.create({
    data: {
      id: workflowId("notif"),
      memberId,
      type: "transfer_confirmed",
      title: `Room #${room.number} is yours`,
      body: `Your signed lease starts ${available.toISOString().slice(0, 10)}. Your previous departure remains in the cascade.`,
      roomId,
      cascadeId: cascade.id,
    },
  });
  return { ...result, child };
}
export async function expressTransfer(
  raw: z.infer<typeof expressTransferSchema>,
) {
  const input = expressTransferSchema.parse(raw);
  return prisma.$transaction(
    (tx) => executeMemberTransfer(tx, input, { routeReview: true }),
    transactionOptions,
  );
}
export async function claimHouseDibs(memberId: string, roomId: string) {
  const result = await prisma.$transaction(
    (tx) =>
      executeMemberTransfer(
        tx,
        { memberId, roomId },
        { routeReview: false, strictDibs: true },
      ),
    transactionOptions,
  );
  return {
    lease: result.lease!,
    child: result.child!,
    cascadeId: result.cascadeId!,
  };
}
export async function decideTransferRequest(
  requestId: string,
  raw: z.infer<typeof reviewDecisionSchema>,
) {
  const input = reviewDecisionSchema.parse(raw);
  return prisma.$transaction(async (tx) => {
    const initial = await tx.transferRequest.findUnique({
      where: { id: requestId },
    });
    if (!initial)
      throw new TransferError("NOT_FOUND", "Review request no longer exists.");
    await tx.$queryRaw`SELECT id FROM members WHERE id = ${initial.memberId} FOR UPDATE`;
    const request = await tx.transferRequest.findUniqueOrThrow({
      where: { id: requestId },
    });
    if (!["pending_review", "call_scheduled"].includes(request.status))
      throw new TransferError(
        "ALREADY_DECIDED",
        "This request has already been decided.",
      );
    let result: TransferResult = {};
    if (input.decision === "approve")
      result = await executeMemberTransfer(
        tx,
        { memberId: request.memberId, roomId: request.toRoomId },
        {
          routeReview: false,
          approved: true,
          fromLeaseId: request.fromLeaseId,
        },
      );
    const updated = await tx.transferRequest.update({
      where: { id: request.id },
      data: {
        status: input.decision === "approve" ? "approved" : "rejected",
        reviewNotes: input.reviewNotes ?? null,
        cascadeId: result.cascadeId ?? request.cascadeId,
      },
    });
    await tx.notification.create({
      data: {
        id: workflowId("notif"),
        memberId: request.memberId,
        roomId: request.toRoomId,
        type: `review_${updated.status}`,
        title:
          input.decision === "approve"
            ? "Transfer approved"
            : "Transfer request declined",
        body:
          input.reviewNotes ??
          (input.decision === "approve"
            ? "Your new lease is signed."
            : "Your current lease is unchanged. Contact Cohabs to discuss your next move."),
      },
    });
    return { ...result, request: updated };
  }, transactionOptions);
}
export async function getTransferReviews() {
  const requests = await prisma.transferRequest.findMany({
    orderBy: { createdAt: "desc" },
  });
  return Promise.all(
    requests.map(async (request) => ({
      ...request,
      member: await prisma.member.findUnique({
        where: { id: request.memberId },
      }),
      fromRoom: await prisma.room.findUnique({
        where: { id: request.fromRoomId },
      }),
      toRoom: await prisma.room.findUnique({ where: { id: request.toRoomId } }),
      writeups: await prisma.memberWriteup.findMany({
        where: { memberId: request.memberId, resolved: false },
      }),
      eligibility: await checkTransferEligibility(request.memberId),
    })),
  );
}
