"use client";

import React from "react";
import type { BlueprintRoom } from "../../lib/blueprint";
import { RoomTile } from "./RoomTile";

type FloorRowProps = {
  floor: number;
  rooms: BlueprintRoom[];
  onSelect?: (room: BlueprintRoom) => void;
};

export function FloorRow({ floor, rooms, onSelect }: Readonly<FloorRowProps>) {
  return (
    <section className="blueprint-floor" aria-labelledby={`floor-${floor}`}>
      <div className="blueprint-floor__label"><p className="eyebrow">LEVEL</p><h3 id={`floor-${floor}`}>Floor {floor}</h3><span>{rooms.length} rooms</span></div>
      <div className="blueprint-floor__rooms">{rooms.map((room) => <RoomTile key={room.id} room={room} onSelect={onSelect} />)}</div>
    </section>
  );
}
