import type { RetentionMatch } from "../../lib/notices";
import { MatchCard } from "../member/MatchCard";
export function RoomMatchCard({
  match,
  index,
}: Readonly<{ match: RetentionMatch; index: number }>) {
  return (
    <div className={match.isNewPush ? "new-push-room" : undefined}>
      {match.isNewPush && (
        <p className="new-push-badge">NEWLY FREED · NEW MATCH FOR YOU</p>
      )}
      <MatchCard match={match} index={index} />
    </div>
  );
}
