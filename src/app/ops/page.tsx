"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { KpiStrip } from "@/components/ops/KpiStrip";
import {
  VacancyFilters,
  type VacancyFilterState,
} from "@/components/ops/VacancyFilters";
import { VacancyTable } from "@/components/ops/VacancyTable";
import type { OpsOverview, OpsRoomRow } from "@/lib/ops-queries";
import { usePersona } from "@/lib/persona-context";

type CityOption = { id: string; name: string | null };
type HouseOption = { id: string; cityId: string | null; name: string | null };

const initialFilters: VacancyFilterState = {
  cityId: "",
  houseId: "",
  stage: "",
  search: "",
};

function queryString(filters: VacancyFilterState) {
  const params = new URLSearchParams();
  if (filters.cityId) params.set("cityId", filters.cityId);
  if (filters.houseId) params.set("houseId", filters.houseId);
  if (filters.stage) params.set("stage", filters.stage);
  if (filters.search.trim()) params.set("search", filters.search.trim());
  return params.toString();
}

function ErrorPanel({ onRetry }: Readonly<{ onRetry: () => void }>) {
  return (
    <div className="ops-state ops-state--error" role="alert">
      <p className="ops-state__eyebrow">DATA CONNECTION</p>
      <h2>Operations data is unavailable.</h2>
      <p>
        Check that the mock MySQL service is running, then try again. No vacancy
        data was changed.
      </p>
      <button className="ops-action-button" type="button" onClick={onRetry}>
        Retry query
      </button>
    </div>
  );
}

export default function OpsPage() {
  const { selectedPersona, isLoading } = usePersona();
  const router = useRouter();
  const destination = selectedPersona.kind === "newcomer" ? "/apply" : "/member";

  useEffect(() => {
    if (!isLoading && selectedPersona.kind !== "ops") {
      router.replace(destination);
    }
  }, [destination, isLoading, router, selectedPersona.kind]);

  // Restore the saved demo persona before mounting any portfolio queries.
  // Switching away from Ops unmounts its workspace immediately, even at /ops.
  if (isLoading || selectedPersona.kind !== "ops") {
    return <p role="status">Opening your workspace…</p>;
  }
  return <OpsWorkspace />;
}

