"use client";

import React from "react";
import type { BlueprintRoom } from "../../lib/blueprint";

const statusLabels: Record<BlueprintRoom["status"], string> = {
  occupied: "Occupied",
  available_now: "Available now",
  available_soon: "Available soon",
  house_dibs: "House Dibs",
  live_market: "Live Market",
  attributed: "Attributed",
  off_market: "Off market",
};

type RoomTileProps = {
  room: BlueprintRoom;
  onSelect?: (room: BlueprintRoom) => void;
};

export function RoomTile({ room, onSelect }: Readonly<RoomTileProps>) {
  const isWatching = room.viewerClaim === "watching" || room.viewerClaim === "notified";
  const canClaim = isWatching || (room.status === "occupied" && room.currentOccupantMemberId !== null);
  const claimLabel = isWatching ? "Cancel priority claim" : "Join Priority Queue";
  const content = (
    <>
      <span className="blueprint-room__topline"><strong>#{room.number ?? "—"}</strong><span>{room.surface ?? "—"} m²</span></span>
      <span className="blueprint-room__category">{room.category ?? "Room"} · {room.bathroom ?? "bath unknown"}{room.hasBalcony ? " · balcony" : ""}</span>
      <span className="blueprint-room__rent">{room.rent === null ? "Rent pending" : `€${room.rent.toLocaleString("en-GB")}`} / month</span>
      <span className={`blueprint-room__status blueprint-room__status--${room.status}`}>{statusLabels[room.status]}</span>
      {room.currentOccupant && <span className="blueprint-room__occupant">{room.currentOccupant}</span>}
      {room.priorityClaimCount > 0 && <span className="blueprint-room__claims">{room.priorityClaimCount} watcher{room.priorityClaimCount === 1 ? "" : "s"}</span>}
      {room.viewerClaimPosition && <span className="blueprint-room__viewer-claim">You are #{room.viewerClaimPosition} in the priority queue if this room opens</span>}
      {canClaim && <span className="blueprint-room__action">{claimLabel}</span>}
    </>
  );

  if (canClaim && onSelect) {
    return <button className={`blueprint-room blueprint-room--interactive blueprint-room--${room.status}`} type="button" onClick={() => onSelect(room)} aria-label={`Room ${room.number ?? "unknown"}: ${claimLabel}`}>{content}</button>;
  }

  return <article className={`blueprint-room blueprint-room--${room.status}`}>{content}</article>;
}
