export type Coordinates = { lat: number; lng: number };
export const CITY_HUBS: Record<string, Coordinates & { name: string }> = {
  cty_bru: { name: "Brussels", lat: 50.8503, lng: 4.3517 },
  cty_par: { name: "Paris", lat: 48.8566, lng: 2.3522 },
  cty_lon: { name: "London", lat: 51.5074, lng: -0.1278 },
  cty_nyc: { name: "New York", lat: 40.7128, lng: -74.006 },
  cty_mad: { name: "Madrid", lat: 40.4168, lng: -3.7038 },
  cty_mil: { name: "Milan", lat: 45.4642, lng: 9.19 },
};
// District approximations: supplied mock houses have no verified address coordinates.
export const HOUSE_COORDINATES: Record<string, Coordinates> =
  Object.fromEntries(
    [
      [50.846, 4.382],
      [50.855, 4.366],
      [50.825, 4.359],
      [50.827, 4.372],
      [50.825, 4.345],
      [50.837, 4.381],
      [50.83, 4.345],
      [50.852, 4.355],
      [48.873, 2.383],
      [48.879, 2.382],
      [48.853, 2.384],
      [48.865, 2.399],
      [48.865, 2.376],
      [51.49, -0.207],
      [51.43, -0.166],
      [51.548, -0.192],
      [40.684, -73.953],
      [40.668, -73.943],
      [40.805, -73.947],
      [40.66, -73.969],
      [40.451, -3.695],
      [40.433, -3.702],
      [45.467, 9.218],
      [45.453, 9.154],
    ].map(([lat, lng], i) => [
      `hse_${String(i + 1).padStart(3, "0")}`,
      { lat, lng },
    ]),
  );
export const WORKPLACE_HUBS: Record<string, Array<[string, number, number]>> = {
  cty_par: [
    ["station f", 48.8345, 2.3708],
    ["défense", 48.892, 2.236],
    ["république", 48.867, 2.363],
  ],
  cty_mad: [
    ["gran vía", 40.42, -3.705],
    ["azca", 40.451, -3.695],
    ["chamberí", 40.433, -3.702],
  ],
  cty_bru: [
    ["eu quarter", 50.842, 4.382],
    ["louise", 50.833, 4.356],
    ["midi", 50.836, 4.337],
  ],
  cty_lon: [
    ["canary wharf", 51.505, -0.023],
    ["soho", 51.514, -0.134],
  ],
  cty_nyc: [
    ["midtown", 40.754, -73.984],
    ["soho", 40.724, -74.0],
  ],
  cty_mil: [
    ["porta nuova", 45.483, 9.19],
    ["bocconi", 45.448, 9.189],
  ],
};
