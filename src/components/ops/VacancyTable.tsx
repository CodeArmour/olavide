"use client";
import React, { useState } from "react";
import { CandidatePanel } from "./CandidatePanel";
import type { OpsRoomRow, VacancyStage } from "@/lib/ops-queries";

const stageLabels: Record<VacancyStage, string> = {
  house_dibs: "House Dibs",
  live_market: "Live Market",
  attributed: "Attributed",
  empty_now: "Empty now",
  expiring: "Expiring",
};

function availabilityLabel(row: OpsRoomRow) {
  if (row.stage === "empty_now") return "Ready now";
  if (row.countdownDays === null) return "Date pending";
  if (row.countdownDays === 0) return "Available today";
  return `In ${row.countdownDays}d`;
}

export function VacancyTable({
  rows,
  onFastForward,
  busyId,
}: Readonly<{
  rows: OpsRoomRow[];
  onFastForward?: (id: string) => void;
  busyId?: string | null;
}>) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <>
      <div className="ops-table-wrap">
        <table className="ops-table">
          <caption className="sr-only">
            Rooms that are empty or approaching availability
          </caption>
          <thead>
            <tr>
              <th scope="col">Room</th>
              <th scope="col">House</th>
              <th scope="col">Stage</th>
              <th scope="col">Availability</th>
              <th scope="col">Rent</th>
              <th scope="col">Candidates</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.roomId}>
                <th scope="row">
                  <span className="ops-room-id">#{row.roomNumber ?? "—"}</span>
                  <span className="ops-room-meta">
                    Floor {row.floor ?? "—"} · {row.category ?? "Room"}
                  </span>
                </th>
                <td>
                  <span className="ops-house-name">{row.houseName}</span>
                  <span className="ops-room-meta">
                    {row.cityName}
                    {row.district ? ` · ${row.district}` : ""}
                  </span>
                </td>
                <td>
                  <span className={`ops-stage ops-stage--${row.stage}`}>
                    {stageLabels[row.stage]}
                  </span>
                  {row.priorityClaimCount > 0 && (
                    <span className="ops-room-meta">
                      {row.priorityClaimCount} priority claim
                      {row.priorityClaimCount === 1 ? "" : "s"}
                    </span>
                  )}
                  {row.stage === "house_dibs" &&
                    row.cascadeId &&
                    onFastForward && (
                      <button
                        className="ops-action-button market-fast-forward"
                        disabled={Boolean(busyId)}
                        onClick={() => onFastForward(row.cascadeId!)}
                      >
                        {busyId === row.cascadeId
                          ? "Opening…"
                          : "Fast-forward 48h → Open Market"}
                      </button>
                    )}
                </td>
                <td>
                  <span className="ops-availability">
                    {availabilityLabel(row)}
                  </span>
                  <span className="ops-room-meta">
                    {row.availabilityDate ?? row.activeLeaseEnd ?? "No date"}
                  </span>
                </td>
                <td className="ops-table__number">
                  {row.rent === null ? "—" : row.currency === "Unknown"
                    ? `${row.rent.toLocaleString("en-GB")} (currency unknown)`
                    : new Intl.NumberFormat("en-GB", {
                        style: "currency", currency: row.currency, maximumFractionDigits: 0,
                      }).format(row.rent)}
                </td>
                <td className="ops-table__number">
                  <strong>{row.candidateCount}</strong>
                  <span className="ops-room-meta">tracked</span>
                  <button
                    className="ops-action-button"
                    disabled={Boolean(busyId)}
                    aria-expanded={expanded === row.roomId}
                    aria-controls={`candidates-${row.roomId}`}
                    aria-label={`View candidates for room ${row.roomNumber} at ${row.houseName}`}
                    onClick={() =>
                      setExpanded(expanded === row.roomId ? null : row.roomId)
                    }
                  >
                    {expanded === row.roomId
                      ? "Hide candidates"
                      : "View candidates"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {expanded && rows.some((row) => row.roomId === expanded) && (
        <div id={`candidates-${expanded}`}>
          <CandidatePanel key={expanded} roomId={expanded} />
        </div>
      )}
    </>
  );
}
