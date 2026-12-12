import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { KpiStrip } from "./KpiStrip";
import { VacancyTable } from "./VacancyTable";
import type { OpsRoomRow } from "../../lib/ops-queries";

it("displays protected rent as separate currency totals", () => {
  const markup = renderToStaticMarkup(<KpiStrip overview={{
    asOf: "2026-12-11", emptyRoomsNow: 13, expiringWithin90WithoutReplacement: 95,
    pendingHumanReviews: 0, averageHistoricalTurnaroundDays: 24.1,
    estimatedMonthlyVacancySavedByCurrency: { EUR: 100, GBP: 200, USD: 300 },
    activeCascadesByStage: { house_dibs: 0, live_market: 0, attributed: 3 },
  }} />);
  expect(markup).toContain("€100 · £200 · US$300");
  expect(markup).not.toContain("€600");
});

it("labels each room's rent with its city's currency", () => {
  const base: OpsRoomRow = {
    roomId: "rom_1", roomNumber: 1, floor: 1, category: "Room", rent: 100,
    cityId: "cty_lon", cityName: "London", currency: "GBP", houseId: "hse_1",
    houseName: "House", district: null, currentOccupant: null, activeLeaseEnd: null,
    availabilityDate: null, stage: "empty_now", countdownDays: 0, candidateCount: 0, priorityClaimCount: 0,
  };
  const markup = renderToStaticMarkup(<VacancyTable rows={[base, { ...base, roomId: "rom_2", currency: "USD" }]} />);
  expect(markup).toContain("£100");
  expect(markup).toContain("US$100");
  expect(markup).not.toContain("€100");
});
