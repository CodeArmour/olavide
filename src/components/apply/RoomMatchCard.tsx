import type { RetentionMatch } from "../../lib/notices";
import { MatchCard } from "../member/MatchCard";
export function RoomMatchCard({
  match,
  index,
}: Readonly<{ match: RetentionMatch; index: number }>) {
  return <MatchCard match={match} index={index} />;
}
