import type { RetentionMatch } from "../../lib/notices";
import { MatchCard } from "../member/MatchCard";
export function RoomMatchCard({
  match,
  index,
  onSign,
}: Readonly<{
  match: RetentionMatch;
  index: number;
  onSign?: (match: RetentionMatch, trigger: HTMLButtonElement) => void;
}>) {
  const isTopMatch = match.totalScore >= 90;
  const wrapperClass = [
    "room-match-card",
    match.isNewPush ? "new-push-room" : "",
    match.isNewPush && isTopMatch ? "room-match-card--highlight" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={wrapperClass}>
      {match.isNewPush && (
        <p className="new-push-badge">NEWLY FREED · NEW MATCH FOR YOU</p>
      )}
      <MatchCard match={match} index={index} highlight={isTopMatch} />
      {onSign && match.applicationId && (
        <button
          type="button"
          className="apply-primary room-sign-action"
          onClick={(event) => onSign(match, event.currentTarget)}
          aria-label={`Apply & Sign room ${match.number} at ${match.houseName}`}
        >
          Apply & Sign →
        </button>
      )}
    </div>
  );
}
