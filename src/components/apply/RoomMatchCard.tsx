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
  return (
    <div className={match.isNewPush ? "new-push-room" : undefined}>
      {match.isNewPush && (
        <p className="new-push-badge">NEWLY FREED · NEW MATCH FOR YOU</p>
      )}
      <MatchCard match={match} index={index} />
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