function OpsWorkspace() {
  const [overview, setOverview] = useState<OpsOverview | null>(null);
  const [rooms, setRooms] = useState<OpsRoomRow[]>([]);
  const [cities, setCities] = useState<CityOption[]>([]);
  const [houses, setHouses] = useState<HouseOption[]>([]);
  const [filters, setFilters] = useState(initialFilters);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [overviewError, setOverviewError] = useState(false);
  const [roomsError, setRoomsError] = useState(false);
  const [busyCascade, setBusyCascade] = useState<string | null>(null);
  const [cascadeMessage, setCascadeMessage] = useState("");
  const [cascadeError, setCascadeError] = useState("");

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(false);
    try {
      const response = await fetch("/api/ops/overview", { cache: "no-store" });
      if (!response.ok) throw new Error("overview unavailable");
      setOverview((await response.json()) as OpsOverview);
    } catch {
      setOverviewError(true);
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const loadRooms = useCallback(
    async (nextFilters: VacancyFilterState, signal?: AbortSignal) => {
      setRoomsLoading(true);
      setRoomsError(false);
      try {
        const query = queryString(nextFilters);
        const response = await fetch(
          `/api/ops/rooms${query ? `?${query}` : ""}`,
          { cache: "no-store", signal },
        );
        if (!response.ok) throw new Error("rooms unavailable");
        const payload = (await response.json()) as {
          rooms: OpsRoomRow[];
          options: { cities: CityOption[]; houses: HouseOption[] };
        };
        setRooms(payload.rooms);
        setCities(payload.options.cities);
        setHouses(payload.options.houses);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
        setRoomsError(true);
      } finally {
        if (!signal?.aborted) setRoomsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const controller = new AbortController();
    void loadRooms(filters, controller.signal);
    return () => controller.abort();
  }, [filters, loadRooms]);

  const formattedAsOf = useMemo(() => {
    if (!overview) return "";
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(overview.asOf));
  }, [overview]);

  function resetFilters() {
    setFilters(initialFilters);
  }

  async function fastForward(cascadeId: string) {
    setBusyCascade(cascadeId);
    setCascadeMessage("");
    setCascadeError("");
    try {
      const response = await fetch(
        `/api/ops/cascades/${encodeURIComponent(cascadeId)}/fast-forward`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setCascadeMessage(
        `Room opened to the Live Market. ${data.pushed} newcomer notification${data.pushed === 1 ? "" : "s"} sent.`,
      );
      await Promise.all([loadRooms(filters), loadOverview()]);
      window.dispatchEvent(new Event("notifications-changed"));
    } catch (e) {
      setCascadeError(e instanceof Error ? e.message : "Unable to open room.");
    } finally {
      setBusyCascade(null);
    }
  }

  return (
    <section className="ops-page">
      <header className="ops-page-header">
        <div>
          <p className="eyebrow">OPS COMMAND / PORTFOLIO</p>
          <h1>Operations overview</h1>
          <p className="ops-page-header__lede">
            See which rooms need a resident next, where the vacancy risk is
            building, and how quickly the portfolio is moving.
          </p>
        </div>
        <div className="ops-page-header__meta">
          <span className="ops-live-mark">
            <span aria-hidden="true" /> Live mock data
          </span>
          <span>
            {formattedAsOf ? `Snapshot ${formattedAsOf}` : "Loading snapshot"}
          </span>
        </div>
      </header>

      <a className="notice-entry" href="/transfers"><span>Transfer requests needing an employee decision</span><strong>Open Human Review Queue →</strong></a>

      {overviewLoading && (
        <div className="ops-loading" role="status">
          Loading portfolio KPIs…
        </div>
      )}
      {overviewError && <ErrorPanel onRetry={() => void loadOverview()} />}
      {overview && !overviewError && <KpiStrip overview={overview} />}

      <section className="ops-workspace" aria-labelledby="vacancy-heading">
        <div className="ops-section-header">
          <div>
            <p className="eyebrow">VACANCY PIPELINE</p>
            <h2 id="vacancy-heading">Rooms needing attribution</h2>
            <p>
              Empty now or approaching availability within the next 90 days.
              Open room candidates to compare housemate priority, internal transfers and newcomer matches.
            </p>
          </div>
          <div className="ops-room-count" aria-live="polite">
            <strong>{roomsLoading ? "—" : rooms.length}</strong>
            <span>rooms in view</span>
          </div>
        </div>

        <VacancyFilters
          value={filters}
          cities={cities}
          houses={houses}
          onChange={setFilters}
          onReset={resetFilters}
        />
        {roomsLoading && (
          <div className="ops-loading" role="status">
            Loading vacancy rows…
          </div>
        )}
        {roomsError && <ErrorPanel onRetry={() => void loadRooms(filters)} />}
        {!roomsLoading && !roomsError && rooms.length === 0 && (
          <div className="ops-state ops-state--empty">
            <p className="ops-state__eyebrow">NO MATCHES</p>
            <h2>No rooms match these filters.</h2>
            <p>
              Reset the filters to see every empty or soon-to-be-empty room in
              the portfolio.
            </p>
            <button
              className="ops-action-button"
              type="button"
              onClick={resetFilters}
            >
              Reset filters
            </button>
          </div>
        )}
        {cascadeMessage && <p role="status">{cascadeMessage}</p>}
        {cascadeError && <p role="alert">{cascadeError}</p>}
        {!roomsLoading && !roomsError && rooms.length > 0 && (
          <VacancyTable
            rows={rooms}
            onFastForward={(id) => void fastForward(id)}
            busyId={busyCascade}
          />
        )}
      </section>
    </section>
  );
}
