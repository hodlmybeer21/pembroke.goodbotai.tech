"use client";

// components/PropertyValueTable.tsx — Sortable/filterable table of Pembroke
// home sales next to the town's assessed value.
//
// The table is the primary view on mobile (the map is the secondary one),
// and clicking a row pans the map to that property.

import { absolutePercent, bands, bucket } from "@/lib/property-comparison";
import { useCallback, useMemo, useRef, useState } from "react";
import { PropertyValueMap, type MapPin } from "./PropertyValueMap";
import type { PropertySale } from "@/lib/property-values";
import type { PropertyEstimate } from "@/lib/property-estimates";

interface Props {
  sales: PropertySale[];
  generatedAt: string;
  sourceUrl: string;
  /** Town tax rate per $1,000 of assessed value, for the bill estimate. */
  taxRate?: number;
  /** Comparable-sales estimates of today's value, keyed by address. */
  estimates?: Record<string, PropertyEstimate>;
}

type Filter = "all" | "below" | "near" | "above";
type SortKey = "date" | "price" | "assessed" | "estimate" | "pct";
type Scope = "market" | "all";

const money = (n: number) =>
  "$" + n.toLocaleString("en-US", { maximumFractionDigits: 0 });

function fmtDate(iso: string) {
  const [y, m, d] = iso.split("-");
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const mi = months[Number(m) - 1] ?? m;
  return `${mi} ${Number(d)}, ${y}`;
}

const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: "all", label: "All sales" },
  { key: "below", label: bands.below.label },
  { key: "near", label: bands.near.label },
  { key: "above", label: bands.above.label },
];

