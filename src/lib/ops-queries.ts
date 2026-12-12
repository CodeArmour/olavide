import { Prisma, PrismaClient } from "@prisma/client";

import { prisma } from "./prisma";

const WINDOW_DAYS = 90;
export const MOCK_DATA_AS_OF = new Date("2026-12-11T00:00:00.000Z");

export type VacancyStage =
  "house_dibs" | "live_market" | "attributed" | "empty_now" | "expiring";

export type VacancyFilters = {
  cityId?: string;
  houseId?: string;
  stage?: "all" | VacancyStage;
  search?: string;
};

export type OpsOverview = {
  asOf: string;
  emptyRoomsNow: number;
  expiringWithin90WithoutReplacement: number;
  pendingHumanReviews: number;
  estimatedMonthlyVacancySavedByCurrency: Record<string, number>;
  averageHistoricalTurnaroundDays: number;
  activeCascadesByStage: Record<
    "house_dibs" | "live_market" | "attributed",
    number
  >;
};

export type OpsRoomRow = {
  roomId: string;
  cascadeId?: string | null;
  roomNumber: number | null;
  floor: number | null;
  category: string | null;
  rent: number | null;
  cityId: string;
  cityName: string;
  currency: string;
  houseId: string;
  houseName: string;
  district: string | null;
  currentOccupant: string | null;
  activeLeaseEnd: string | null;
  availabilityDate: string | null;
  stage: VacancyStage;
  countdownDays: number | null;
  candidateCount: number;
  priorityClaimCount: number;
};

type QueryClient = Pick<PrismaClient, "$queryRaw">;

type CountRow = { count: bigint | number };

type RawRoomRow = {
  roomId: string;
  cascadeId: string | null;
  roomNumber: number | null;
  floor: number | null;
  category: string | null;
  rent: number | string | null;
  cityId: string;
  cityName: string;
  currency: string | null;
  houseId: string;
  houseName: string;
  district: string | null;
  currentOccupant: string | null;
  activeLeaseEnd: Date | string | null;
  availabilityDate: Date | string | null;
  stage: string;
  candidateCount: bigint | number;
  priorityClaimCount: bigint | number;
};

function countValue(value: bigint | number) {
  return Number(value);
}

function dateValue(value: Date | string | null) {
  if (!value) return null;
  return value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value).slice(0, 10);
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function daysUntil(value: Date | string | null, asOf: Date) {
  if (!value) return null;
  const target = value instanceof Date ? value : new Date(value);
  return Math.max(
    0,
    Math.ceil((target.getTime() - asOf.getTime()) / 86_400_000),
  );
}

export async function queryOpsOverview(
  client: QueryClient = prisma,
  asOf = MOCK_DATA_AS_OF,
): Promise<OpsOverview> {
  const windowEnd = addDays(asOf, WINDOW_DAYS);
  const [
    emptyRows,
    expiringRows,
    reviewRows,
    savedRows,
    turnaroundRows,
    cascadeRows,
  ] = await Promise.all([
    client.$queryRaw<CountRow[]>(Prisma.sql`
      SELECT COUNT(*) AS count
      FROM rooms r
      LEFT JOIN leases l ON l.roomId = r.id AND l.status = 'active'
      WHERE r.isOffMarket = 0 AND l.id IS NULL
    `),
    client.$queryRaw<CountRow[]>(Prisma.sql`
      SELECT COUNT(*) AS count
      FROM leases l
      WHERE l.status = 'active'
        AND l.endDate BETWEEN ${asOf} AND ${windowEnd}
        AND NOT EXISTS (
          SELECT 1 FROM leases replacement
          WHERE replacement.roomId = l.roomId AND replacement.status = 'signed'
        )
    `),
    client.$queryRaw<CountRow[]>(Prisma.sql`
      SELECT COUNT(*) AS count
      FROM transfer_requests
      WHERE status COLLATE utf8mb4_0900_ai_ci IN ('pending_review', 'call_scheduled')
    `),
    client.$queryRaw<Array<{ currency: string | null; saved: number | string | null }>>(Prisma.sql`
      SELECT c.currency, COALESCE(SUM(r.rent), 0) AS saved
      FROM room_cascades rc
      JOIN rooms r ON r.id = rc.roomId COLLATE utf8mb4_0900_ai_ci
      JOIN houses h ON h.id = r.houseId
      JOIN cities c ON c.id = h.cityId
      WHERE rc.stage COLLATE utf8mb4_0900_ai_ci = 'attributed' AND rc.newLeaseId IS NOT NULL
      GROUP BY c.currency
      ORDER BY c.currency
    `),
    client.$queryRaw<Array<{ averageDays: number | string | null }>>(Prisma.sql`
      SELECT AVG(gapDays) AS averageDays
      FROM (
        SELECT DATEDIFF(moveInDate, previousMoveout) AS gapDays
        FROM (
          SELECT
            roomId,
            moveInDate,
            LAG(moveoutDate) OVER (PARTITION BY roomId ORDER BY moveInDate, id) AS previousMoveout
          FROM leases
          WHERE moveInDate IS NOT NULL AND moveoutDate IS NOT NULL
        ) timeline
        WHERE previousMoveout IS NOT NULL AND moveInDate > previousMoveout
      ) gaps
    `),
    client.$queryRaw<
      Array<{ stage: string; count: bigint | number }>
    >(Prisma.sql`
      SELECT stage, COUNT(*) AS count
      FROM room_cascades
      WHERE stage COLLATE utf8mb4_0900_ai_ci IN ('house_dibs', 'live_market', 'attributed')
      GROUP BY stage
    `),
  ]);

  const activeCascadesByStage = {
    house_dibs: 0,
    live_market: 0,
    attributed: 0,
  };
  for (const row of cascadeRows) {
    if (row.stage in activeCascadesByStage) {
      activeCascadesByStage[row.stage as keyof typeof activeCascadesByStage] =
        countValue(row.count);
    }
  }

  return {
    asOf: asOf.toISOString(),
    emptyRoomsNow: countValue(emptyRows[0]?.count ?? 0),
    expiringWithin90WithoutReplacement: countValue(expiringRows[0]?.count ?? 0),
    pendingHumanReviews: countValue(reviewRows[0]?.count ?? 0),
    estimatedMonthlyVacancySavedByCurrency: Object.fromEntries(
      savedRows.map(row => [row.currency ?? "Unknown", Number(row.saved ?? 0)]),
    ),
    averageHistoricalTurnaroundDays: Number(
      Number(turnaroundRows[0]?.averageDays ?? 0).toFixed(1),
    ),
    activeCascadesByStage,
  };
}

