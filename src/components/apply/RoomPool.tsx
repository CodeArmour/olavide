import type { RetentionMatch } from "../../lib/notices";
import { RoomMatchCard } from "./RoomMatchCard";
export function RoomPool({
  matches,
  locationSource,
  onSign,
}: Readonly<{
  matches: RetentionMatch[];
  locationSource?: string | null;
  onSign?: (match: RetentionMatch, trigger: HTMLButtonElement) => void;
}>) {
  return (
    <section className="apply-pool" aria-labelledby="pool-heading">
      <header>
        <p className="eyebrow">YOUR ROOM POOL</p>
        <h2 id="pool-heading">
          {matches.length
            ? "A curated selection specially made for you, with love"
            : "No suitable rooms right now."}
        </h2>
        <p>
          {matches.length
            ? "Ranked by budget, move-in timing, shared interests and house atmosphere. Adjust your preferences to compare."
            : "Try another city or move-in date. Rooms in a housemate priority window and rooms already reserved are excluded."}
        </p>
        <p>
          {locationSource === "city_hub"
            ? "Workplace not found: proximity uses the city centre."
            : locationSource === "saved_estimate"
              ? "Saved approximate location; this may use a city-centre fallback. House coordinates are district estimates."
              : locationSource
                ? "Distances use an approximate workplace location and house district points."
                : "No workplace given. Its scoring weight is shared across budget, dates and vibe."}
        </p>
      </header>
      <div className="notice-match-grid">
        {matches.map((match, index) => (
          <RoomMatchCard
            key={match.roomId}
            match={match}
            index={index}
            onSign={onSign}
          />
        ))}
      </div>
    </section>
  );
}
