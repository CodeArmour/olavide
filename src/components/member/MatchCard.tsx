import React from "react";
import { ExpressTransferButton } from "./ExpressTransferButton";
import type { TransferEligibility } from "@/lib/eligibility";
import type { RetentionMatch } from "../../lib/notices";
export function MatchCard({
  match,
  index,
  highlight = false,
  memberId,
  eligibility,
  disabled,
  onComplete,
}: Readonly<{
  match: RetentionMatch;
  index: number;
  highlight?: boolean;
  memberId?: string;
  eligibility?: TransferEligibility;
  disabled?: boolean;
  onComplete?: () => Promise<void>;
}>) {
  return (
    <article
      className={`notice-match${highlight ? " notice-match--highlight" : ""}`}
    >
      <header>
        <span className="eyebrow">
          MATCH {String(index + 1).padStart(2, "0")}
        </span>
        <strong className="notice-match__score">
          {match.totalScore}
          <small>/100</small>
        </strong>
      </header>
      <h3>{match.houseName}</h3>
      <p>
        Room #{match.number} · {match.houseAtmosphere}
      </p>
      <p className="notice-match__rent">
        {new Intl.NumberFormat("en-GB", {
          style: "currency",
          currency: match.currency,
          maximumFractionDigits: 0,
        }).format(match.rent)}{" "}
        <small>/ month</small>
      </p>
      <p>Available {match.availableFrom}</p>
      <dl>
        {Object.entries(match.breakdown).map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value === null ? "Not used" : `${Math.round(value)}/100`}</dd>
          </div>
        ))}
      </dl>
      <p className="notice-match__reason">{match.aiReason}</p>
      <p>
        {match.distanceKm === null
          ? "No workplace provided"
          : `≈ ${match.distanceKm.toFixed(1)} km · straight-line estimate`}
      </p>
      <p>
        <strong>Shared interests:</strong>{" "}
        {match.sharedInterests.join(", ") || "Discover a new community"}
      </p>
      <p>
        <strong>Matching city clubs:</strong>{" "}
        {match.matchingClubs.join(", ") || "Explore city clubs"}
      </p>
      {memberId && onComplete && (
        <ExpressTransferButton
          memberId={memberId}
          roomId={match.roomId}
          eligibility={eligibility}
          disabled={disabled}
          onComplete={onComplete}
        />
      )}
    </article>
  );
}
