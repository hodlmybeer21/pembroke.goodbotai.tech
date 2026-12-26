import type { Parcel } from './Directory';

export function factsFor<T extends {cama:string}>(parcel:Parcel, rows:Parcel[], sales:T[]) {
  if (!parcel.id || rows.filter(r => r.id === parcel.id).length !== 1) return;
  const matches = sales.filter(s => s.cama === parcel.id);
  return matches.length === 1 ? matches[0] : undefined;
}

export const start = '2024-09-29', end = '2026-09-28';

function distance(a:Parcel, b:Parcel) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat-a.lat)*rad/2)**2 + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
  return 2 * 3958.8 * Math.asin(Math.sqrt(h));
}

export function nearby(parcel:Parcel, rows:Parcel[]) {
  const seen = new Set([parcel.id]);
  const candidates = [];
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    const sale = row.history.filter(e => e.flag === 'Q' && e.amount > 0 && e.day >= start && e.day <= end)
      .sort((a,b) => b.day.localeCompare(a.day))[0];
    if (!sale) continue;
    const miles = distance(parcel,row);
    if (miles <= 2) {
      seen.add(row.id);
      candidates.push({row,sale,miles});
    }
  }
  return candidates.sort((a,b) => a.miles-b.miles || b.sale.day.localeCompare(a.sale.day)).slice(0,3);
}
