// Compare whole-dollar deed and assessment amounts before rounding for display.
export function bucket(price: number, assessed: number) {
  const delta = (price - assessed) * 10;
  return delta < -assessed ? "below" : delta > assessed ? "above" : "near";
}

export const bands = {
  below: { color: "#b91c1c", label: "More than 10% below assessment" },
  near: { color: "#b45309", label: "Within 10% of assessment" },
  above: { color: "#15803d", label: "More than 10% above assessment" },
};
export function saleRange(sales: { sale_date: string }[]) {
  if (!sales.length) return "No recorded sales";
  const dates = sales.map(s => s.sale_date).sort();
  const format = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
  return `${format.format(new Date(dates[0]))} – ${format.format(new Date(dates[dates.length - 1]))}`;
}
// Only add precision when rounding would disguise a threshold crossing.
export function absolutePercent(diff: number, assessed: number) {
  const pct = Math.abs(diff * 100 / assessed);
  let digits = 1;
  while (digits < 12 && pct !== 10 && Number(pct.toFixed(digits)) === 10) digits++;
  return pct.toFixed(digits);
}
interface SaleMap {
  stop(): void;
  invalidateSize(options: { animate: boolean }): void;
  getZoom(): number;
  setView(point: [number, number], zoom: number, options: { animate: boolean }): void;
}

// Leaflet must measure a previously hidden container before it computes popup auto-pan.
export function focusSale(map: SaleMap, marker: { openPopup(): void }, point: [number, number]) {
  map.stop();
  map.invalidateSize({ animate: false });
  map.setView(point, Math.max(map.getZoom(), 16), { animate: false });
  marker.openPopup();
}
