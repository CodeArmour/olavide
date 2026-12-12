import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "./prisma";
import { queryOpsOverview, queryOpsRooms } from "./ops-queries";

const SNAPSHOT_DATE = new Date("2026-12-11T00:00:00.000Z");

describe("operations queries", () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("reports the supplied snapshot vacancy and expiring-lease KPIs", async () => {
    const overview = await queryOpsOverview(prisma, SNAPSHOT_DATE);

    expect(overview.emptyRoomsNow).toBe(13);
    expect(overview.expiringWithin90WithoutReplacement).toBe(95);
    expect(overview.pendingHumanReviews).toBe(0);
    expect(overview.activeCascadesByStage).toEqual({
      house_dibs: 0,
      live_market: 0,
      attributed: 0,
    });
    expect(overview.averageHistoricalTurnaroundDays).toBeGreaterThan(0);
  });

  it("filters vacancy rows by city, house, search, and empty stage", async () => {
    const madridRows = await queryOpsRooms(prisma, { cityId: "cty_mad" }, SNAPSHOT_DATE);
    expect(madridRows.length).toBeGreaterThan(0);
    expect(madridRows.every((row) => row.cityId === "cty_mad")).toBe(true);

    const olavideRows = await queryOpsRooms(prisma, { houseId: "hse_022" }, SNAPSHOT_DATE);
    expect(olavideRows.length).toBeGreaterThan(0);
    expect(olavideRows.every((row) => row.houseName === "Olavide 12")).toBe(true);

    const searchRows = await queryOpsRooms(prisma, { search: "Olavide 12" }, SNAPSHOT_DATE);
    expect(searchRows.length).toBeGreaterThan(0);
    expect(searchRows.every((row) => row.houseName === "Olavide 12")).toBe(true);

    const emptyRows = await queryOpsRooms(prisma, { stage: "empty_now" }, SNAPSHOT_DATE);
    expect(emptyRows).toHaveLength(13);
    expect(emptyRows.every((row) => row.stage === "empty_now" && row.currentOccupant === null)).toBe(true);
  });

  it("returns operational metadata for each room row", async () => {
    const rows = await queryOpsRooms(prisma, { houseId: "hse_022" }, SNAPSHOT_DATE);
    expect(rows[0]).toMatchObject({
      roomId: expect.any(String),
      houseName: "Olavide 12",
      cityName: "Madrid",
      stage: expect.any(String),
      candidateCount: expect.any(Number),
      priorityClaimCount: expect.any(Number),
    });
  });

  it("keeps protected rent and room currencies separate across cities", async () => {
    const before = await queryOpsOverview();
    const additions: Record<string, number> = {};
    const ids: string[] = [];
    try {
      for (const [cityId, currency] of [["cty_mad", "EUR"], ["cty_lon", "GBP"], ["cty_nyc", "USD"]]) {
        const row = (await queryOpsRooms(prisma, { cityId }))[0];
        expect(row.currency).toBe(currency);
        additions[currency] = row.rent!;
        const id = `cascade_demo_fx_${currency}`;
        ids.push(id);
        await prisma.roomCascade.create({ data: {
          id, roomId: row.roomId, houseId: row.houseId, stage: "attributed", newLeaseId: "les_demo_fx",
        } });
      }
      const after = await queryOpsOverview();
      for (const [currency, amount] of Object.entries(additions)) {
        expect(after.estimatedMonthlyVacancySavedByCurrency[currency]).toBe((before.estimatedMonthlyVacancySavedByCurrency[currency] ?? 0) + amount);
      }
    } finally {
      await prisma.roomCascade.deleteMany({ where: { id: { in: ids } } });
    }
  });
});
