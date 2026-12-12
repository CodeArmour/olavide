import {
  CITY_HUBS,
  WORKPLACE_HUBS,
  type Coordinates,
} from "./house-coordinates";
export type GeocodeResult = Coordinates & {
  source: "nominatim" | "offline_hub" | "city_hub";
};
const cache = new Map<string, Promise<GeocodeResult>>();
let lastRequest = 0;
let queue: Promise<unknown> = Promise.resolve();
export function haversineKm(a: Coordinates, b: Coordinates) {
  const rad = (n: number) => (n * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) *
      Math.cos(rad(b.lat)) *
      Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export async function geocodeWorkplace(
  address: string,
  cityId: string,
  fetcher?: typeof fetch,
): Promise<GeocodeResult> {
  const city = CITY_HUBS[cityId];
  if (!city) throw new Error("Unknown city");
  const key = `${cityId}:${address.trim().toLowerCase()}`;
  const existing = cache.get(key);
  if (existing) return existing;
  const task = async (): Promise<GeocodeResult> => {
    // Explicit online opt-in keeps the demo usable offline. Public Nominatim is
    // serialized, cached, and limited to one request/sec per demo process.
    if (fetcher || process.env.GEOCODE_ONLINE === "true") {
      try {
        const request = queue.then(async () => {
          await new Promise((resolve) =>
            setTimeout(resolve, Math.max(0, 1000 - (Date.now() - lastRequest))),
          );
          lastRequest = Date.now();
          const base =
            process.env.GEOCODE_URL ??
            "https://nominatim.openstreetmap.org/search";
          const url = new URL(base);
          url.search = new URLSearchParams({
            format: "json",
            limit: "1",
            q: `${address}, ${city.name}`,
          }).toString();
          const response = await (fetcher ?? fetch)(url, {
            headers: {
              "User-Agent":
                "CohabsCascade-Hackathon/1.0 (https://github.com/CodeArmour/olavide)",
            },
            signal: AbortSignal.timeout(2500),
          });
          if (!response.ok) throw new Error("Geocoder unavailable");
          const data = (await response.json()) as Array<{
            lat: string;
            lon: string;
          }>;
          const lat = Number(data[0]?.lat),
            lng = Number(data[0]?.lon);
          if (
            !Number.isFinite(lat) ||
            !Number.isFinite(lng) ||
            Math.abs(lat) > 90 ||
            Math.abs(lng) > 180
          )
            throw new Error("No location");
          return { lat, lng, source: "nominatim" as const };
        });
        queue = request.catch(() => undefined);
        return await request;
      } catch {
        /* Offline hubs keep matching independent of venue Wi-Fi. */
      }
    }
    const hub = WORKPLACE_HUBS[cityId]?.find(([name]) =>
      address.toLowerCase().includes(name),
    );
    return hub
      ? { lat: hub[1], lng: hub[2], source: "offline_hub" }
      : { lat: city.lat, lng: city.lng, source: "city_hub" };
  };
  const result = task();
  cache.set(key, result);
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return result;
}
