import { beforeEach, describe, expect, it, vi } from "vitest";

const queryOpsOverview = vi.fn();

vi.mock("@/lib/ops-queries", () => ({ queryOpsOverview }));

describe("GET /api/ops/overview", () => {
  beforeEach(() => {
    queryOpsOverview.mockReset();
    queryOpsOverview.mockResolvedValue({
      asOf: "2026-12-11T00:00:00.000Z",
      emptyRoomsNow: 13,
      expiringWithin90WithoutReplacement: 95,
      pendingHumanReviews: 0,
      estimatedMonthlyVacancySavedByCurrency: {},
      averageHistoricalTurnaroundDays: 16,
      activeCascadesByStage: { house_dibs: 0, live_market: 0, attributed: 0 },
    });
  });

  it("returns the portfolio overview payload", async () => {
    const { GET } = await import("./route");
    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.emptyRoomsNow).toBe(13);
    expect(body.activeCascadesByStage).toEqual({ house_dibs: 0, live_market: 0, attributed: 0 });
  });
});
