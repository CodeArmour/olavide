import { haversineKm } from "./geocode";
import type { Coordinates } from "./house-coordinates";
export type NoticeReason =
  "too_expensive" | "house_or_roommate_issues" | "moving_city" | "other";
type Location = { cityId: string; houseId: string; rent: number };
export function eligibleForNotice(
  reason: NoticeReason,
  current: Location,
  room: Location,
  targetCityId?: string,
) {
  if (reason === "too_expensive")
    return room.cityId === current.cityId && room.rent < current.rent;
  if (reason === "house_or_roommate_issues")
    return room.cityId === current.cityId && room.houseId !== current.houseId;
  return (
    reason === "moving_city" &&
    room.cityId === targetCityId &&
    room.cityId !== current.cityId
  );
}
export function proximityScore(km: number) {
  return km <= 2 ? 100 : km <= 5 ? 82 : km <= 10 ? 55 : 22;
}
export type MatchCandidate = {
  budgetMin: number;
  budgetMax: number;
  moveinDate: string;
  desiredAtmosphere: string;
  interests: string[];
  workplace?: Coordinates;
};
export type MatchRoom = {
  rent: number;
  availableFrom: string;
  atmosphere: string;
  interests: string[];
  clubs: string[];
  coordinates: Coordinates;
};
export function scoreRoom(candidate: MatchCandidate, room: MatchRoom) {
  const normalize = (s: string) => s.toLowerCase().trim();
  const sharedInterests = candidate.interests.filter((i) =>
    room.interests.some((r) => normalize(r) === normalize(i)),
  );
  const matchingClubs = room.clubs.filter((c) =>
    candidate.interests.some((i) => normalize(c).includes(normalize(i))),
  );
  const budget = Math.max(
    0,
    100 - Math.max(0, room.rent - candidate.budgetMax) / 5,
  );
  const gap =
    Math.abs(
      Date.parse(candidate.moveinDate) - Date.parse(room.availableFrom),
    ) / 86400000;
  const dates = gap <= 7 ? 100 : gap <= 21 ? 78 : gap <= 45 ? 48 : 18;
  const desired = normalize(candidate.desiredAtmosphere),
    actual = normalize(room.atmosphere);
  const pairs = ["calm/cosy", "creative/lively", "professional/calm"];
  const atmosphere =
    desired === actual
      ? 100
      : pairs.some(
            (pair) =>
              pair.split("/").includes(desired) &&
              pair.split("/").includes(actual),
          )
        ? 60
        : 25;
  const overlap = candidate.interests.length
    ? (100 * sharedInterests.length) / candidate.interests.length
    : 50;
  const vibe =
    Math.round(
      Math.min(
        100,
        atmosphere * 0.5 + overlap * 0.5 + (matchingClubs.length ? 10 : 0),
      ) * 100,
    ) / 100;
  const distanceKm = candidate.workplace
    ? haversineKm(candidate.workplace, room.coordinates)
    : null;
  const proximity = distanceKm === null ? null : proximityScore(distanceKm);
  const totalScore = Math.round(
    proximity === null
      ? budget * 0.38 + dates * 0.31 + vibe * 0.31
      : budget * 0.3 + dates * 0.25 + vibe * 0.25 + proximity * 0.2,
  );
  return {
    totalScore,
    breakdown: { budget, dates, vibe, proximity },
    distanceKm: distanceKm === null ? null : Math.round(distanceKm * 100) / 100,
    sharedInterests,
    matchingClubs,
    houseAtmosphere: room.atmosphere,
    aiReason: `This ${room.atmosphere.toLowerCase()} house offers ${sharedInterests.length ? sharedInterests.join(", ") : "a new community to discover"}. ${distanceKm === null ? "Budget and move-in timing guide this match." : `Approximately ${distanceKm.toFixed(1)} km from your workplace hub.`}`,
  };
}
