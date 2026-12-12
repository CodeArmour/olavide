import React from "react";
import type { OpsOverview } from "@/lib/ops-queries";

type Metric = {
  label: string;
  value: string;
  detail: string;
  emphasis?: boolean;
};

export function KpiStrip({ overview }: Readonly<{ overview: OpsOverview }>) {
  const metrics: Metric[] = [
    {
      label: "Empty rooms now",
      value: String(overview.emptyRoomsNow),
      detail: "No active lease on the room",
    },
    {
      label: "Expiring ≤90d",
      value: String(overview.expiringWithin90WithoutReplacement),
      detail: "Without a signed replacement",
    },
    {
      label: "Human reviews",
      value: String(overview.pendingHumanReviews),
      detail: "Write-ups and call gates",
    },
    {
      label: "Vacancy saved",
      value: Object.entries(overview.estimatedMonthlyVacancySavedByCurrency)
        .map(([currency, amount]) => currency === "Unknown"
          ? `${amount.toLocaleString("en-GB")} (currency unknown)`
          : new Intl.NumberFormat("en-GB", {
              style: "currency", currency, maximumFractionDigits: 0,
            }).format(amount))
        .join(" · ") || "No attributions",
      detail: "Monthly rent protected by attribution",
      emphasis: true,
    },
    {
      label: "Turnaround gap",
      value: `${overview.averageHistoricalTurnaroundDays}d`,
      detail: "Average historical room gap",
    },
  ];

  return (
    <section className="ops-kpi-strip" aria-label="Portfolio key performance indicators">
      {metrics.map((metric) => (
        <div className={`ops-kpi${metric.emphasis ? " ops-kpi--emphasis" : ""}`} key={metric.label}>
          <p className="ops-kpi__label">{metric.label}</p>
          <p className="ops-kpi__value">{metric.value}</p>
          <p className="ops-kpi__detail">{metric.detail}</p>
        </div>
      ))}
    </section>
  );
}
