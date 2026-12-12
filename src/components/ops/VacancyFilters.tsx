import type { VacancyStage } from "@/lib/ops-queries";

type FilterValue = "" | "house_dibs" | "live_market" | "attributed" | "empty_now" | "expiring";

export type VacancyFilterState = {
  cityId: string;
  houseId: string;
  stage: FilterValue;
  search: string;
};

type CityOption = { id: string; name: string | null };
type HouseOption = { id: string; cityId: string | null; name: string | null };

type VacancyFiltersProps = {
  value: VacancyFilterState;
  cities: CityOption[];
  houses: HouseOption[];
  onChange: (value: VacancyFilterState) => void;
  onReset: () => void;
};

const stageOptions: Array<{ value: FilterValue; label: string }> = [
  { value: "", label: "All pipeline stages" },
  { value: "empty_now", label: "Empty now" },
  { value: "expiring", label: "Expiring ≤90d" },
  { value: "house_dibs", label: "House Dibs" },
  { value: "live_market", label: "Live Market" },
  { value: "attributed", label: "Attributed" },
];

export function VacancyFilters({ value, cities, houses, onChange, onReset }: Readonly<VacancyFiltersProps>) {
  const availableHouses = value.cityId ? houses.filter((house) => house.cityId === value.cityId) : houses;
  const hasFilters = Boolean(value.cityId || value.houseId || value.stage || value.search);

  function update(partial: Partial<VacancyFilterState>) {
    onChange({ ...value, ...partial });
  }

  function handleCityChange(cityId: string) {
    update({ cityId, houseId: value.houseId && houses.some((house) => house.id === value.houseId && house.cityId === cityId) ? value.houseId : "" });
  }

  return (
    <form className="ops-filters" onSubmit={(event) => event.preventDefault()} aria-label="Filter vacancy list">
      <label className="ops-filter">
        <span>City</span>
        <select value={value.cityId} onChange={(event) => handleCityChange(event.target.value)}>
          <option value="">All cities</option>
          {cities.map((city) => <option key={city.id} value={city.id}>{city.name ?? city.id}</option>)}
        </select>
      </label>
      <label className="ops-filter">
        <span>House</span>
        <select value={value.houseId} onChange={(event) => update({ houseId: event.target.value })}>
          <option value="">All houses</option>
          {availableHouses.map((house) => <option key={house.id} value={house.id}>{house.name ?? house.id}</option>)}
        </select>
      </label>
      <label className="ops-filter">
        <span>Stage</span>
        <select value={value.stage} onChange={(event) => update({ stage: event.target.value as FilterValue })}>
          {stageOptions.map((stage) => <option key={stage.value} value={stage.value}>{stage.label}</option>)}
        </select>
      </label>
      <label className="ops-filter ops-filter--search">
        <span>Search room or house</span>
        <input value={value.search} onChange={(event) => update({ search: event.target.value })} placeholder="e.g. Olavide or #35" type="search" />
      </label>
      <button className="ops-filter-reset" type="button" onClick={onReset} disabled={!hasFilters}>Reset filters</button>
    </form>
  );
}

export type { VacancyStage };
