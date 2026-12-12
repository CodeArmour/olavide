import { describe, expect, it } from "vitest";
import { geocodeWorkplace, haversineKm } from "./geocode";
describe("offline geocoding", () => {
  it("uses Station F offline and caches a failed lookup", async () => {
    let calls = 0;
    const fetcher = async () => {
      calls++;
      throw new Error("offline");
    };
    const first = await geocodeWorkplace(
      "Station F, Paris",
      "cty_par",
      fetcher,
    );
    expect(first).toMatchObject({
      lat: 48.8345,
      lng: 2.3708,
      source: "offline_hub",
    });
    expect(
      await geocodeWorkplace("Station F, Paris", "cty_par", fetcher),
    ).toEqual(first);
    expect(calls).toBe(1);
    expect(haversineKm(first, first)).toBe(0);
  });
  it("rejects unknown cities instead of inventing coordinates", async () => {
    await expect(geocodeWorkplace("somewhere", "invalid")).rejects.toThrow(
      "Unknown city",
    );
  });
});
