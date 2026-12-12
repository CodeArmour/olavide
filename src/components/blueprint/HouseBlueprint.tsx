"use client";

import React, { useRef, useState } from "react";

import type { BlueprintRoom, HouseBlueprint as HouseBlueprintData } from "../../lib/blueprint";
import { FloorRow } from "./FloorRow";
import { PriorityClaimDialog } from "../member/PriorityClaimDialog";

type HouseBlueprintProps = {
  blueprint: HouseBlueprintData;
  memberId?: string;
  onChanged?: () => void | Promise<void>;
};

export function HouseBlueprint({ blueprint, memberId, onChanged }: Readonly<HouseBlueprintProps>) {
  const [selectedRoom, setSelectedRoom] = useState<BlueprintRoom | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  function openRoom(room: BlueprintRoom) {
    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelectedRoom(room);
  }

  function closeDialog() {
    setSelectedRoom(null);
    requestAnimationFrame(() => {
      if (triggerRef.current?.isConnected) triggerRef.current.focus();
    });
  }

  async function completeClaim() {
    closeDialog();
    await onChanged?.();
  }

  return (
    <div className="blueprint-layout">
      <div className="blueprint-main">
        <div className="blueprint-main__intro"><div><p className="eyebrow">FLOOR-BY-FLOOR BLUEPRINT</p><h2>{blueprint.house.name}</h2><p>{blueprint.house.district ?? "Cohabs house"} · {blueprint.chemistry.atmosphere} atmosphere</p></div><span className="blueprint-main__hint">Select an occupied room to join its priority queue.</span></div>
        <div className="blueprint-legend" aria-label="Blueprint status legend"><span><i className="blueprint-legend__swatch blueprint-legend__swatch--occupied" />Occupied</span><span><i className="blueprint-legend__swatch blueprint-legend__swatch--soon" />Available soon</span><span><i className="blueprint-legend__swatch blueprint-legend__swatch--dibs" />House Dibs</span></div>
        <div className="blueprint-floors">{blueprint.floors.map((floor) => <FloorRow key={floor.floor} floor={floor.floor} rooms={floor.rooms} onSelect={openRoom} />)}</div>
      </div>
      <aside className="blueprint-chemistry" aria-labelledby="chemistry-title">
        <p className="eyebrow">HOUSE CHEMISTRY DNA</p>
        <h2 id="chemistry-title">{blueprint.chemistry.atmosphere}</h2>
        <p className="blueprint-chemistry__lede">The social texture of this house, distilled from current residents and city clubs.</p>
        <dl className="blueprint-chemistry__stats"><div><dt>Nationalities</dt><dd>{blueprint.chemistry.nationalityCount}</dd></div><div><dt>Ambassadors</dt><dd>{blueprint.chemistry.ambassadorCount}</dd></div></dl>
        <div className="blueprint-chemistry__block"><p className="eyebrow">TOP INTERESTS</p><ul>{blueprint.chemistry.topInterests.map((interest) => <li key={interest}>{interest}</li>)}</ul></div>
        <div className="blueprint-chemistry__block"><p className="eyebrow">CITY CLUBS</p><ul>{blueprint.chemistry.clubs.map((club) => <li key={club.id}><span>{club.name}</span><small>{club.memberCount} members</small></li>)}</ul></div>
      </aside>
      {selectedRoom && <PriorityClaimDialog room={selectedRoom} memberId={memberId} onClose={closeDialog} onComplete={() => void completeClaim()} />}
    </div>
  );
}
