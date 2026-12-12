import { beforeEach, describe, expect, it, vi } from "vitest";

const queryOpsRooms = vi.fn();
const findManyCities = vi.fn();
const findManyHouses = vi.fn();

vi.mock("@/lib/ops-queries", () => ({ queryOpsRooms }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    city: { findMany: findManyCities },
    house: { findMany: findManyHouses },
  },
}));

describe("GET /api/ops/rooms", () => {
  beforeEach(() => {
    queryOpsRooms.mockReset();
    queryOpsRooms.mockResolvedValue([{ roomId: "rom_1", stage: "empty_now" }]);
    findManyCities.mockResolvedValue([{ id: "cty_mad", name: "Madrid" }]);
    findManyHouses.mockResolvedValue([{ id: "hse_022", cityId: "cty_mad", name: "Olavide 12" }]);
  });

  it("passes supported query filters and returns options", async () => {
    const { GET } = await import("./route");
    const response = await GET(new Request("http://localhost/api/ops/rooms?cityId=cty_mad&stage=empty_now&search=Olavide"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(queryOpsRooms).toHaveBeenCalledWith(expect.anything(), {
      cityId: "cty_mad",
      houseId: undefined,
      stage: "empty_now",
      search: "Olavide",
    });
    expect(body).toEqual({
      rooms: [{ roomId: "rom_1", stage: "empty_now" }],
      options: {
        cities: [{ id: "cty_mad", name: "Madrid" }],
        houses: [{ id: "hse_022", cityId: "cty_mad", name: "Olavide 12" }],
      },
    });
  });
});
