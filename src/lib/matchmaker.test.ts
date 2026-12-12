import { describe, expect, it } from "vitest";
import { scoreRoom, eligibleForNotice } from "./matchmaker";

const candidate = {
  budgetMin: 700,
  budgetMax: 1000,
  moveinDate: "2027-01-10",
  desiredAtmosphere: "Creative",
  interests: ["Art"],
};
const room = {
  rent: 1000,
  availableFrom: "2027-01-10",
  atmosphere: "Creative",
  interests: ["Art"],
  clubs: ["Art Club"],
  coordinates: { lat: 48.8, lng: 2.3 },
};
describe("transparent room scoring", () => {
  it.each([
    [1000, 100],
    [1050, 90],
    [1250, 50],
    [1600, 0],
  ])("scores rent %s as %s", (rent, budget) => {
    expect(scoreRoom(candidate, { ...room, rent }).breakdown.budget).toBe(
      budget,
    );
  });
  it.each([
    ["2027-01-17", 100],
    ["2027-01-18", 78],
    ["2027-01-31", 78],
    ["2027-02-01", 48],
    ["2027-02-24", 48],
    ["2027-02-25", 18],
  ])("scores date %s as %s", (availableFrom, dates) => {
    expect(
      scoreRoom(candidate, { ...room, availableFrom }).breakdown.dates,
    ).toBe(dates);
  });
  it("redistributes weights without workplace and returns shared context", () => {
    expect(scoreRoom(candidate, room)).toMatchObject({
      totalScore: 100,
      distanceKm: null,
      sharedInterests: ["Art"],
      matchingClubs: ["Art Club"],
    });
    expect(
      scoreRoom(candidate, {
        ...room,
        atmosphere: "Professional",
        interests: [],
        clubs: [],
      }).breakdown.vibe,
    ).toBe(12.5);
  });
  it.each([
    [0, 100],
    [2, 100],
    [2.01, 82],
    [5, 82],
    [5.01, 55],
    [10, 55],
    [10.01, 22],
  ])("scores proximity %s as %s", async (km, expected) => {
    const { proximityScore } = await import("./matchmaker");
    expect(proximityScore(km)).toBe(expected);
  });
  it("enforces all explicit reason restrictions", () => {
    const current = { cityId: "cty_mad", houseId: "hse_022", rent: 1300 };
    const other = { cityId: "cty_mad", houseId: "hse_021", rent: 900 };
    expect(eligibleForNotice("too_expensive", current, other)).toBe(true);
    expect(
      eligibleForNotice("too_expensive", current, { ...other, rent: 1300 }),
    ).toBe(false);
    expect(
      eligibleForNotice("house_or_roommate_issues", current, {
        ...other,
        houseId: "hse_022",
      }),
    ).toBe(false);
    expect(eligibleForNotice("house_or_roommate_issues", current, other)).toBe(
      true,
    );
    expect(
      eligibleForNotice(
        "moving_city",
        current,
        { ...other, cityId: "cty_par" },
        "cty_par",
      ),
    ).toBe(true);
    expect(eligibleForNotice("moving_city", current, other, "cty_par")).toBe(
      false,
    );
    expect(eligibleForNotice("other", current, other)).toBe(false);
  });
});
