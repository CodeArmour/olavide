import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

import type { HouseBlueprint } from "../../src/lib/blueprint";
import { HouseBlueprint as HouseBlueprintView } from "../../src/components/blueprint/HouseBlueprint";
import { RoomTile } from "../../src/components/blueprint/RoomTile";

const blueprint: HouseBlueprint = {
  house: { id: "hse_022", name: "Olavide 12", district: "Chamberí", cityId: "cty_mad" },
  chemistry: {
    atmosphere: "Lively",
    topInterests: ["Cinema", "Yoga"],
    nationalityCount: 9,
    ambassadorCount: 1,
    clubs: [{ id: "club_1", name: "Film Club", category: "Culture", memberCount: 6 }],
  },
  floors: [
    {
      floor: 5,
      rooms: [{
        id: "rom_0490", number: 35, floor: 5, category: "affinityPlus", surface: 10, rent: 1300,
        bathroom: "private", hasBalcony: false, status: "occupied", currentOccupant: "Ines García",
        currentOccupantMemberId: "usr_01598", leaseEnd: null, availabilityDate: null, activeCascade: null,
        priorityClaimCount: 0, viewerClaim: null, viewerClaimPosition: null,
      }],
    },
    {
      floor: 3,
      rooms: [{
        id: "rom_0473", number: 18, floor: 3, category: "essential", surface: 19, rent: 880,
        bathroom: "shared", hasBalcony: false, status: "occupied", currentOccupant: "Chiara Dubois",
        currentOccupantMemberId: "usr_01553", leaseEnd: null, availabilityDate: null, activeCascade: null,
        priorityClaimCount: 0, viewerClaim: "watching", viewerClaimPosition: 1,
      }],
    },
  ],
};

describe("priority claim member blueprint", () => {
  it("keeps cancellation accessible for a notified watcher after House Dibs opens", () => {
    const room = { ...blueprint.floors[0].rooms[0], status: "house_dibs" as const, viewerClaim: "notified" as const, viewerClaimPosition: 1 };
    const markup = renderToStaticMarkup(createElement(RoomTile, { room, onSelect: () => undefined }));
    expect(markup).toContain("<button");
    expect(markup).toContain("Cancel priority claim");
  });
  it("renders floor context, queue actions, and privacy-safe occupied rooms", () => {
    const markup = renderToStaticMarkup(createElement(HouseBlueprintView, { blueprint }));

    expect(markup).toContain("Olavide 12");
    expect(markup).toContain("Floor 5");
    expect(markup).toContain("Floor 3");
    expect(markup).toContain("Join Priority Queue");
    expect(markup).toContain("You are #1 in the priority queue");
    expect(markup).not.toContain("2027-01-10");
  });
});
