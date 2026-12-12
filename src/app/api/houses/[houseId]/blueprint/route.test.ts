import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /api/houses/[houseId]/blueprint", () => {
  it("returns the floor grid and chemistry for a viewer", async () => {
    const response = await GET(
      new Request("http://localhost/api/houses/hse_022/blueprint?memberId=usr_01553"),
      { params: Promise.resolve({ houseId: "hse_022" }) },
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.house.name).toBe("Olavide 12");
    expect(body.floors[0].floor).toBe(5);
    expect(body.chemistry.atmosphere).toBe("Lively");
    expect(body.floors.flatMap((floor: { rooms: Array<{ number: number; leaseEnd: string | null }> }) => floor.rooms).find((room: { number: number; leaseEnd: string | null }) => room.number === 35)?.leaseEnd).toBeNull();
  });
});
