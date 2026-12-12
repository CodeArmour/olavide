import type { RetentionMatch } from "./notices";
import { prisma } from "./prisma";
import { getNewcomerPool } from "./newcomers";
import { priorityMembers } from "./cascade";
import {
  checkTransferEligibility,
  type TransferEligibility,
} from "./eligibility";

export type RoomCandidate = {
  memberId: string;
  name: string;
  status: string;
  priority?: number;
  eligibility?: TransferEligibility["status"];
  nextEligibleDate?: string | null;
  score: number | null;
  breakdown: RetentionMatch["breakdown"] | null;
  reason: string | null;
  isNewPush: boolean;
};
export type CandidatePanelData = {
  roomId: string;
  roomNumber: number | null;
  houseName: string;
  cascadeId: string | null;
  stage: string;
  winner: { memberId: string; name: string } | null;
  tiers: { id: string; label: string; candidates: RoomCandidate[] }[];
};
const pending = ["proposed", "viewed", "accepted"];
const liveApplications = ["pending", "call", "sent", "booked", "proposed"];

export async function getRoomCandidates(
  roomId: string,
): Promise<CandidatePanelData | null> {
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room?.houseId) return null;
  const [house, cascade, signed, proposals, requests] = await Promise.all([
    prisma.house.findUniqueOrThrow({ where: { id: room.houseId } }),
    prisma.roomCascade.findFirst({
      where: { roomId },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    }),
    prisma.lease.findFirst({ where: { roomId, status: "signed" } }),
    prisma.roomProposal.findMany({
      where: { roomId, status: { in: pending } },
      orderBy: [{ matchScore: "desc" }, { createdAt: "desc" }],
    }),
    prisma.transferRequest.findMany({
      where: {
        toRoomId: roomId,
        status: { in: ["pending_review", "call_scheduled"] },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const source = cascade?.sourceLeaseId
    ? await prisma.lease.findUnique({ where: { id: cascade.sourceLeaseId } })
    : await prisma.lease.findFirst({ where: { roomId, status: "active" } });
  // Ops must rank the same departure-filtered FIFO queue used by signing.
  const { claims } = await priorityMembers(
    prisma,
    roomId,
    room.houseId,
    source?.memberId ?? null,
  );
  const profiles = await prisma.applicantPreference.findMany({
    where: { cityId: house.cityId ?? "" },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
  });
  const memberIds = [
    ...new Set([
      ...claims.map((c) => c.memberId),
      ...proposals.map((p) => p.memberId),
      ...requests.map((r) => r.memberId),
      ...profiles.map((p) => p.memberId),
      ...(signed?.memberId ? [signed.memberId] : []),
    ]),
  ];
  const [members, leases, applications] = await Promise.all([
    prisma.member.findMany({ where: { id: { in: memberIds } } }),
    prisma.lease.findMany({
      where: {
        memberId: { in: memberIds },
        status: { in: ["active", "signed"] },
      },
    }),
    prisma.application.findMany({
      where: {
        id: { in: profiles.map((p) => p.applicationId) },
        cityId: house.cityId,
        // Imported Emma is a nurtured lead. A current offer makes that lead
        // relevant, while a terminal application must never reappear.
        status: { notIn: ["won", "lost", "rejected", "cancelled"] },
        OR: [
          { status: { in: liveApplications } },
          {
            id: {
              in: proposals.flatMap((p) =>
                p.applicationId ? [p.applicationId] : [],
              ),
            },
          },
        ],
      },
    }),
  ]);
  const names = new Map(
    members.map((m) => [
      m.id,
      [m.firstName, m.lastName].filter(Boolean).join(" ") || m.id,
    ]),
  );
  const data: CandidatePanelData = {
    roomId,
    roomNumber: room.number,
    houseName: house.name ?? house.id,
    cascadeId: cascade?.id ?? null,
    stage: room.isOffMarket
      ? "off_market"
      : signed || cascade?.stage === "attributed"
        ? "attributed"
        : (cascade?.stage ?? "available"),
    winner: signed?.memberId
      ? {
          memberId: signed.memberId,
          name: names.get(signed.memberId) ?? signed.memberId,
        }
      : null,
    tiers: [
      {
        id: "house_dibs",
        label: "House Dibs · same-house priority",
        candidates: [],
      },
      {
        id: "members",
        label: "Existing members · retention & transfer",
        candidates: [],
      },
      { id: "newcomers", label: "Matched newcomers", candidates: [] },
    ],
  };
  if (room.isOffMarket || signed || cascade?.stage === "attributed")
    return data;
  const seen = new Set<string>();
  const canTransfer = (memberId: string) =>
    leases.some(
      (l) =>
        l.memberId === memberId && l.status === "active" && l.roomId !== roomId,
    ) && !leases.some((l) => l.memberId === memberId && l.status === "signed");
  async function resident(
    memberId: string,
    status: string,
    priority?: number,
  ): Promise<RoomCandidate> {
    const eligibility = await checkTransferEligibility(memberId);
    const proposal = proposals.find((p) => p.memberId === memberId);
    const snapshot = proposal?.scoreBreakdown as {
      snapshot?: RetentionMatch;
    } | null;
    return {
      memberId,
      name: names.get(memberId) ?? memberId,
      status,
      priority,
      eligibility: eligibility.status,
      nextEligibleDate: eligibility.nextEligibleDate,
      score: proposal ? Number(proposal.matchScore) : null,
      breakdown: snapshot?.snapshot?.breakdown ?? null,
      reason: proposal?.aiReason ?? null,
      isNewPush: false,
    };
  }
  for (const claim of claims) {
    if (
      seen.has(claim.memberId) ||
      !canTransfer(claim.memberId) ||
      !leases.some(
        (l) =>
          l.memberId === claim.memberId &&
          l.status === "active" &&
          l.houseId === room.houseId,
      )
    )
      continue;
    seen.add(claim.memberId);
    data.tiers[0].candidates.push(
      await resident(
        claim.memberId,
        claim.status,
        data.tiers[0].candidates.length + 1,
      ),
    );
  }
  // Existing-member intent comes from a saved retention offer or review request,
  // rather than suggesting that every resident has asked to move.
  const internal = [
    ...new Set([
      ...proposals.map((p) => p.memberId),
      ...requests.map((r) => r.memberId),
    ]),
  ];
  for (const memberId of internal) {
    if (seen.has(memberId) || !canTransfer(memberId)) continue;
    seen.add(memberId);
    const request = requests.find((r) => r.memberId === memberId);
    data.tiers[1].candidates.push(
      await resident(
        memberId,
        request?.status ??
          proposals.find((p) => p.memberId === memberId)!.status,
      ),
    );
  }
  data.tiers[1].candidates.sort(
    (a, b) =>
      (b.score ?? -1) - (a.score ?? -1) || a.memberId.localeCompare(b.memberId),
  );
  for (const profile of profiles) {
    if (
      seen.has(profile.memberId) ||
      leases.some((l) => l.memberId === profile.memberId) ||
      !applications.some(
        (a) =>
          a.id === profile.applicationId && a.memberId === profile.memberId,
      )
    )
      continue;
    seen.add(profile.memberId);
    // Reuse the current pool, including city, signed-room and availability rules.
    // A transaction client skips expiry sweeping; candidate inspection is read-only.
    const pool = await prisma.$transaction(
      (tx) => getNewcomerPool(profile.memberId, tx),
      { timeout: 15000 },
    );
    const match = pool.matches.find((m) => m.roomId === roomId);
    if (!match) continue;
    data.tiers[2].candidates.push({
      memberId: profile.memberId,
      name: names.get(profile.memberId) ?? profile.memberId,
      status: match.proposalStatus ?? "matched",
      score: match.totalScore,
      breakdown: match.breakdown,
      reason: match.aiReason,
      isNewPush: match.isNewPush ?? false,
    });
  }
  data.tiers[2].candidates.sort(
    (a, b) =>
      (b.score ?? -1) - (a.score ?? -1) || a.memberId.localeCompare(b.memberId),
  );
  return data;
}