export async function queryOpsRooms(
  client: QueryClient = prisma,
  filters: VacancyFilters = {},
  asOf = MOCK_DATA_AS_OF,
): Promise<OpsRoomRow[]> {
  const windowEnd = addDays(asOf, WINDOW_DAYS);
  const conditions: Prisma.Sql[] = [
    Prisma.sql`r.isOffMarket = 0`,
    Prisma.sql`(
      l.id IS NULL
      OR (r.availabilityDate IS NOT NULL AND r.availabilityDate <= ${windowEnd})
      OR rc.id IS NOT NULL
    )`,
  ];

  if (filters.cityId) conditions.push(Prisma.sql`h.cityId = ${filters.cityId}`);
  if (filters.houseId)
    conditions.push(Prisma.sql`r.houseId = ${filters.houseId}`);

  if (filters.search?.trim()) {
    const rawSearch = filters.search.trim();
    const search = `%${rawSearch}%`;
    const roomSearch = `%${rawSearch.replace(/^#/, "")}%`;
    conditions.push(Prisma.sql`(
      r.id LIKE ${search}
      OR CAST(r.number AS CHAR) LIKE ${roomSearch}
      OR h.name LIKE ${search}
      OR h.district LIKE ${search}
      OR c.name LIKE ${search}
    )`);
  }

  switch (filters.stage) {
    case "house_dibs":
    case "live_market":
    case "attributed":
      conditions.push(
        Prisma.sql`rc.stage COLLATE utf8mb4_0900_ai_ci = ${filters.stage}`,
      );
      break;
    case "empty_now":
      conditions.push(Prisma.sql`l.id IS NULL`);
      break;
    case "expiring":
      conditions.push(Prisma.sql`l.id IS NOT NULL AND rc.id IS NULL`);
      break;
    default:
      break;
  }

  const rows = await client.$queryRaw<RawRoomRow[]>(Prisma.sql`
    SELECT
      r.id AS roomId,
      rc.id AS cascadeId,
      r.number AS roomNumber,
      r.floor,
      r.category,
      r.rent,
      c.id AS cityId,
      c.name AS cityName,
      c.currency,
      h.id AS houseId,
      h.name AS houseName,
      h.district,
      CASE WHEN m.id IS NULL THEN NULL ELSE CONCAT(m.firstName, ' ', m.lastName) END AS currentOccupant,
      l.endDate AS activeLeaseEnd,
      r.availabilityDate,
      COALESCE(rc.stage, CASE WHEN l.id IS NULL THEN 'empty_now' ELSE 'expiring' END) AS stage,
      (
        SELECT COUNT(*) FROM room_proposals rp
        WHERE rp.roomId COLLATE utf8mb4_0900_ai_ci = r.id
          AND rp.status COLLATE utf8mb4_0900_ai_ci IN ('proposed', 'viewed')
      ) AS candidateCount,
      (
        SELECT COUNT(*) FROM room_priority_claims pc
        WHERE pc.roomId COLLATE utf8mb4_0900_ai_ci = r.id
          AND pc.status COLLATE utf8mb4_0900_ai_ci IN ('watching', 'notified', 'claimed')
      ) AS priorityClaimCount
    FROM rooms r
    JOIN houses h ON h.id = r.houseId
    JOIN cities c ON c.id = h.cityId
    LEFT JOIN leases l ON l.roomId = r.id AND l.status = 'active'
    LEFT JOIN members m ON m.id = l.memberId
    LEFT JOIN room_cascades rc ON rc.id = (
      SELECT latest.id
      FROM room_cascades latest
      WHERE latest.roomId COLLATE utf8mb4_0900_ai_ci = r.id
      ORDER BY latest.updatedAt DESC, latest.id DESC
      LIMIT 1
    )
    WHERE ${Prisma.join(conditions, " AND ")}
    ORDER BY COALESCE(r.availabilityDate, l.endDate) IS NULL, COALESCE(r.availabilityDate, l.endDate), h.name, r.number
  `);

  return rows.map((row) => {
    const availability = row.availabilityDate ?? row.activeLeaseEnd;
    return {
      roomId: row.roomId,
      cascadeId: row.cascadeId,
      roomNumber: row.roomNumber,
      floor: row.floor,
      category: row.category,
      rent: row.rent === null ? null : Number(row.rent),
      cityId: row.cityId,
      cityName: row.cityName,
      currency: row.currency ?? "Unknown",
      houseId: row.houseId,
      houseName: row.houseName,
      district: row.district,
      currentOccupant: row.currentOccupant,
      activeLeaseEnd: dateValue(row.activeLeaseEnd),
      availabilityDate: dateValue(row.availabilityDate),
      stage: row.stage as VacancyStage,
      countdownDays: daysUntil(availability, asOf),
      candidateCount: countValue(row.candidateCount),
      priorityClaimCount: countValue(row.priorityClaimCount),
    };
  });
}
