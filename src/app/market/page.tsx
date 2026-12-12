"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePersona } from "@/lib/persona-context";
import { ExpressTransferButton } from "@/components/member/ExpressTransferButton";
import {
  TransferEligibilityPanel,
  useMemberTransferState,
} from "@/components/member/TransferEligibilityPanel";
import type { MarketRoom } from "@/lib/market";

export default function MarketPage() {
  const { selectedPersona } = usePersona();
  const transfer = useMemberTransferState(
    selectedPersona.kind === "member" ? selectedPersona.memberId : null,
  );
  const [cityId, setCityId] = useState("");
  const [rooms, setRooms] = useState<MarketRoom[]>([]);
  const [cities, setCities] = useState<{ id: string; name: string | null }[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void fetch(
      `/api/market/rooms${cityId ? `?cityId=${encodeURIComponent(cityId)}` : ""}`,
      { cache: "no-store", signal: controller.signal },
    )
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setRooms(data.rooms);
        setCities(data.cities);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : "Unable to load rooms.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [cityId, refresh]);
  return (
    <section className="member-page">
      <header className="member-page-header">
        <div>
          <p className="eyebrow">OPEN TO MEMBERS AND NEWCOMERS</p>
          <h1>Live Market</h1>
          <p>
            Browse homes as soon as housemate priority ends. Availability is
            shared and the first signed lease wins.
          </p>
        </div>
      </header>
      {selectedPersona.kind === "member" && (
        <TransferEligibilityPanel data={transfer.data} error={transfer.error} />
      )}
      <div className="market-toolbar">
        <label>
          City
          <select value={cityId} onChange={(e) => setCityId(e.target.value)}>
            <option value="">All cities</option>
            {cities.map((city) => (
              <option key={city.id} value={city.id}>
                {city.name}
              </option>
            ))}
          </select>
        </label>
        <button
          className="ops-action-button"
          disabled={loading}
          onClick={() => setRefresh((n) => n + 1)}
        >
          Refresh rooms
        </button>
      </div>
      {loading && <p role="status">Loading available homes…</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && !rooms.length && (
        <p>
          No rooms in this city are open right now. Try another city or refresh
          later.
        </p>
      )}
      {!loading && !error && (
        <div className="notice-match-grid">
          {rooms.map((room) => (
            <article
              className="notice-match"
              key={`${selectedPersona.id}-${room.roomId}`}
            >
              <p className="eyebrow">LIVE MARKET · {room.cityName}</p>
              <h2>{room.houseName}</h2>
              <p>Room #{room.number}</p>
              <p className="notice-match__rent">
                {new Intl.NumberFormat("en-GB", {
                  style: "currency",
                  currency: room.currency,
                  maximumFractionDigits: 0,
                }).format(room.rent)}{" "}
                <small>/ month</small>
              </p>
              <p>
                Charges {room.charges} {room.currency} · Deposit {room.deposit}{" "}
                {room.currency}
              </p>
              <p>Available {room.availableFrom}</p>
              {selectedPersona.kind === "newcomer" ? (
                <Link className="ops-action-button" href="/apply">
                  View in your matched pool
                </Link>
              ) : selectedPersona.kind === "member" ? (
                <ExpressTransferButton
                  memberId={selectedPersona.memberId}
                  roomId={room.roomId}
                  eligibility={transfer.data?.eligibility}
                  disabled={
                    !transfer.data || Boolean(transfer.data.signedLease)
                  }
                  onComplete={async () => {
                    await transfer.reload();
                    setRefresh((n) => n + 1);
                  }}
                />
              ) : (
                <p>
                  Choose a current resident or newcomer persona to continue.
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
