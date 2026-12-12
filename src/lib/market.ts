import { prisma } from "./prisma";
import { promoteExpiredCascades } from "./cascade";

export type MarketRoom = {
  roomId: string;
  cascadeId: string | null;
  houseId: string;
  houseName: string;
  cityId: string;
  cityName: string;
  number: number | null;
  rent: number;
  charges: number;
  deposit: number;
  currency: string;
  availableFrom: string;
  stage: "live_market";
};

export async function getMarketRooms(cityId?: string) {
  await promoteExpiredCascades();
  const [cities, houses, rooms, leases, cascades] = await Promise.all([
    prisma.city.findMany({ orderBy: { name: "asc" } }),
    prisma.house.findMany({ where: cityId ? { cityId } : {} }),
    prisma.room.findMany({
      where: { OR: [{ isOffMarket: false }, { isOffMarket: null }] },
    }),
    prisma.lease.findMany({ where: { status: { in: ["active", "signed"] } } }),
    prisma.roomCascade.findMany({
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    }),
  ]);
  const market: MarketRoom[] = [];
  for (const room of rooms) {
    const house = houses.find((h) => h.id === room.houseId);
    const city = cities.find((c) => c.id === house?.cityId);
    if (!house || !city || room.rent === null) continue;
    if (leases.some((l) => l.roomId === room.id && l.status === "signed"))
      continue;
    const cascade = cascades.find((c) => c.roomId === room.id);
    if (cascade && cascade.stage !== "live_market") continue;
    const available = cascade?.availableFrom ?? room.availabilityDate;
    // Occupied rooms need a published departure date. A lease end alone does
    // not make an occupied room available to another member.
    if (
      !available &&
      leases.some((l) => l.roomId === room.id && l.status === "active")
    )
      continue;
    market.push({
      roomId: room.id,
      cascadeId: cascade?.id ?? null,
      houseId: house.id,
      houseName: house.name ?? house.id,
      cityId: city.id,
      cityName: city.name ?? city.id,
      number: room.number,
      rent: Number(room.rent),
      charges: Number(house.monthlyCharges ?? 0),
      deposit: Number(room.deposit ?? 0),
      currency: city.currency ?? "EUR",
      availableFrom: (available ?? new Date()).toISOString().slice(0, 10),
      stage: "live_market",
    });
  }
  market.sort(
    (a, b) =>
      a.availableFrom.localeCompare(b.availableFrom) ||
      a.houseName.localeCompare(b.houseName) ||
      (a.number ?? 0) - (b.number ?? 0),
  );
  return { rooms: market, cities };
}