export function PropertyValueTable({ sales, generatedAt, sourceUrl, taxRate, estimates = {} }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const [scope, setScope] = useState<Scope>("market");
  const [sort, setSort] = useState<SortKey>("date");
  const [focus, setFocus] = useState<{ id: string } | null>(null);
  const mapSection = useRef<HTMLDivElement>(null);
  const [showMap, setShowMap] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  // Arm's-length sales are the meaningful comparison against an assessment.
  // Transfers are shown only when the resident explicitly asks for them.
  const scoped = useMemo(
    () => (scope === "market" ? sales.filter((s) => s.market_sale) : sales),
    [sales, scope]
  );

  const rows = useMemo(() => {
    let out = scoped.slice();
    if (filter !== "all") out = out.filter((s) => bucket(s.sale_price, s.assessed) === filter);
    const dir = sort === "date" ? -1 : 1;
    out.sort((a, b) => {
      switch (sort) {
        case "price":
          return (a.sale_price - b.sale_price) * dir;
        case "assessed":
          return (a.assessed - b.assessed) * dir;
        case "estimate": {
          const ea = estimates[(a.address ?? "").trim().toLowerCase()]?.estimate ?? 0;
          const eb = estimates[(b.address ?? "").trim().toLowerCase()]?.estimate ?? 0;
          return (ea - eb) * dir;
        }
        case "pct":
          return (a.sale_price / a.assessed - b.sale_price / b.assessed) * dir;
        default:
          return a.sale_date < b.sale_date ? -dir : a.sale_date > b.sale_date ? dir : 0;
      }
    });
    return out;
  }, [scoped, filter, sort, estimates]);

  const pins = useMemo<MapPin[]>(
    () =>
      rows.map((s) => ({
        id: s.cama,
        lat: s.lat,
        lon: s.lon,
        address: s.address ?? "Pembroke, NH",
        salePrice: s.sale_price,
        assessed: s.assessed,
        saleDate: fmtDate(s.sale_date),
      })),
    [rows]
  );

  const counts = useMemo(() => {
    let below = 0, near = 0, above = 0;
    for (const s of scoped) {
      const b = bucket(s.sale_price, s.assessed);
      if (b === "below") below++;
      else if (b === "near") near++;
      else above++;
    }
    return { below, near, above, all: scoped.length };
  }, [scoped]);

  const transferCount = useMemo(
    () => sales.filter((s) => !s.market_sale).length,
    [sales]
  );

  const selectRow = useCallback((id: string) => {
    setFocus({ id });
    setShowMap(true);
    requestAnimationFrame(() => mapSection.current?.scrollIntoView({ block: "center" }));
  }, []);

  const sortBtn = (key: SortKey, label: string, align: string = "text-right") => (
    <button
      type="button"
      onClick={() => setSort(key)}
      className={`inline-flex items-center gap-1 font-medium ${align} ${
        sort === key ? "text-stone-900" : "text-stone-500"
      } hover:text-stone-900`}
    >
      {label}
      <span className="text-[10px]" aria-hidden>
        {sort === key ? "▼" : "↕"}
      </span>
    </button>
  );

  return (
    <div>
      {/* Summary numbers */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Total sales in scope" value={String(counts.all)} />
        <Stat label={bands.above.label} value={String(counts.above)} tone="green" />
        <Stat label={bands.near.label} value={String(counts.near)} tone="amber" />
        <Stat label={bands.below.label} value={String(counts.below)} tone="red" />
      </div>
      <p className="mt-2 text-xs text-stone-500">
        {scope === "market"
          ? "Arm's-length sales only — the ones that reflect what the market will pay."
          : "Including family transfers, court sales, and foreclosures."}
      </p>

      {/* Filters */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => {
          const n =
            f.key === "all" ? counts.all : f.key === "below" ? counts.below : f.key === "near" ? counts.near : counts.above;
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`min-h-[40px] rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                active
                  ? "border-stone-900 bg-stone-900 text-white"
                  : "border-stone-300 bg-white text-stone-700 hover:border-stone-500"
              }`}
              aria-pressed={active}
            >
              {f.label}
              <span className={active ? "ml-1.5 opacity-70" : "ml-1.5 text-stone-400"}>{n}</span>
            </button>
          );
        })}
      </div>

      {/* Scope: market sales by default; transfers opt-in */}
      {transferCount > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-stone-500">Show</span>
          <button
            type="button"
            onClick={() => setScope("market")}
            className={`min-h-[36px] rounded-md border px-2.5 py-1 text-sm ${
              scope === "market"
                ? "border-stone-900 bg-stone-900 text-white"
                : "border-stone-300 bg-white text-stone-700"
            }`}
            aria-pressed={scope === "market"}
          >
            Market sales only
          </button>
          <button
            type="button"
            onClick={() => setScope("all")}
            className={`min-h-[36px] rounded-md border px-2.5 py-1 text-sm ${
              scope === "all"
                ? "border-stone-900 bg-stone-900 text-white"
                : "border-stone-300 bg-white text-stone-700"
            }`}
            aria-pressed={scope === "all"}
          >
            Include transfers ({transferCount})
          </button>
        </div>
      )}

      {/* Map toggle — on mobile the map sits under the list unless asked for */}
      <div className="mt-4 sm:hidden">
        <button
          type="button"
          onClick={() => setShowMap((v) => !v)}
          className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800"
        >
          {showMap ? "Hide map" : "Show map"}
        </button>
      </div>

      <div ref={mapSection} className={`mt-4 ${showMap ? "" : "hidden sm:block"}`}>
        <PropertyValueMap pins={pins} focus={focus} onSelect={selectRow} />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
          {Object.entries(bands).map(([key, band]) => <Legend key={key} {...band} />)}
        </div>
      </div>

      {/* Table */}
      <div className="mt-6 md:overflow-x-auto">
        <label className="mb-3 flex items-center gap-2 text-sm md:hidden">
          Sort by
          <select className="min-h-[44px] rounded border border-stone-300 bg-white px-2" value={sort} onChange={e => setSort(e.target.value as SortKey)}>
            <option value="date">Newest sale</option>
            <option value="price">Sale price</option>
            <option value="assessed">Town assessed</option>
            <option value="estimate">Est. value today</option>
            <option value="pct">Difference</option>
          </select>
        </label>
        <table className="block w-full md:table md:min-w-[780px] border-collapse text-sm">
          <thead className="hidden md:table-header-group">
            <tr className="border-b border-stone-300 text-left">
              <th className="py-2 pr-3 font-semibold text-stone-900">{sortBtn("date", "Sold", "text-left")}</th>
              <th className="py-2 pr-3 font-semibold text-stone-900">Address</th>
              <th className="py-2 pr-3 text-right font-semibold text-stone-900">{sortBtn("price", "Sale price")}</th>
              <th className="py-2 pr-3 text-right font-semibold text-stone-900">{sortBtn("assessed", "Town assessed")}</th>
              <th className="py-2 pr-3 text-right font-semibold text-stone-900">
                {sortBtn("estimate", "Est. value today")}
              </th>
              {taxRate ? (
                <th className="py-2 pr-3 text-right font-semibold text-stone-900">Est. tax bill</th>
              ) : null}
              <th className="py-2 text-right font-semibold text-stone-900">{sortBtn("pct", "Difference")}</th>
            </tr>
          </thead>
          <tbody className="block space-y-3 md:table-row-group md:space-y-0">
            {rows.map((s) => {
              const b = bucket(s.sale_price, s.assessed);
              const diff = s.sale_price - s.assessed;
              const sign = diff >= 0 ? "+" : "−";
              return (
                <tr
                  key={s.cama}
                  data-sale-card={s.cama}
                  onClick={() => selectRow(s.cama)}
                  className={`grid cursor-pointer grid-cols-2 gap-x-2 rounded-lg border border-stone-200 p-3 align-top md:table-row md:rounded-none md:border-0 md:border-b md:p-0 ${
                    focus?.id === s.cama ? "bg-amber-50" : "hover:bg-stone-50"
                  }`}
                >
                  <td className="col-span-2 pr-3 text-xs text-stone-600 md:whitespace-nowrap md:py-2 md:text-sm"><span className="md:hidden">Sold </span>{fmtDate(s.sale_date)}</td>
                  <td className="col-span-2 py-2 pr-3">
                    <div className="font-medium text-stone-900">{s.address ?? "—"}</div>
                    <div className="text-xs text-stone-500">
                      {[s.beds ? `${s.beds} bd` : null, s.baths ? `${s.baths} ba` : null, s.sqft ? `${Number(s.sqft).toLocaleString()} sqft` : null]
                        .filter(Boolean)
                        .join(" · ")}
                      {!s.market_sale && (
                        <span className="tag-pill ml-1.5 align-middle">transfer</span>
                      )}
                    </div>
                  </td>
                  <td className="py-2 font-medium text-stone-900 md:pr-3 md:text-right"><MobileLabel>Sale price</MobileLabel>{money(s.sale_price)}</td>
                  <td className="py-2 text-stone-700 md:pr-3 md:text-right"><MobileLabel>Town assessed</MobileLabel>{money(s.assessed)}</td>
                  {(() => {
                    const est = estimates[(s.address ?? "").trim().toLowerCase()];
                    if (!est) {
                      return (
                        <td className="py-2 md:pr-3 md:text-right">
                          <MobileLabel>Est. value today</MobileLabel>
                          <span className="text-xs text-stone-400">no estimate</span>
                        </td>
                      );
                    }
                    const isOpen = expanded === s.cama;
                    return (
                      <td className="py-2 md:pr-3 md:text-right">
                          <MobileLabel>Est. value today</MobileLabel>
                        <div className="font-medium text-stone-900">{money(est.estimate)}</div>
                        <div className="text-xs text-stone-500">
                          {money(est.low)}&ndash;{money(est.high)}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpanded(isOpen ? null : s.cama);
                          }}
                          className="mt-0.5 text-[11px] text-brand-700 underline"
                        >
                          {isOpen ? "hide" : "comps"}
                        </button>
                      </td>
                    );
                  })()}
                  {taxRate ? (
                    <td className="py-2 text-stone-600 md:whitespace-nowrap md:pr-3 md:text-right">
                      <MobileLabel>Est. tax bill</MobileLabel>
                      {money(Math.round((s.assessed / 1000) * taxRate))}
                      <span className="text-xs text-stone-400">/yr</span>
                    </td>
                  ) : null}
                  <td className="col-span-2 py-2 md:whitespace-nowrap md:text-right">
                    <MobileLabel>Difference</MobileLabel>
                    <span
                      className={`font-semibold ${
                        b === "below" ? "text-red-700" : b === "near" ? "text-amber-700" : "text-green-700"
                      }`}
                    >
                      {sign}
                      {money(Math.abs(diff))}
                    </span>
                    <span className="ml-1 text-xs text-stone-500">
                      ({sign}
                      {absolutePercent(diff, s.assessed)}%)
                    </span>
                    <button type="button" className="mt-2 block min-h-[44px] w-full rounded-md border border-stone-300 md:hidden">
                      View on map
                    </button>
                  </td>
                </tr>
              );
            })}
            {expanded
              ? rows
                  .filter((s) => s.cama === expanded)
                  .map((s) => {
                    const est = estimates[(s.address ?? "").trim().toLowerCase()];
                    if (!est) return null;
                    return (
                      <tr key={`comps-${s.cama}`} className="bg-stone-50">
                        <td colSpan={7} className="py-3 pr-3 text-xs text-stone-700">
                          <div className="font-medium text-stone-900">
                            How &ldquo;{money(est.estimate)}&rdquo; was estimated
                          </div>
                          <div className="mt-1">
                            The median of these {est.comps.length} recent arm&apos;s-length
                            sales in Pembroke, each adjusted to this home&apos;s
                            square footage:
                          </div>
                          <ul className="mt-1.5 space-y-0.5">
                            {est.comps.map((c, i) => (
                              <li key={i}>
                                <span className="font-medium">{c.address}</span>{" "}
                                &mdash; {money(c.price)}
                                {c.date ? ` on ${fmtDate(c.date)}` : ""}
                                {c.sqft ? `, ${c.sqft.toLocaleString()} sqft` : ""}
                                {c.miles !== null ? `, ${c.miles} mi away` : ""}
                              </li>
                            ))}
                          </ul>
                          <div className="mt-1.5 text-stone-500">
                            An estimate, not an appraisal. The comparable sales ranged
                            from {money(est.low)} to {money(est.high)}.
                          </div>
                        </td>
                      </tr>
                    );
                  })
              : null}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-stone-500">
                  No sales match that filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-stone-500">
        Assessment data and recorded sales from the{" "}
        <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">
          Town of Pembroke property database
        </a>
        , pulled {generatedAt}. Town assessment is a tax value set by the assessor — it is not an
        appraisal of today&apos;s market value, and it only resets when the town re-assesses.
        {" "}Sale prices are the prices recorded on the deed, and some are transfers between
        family members or court sales rather than open-market deals.{" "}
        <span className="font-medium text-stone-600">Est. value today</span> is an
        estimate built from comparable recent arm&apos;s-length sales &mdash; tap{" "}
        <span className="font-medium">comps</span> on any row to see which ones. It is not
        an appraisal and it is not a third-party automated valuation. This is for
        information, not as a valuation of any specific home.
      </p>
    </div>
  );
}

function MobileLabel({ children }: { children: string }) {
  return <span className="block text-xs font-normal text-stone-600 md:hidden">{children}</span>;
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "green" | "amber" | "red";
}) {
  const color =
    tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-700" : tone === "green" ? "text-green-700" : "text-stone-900";
  return (
    <div className="rounded-lg border border-stone-200 bg-white px-3 py-3">
      <div className={`font-serif text-2xl font-semibold ${color}`}>{value}</div>
      <div className="mt-0.5 text-xs leading-tight text-stone-500">{label}</div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}
