type EventRow = { date: string; time: string; all_day: boolean; title: string; url: string };

function offset(day: string, days: number) {
  const date = new Date(day + 'T12:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function minutes(time: string) {
  const parts = time.match(/^(\d+):(\d+)\s*(AM|PM)/i);
  return parts ? (+parts[1] % 12 + (/pm/i.test(time) ? 12 : 0)) * 60 + +parts[2] : -1;
}

export function residentWeek(events: EventRow[], now: Date) {
  const start = now.toLocaleDateString('sv-SE', { timeZone: 'America/New_York' });
  const end = offset(start, 6);
  const items: (EventRow & { through: string })[] = [];
  for (const row of events.filter(e => e.date >= start).sort((a, b) =>
    a.date.localeCompare(b.date) || minutes(a.time) - minutes(b.time))) {
    const run = row.all_day && items.find(e => e.all_day && e.title === row.title && offset(e.through, 1) === row.date);
    if (run) run.through = row.date;
    else if (row.date <= end) items.push({ ...row, through: row.date });
  }
  return { start, end, items };
}

type Parcel = { assessed: number; lat: number; lon: number };
type Sale = Parcel & { address: string | null; market_sale: boolean; sale_qualified: string | null; sale_date: string; sale_price: number };
export type Home = Omit<Parcel, 'assessed'> & {
  id?: string; source?: string; landUse?: string | null; assessed: number | null;
  address: string; sale?: { price: number; date: string } };

type InventoryRow = {
  id: string; address: string; source: string; landUse: string | null;
  lat: number; lon: number; assessment: number | null;
  history: { day: string; amount: number; flag: string }[];
};

export const salesStart = '2022-01-01';
export function parcelHomes(rows: InventoryRow[]): Home[] {
  return rows.map(({id,address,source,landUse,lat,lon,assessment,history}) => {
    const latest = history.filter(t => t.day >= salesStart && t.flag === 'Q' && t.amount > 0)
      .sort((a,b) => b.day.localeCompare(a.day))[0];
    return {id,address,source,landUse,lat,lon,assessed:assessment,
      ...(latest && {sale:{date:latest.day,price:latest.amount}})};
  });
}

const suffixes: Record<string, string> = {
  ROAD:'RD', STREET:'ST', DRIVE:'DR', AVENUE:'AVE', LANE:'LN', COURT:'CT',
  BOULEVARD:'BLVD', TERRACE:'TER', CIRCLE:'CIR', PLACE:'PL', HIGHWAY:'HWY',
};
const ordinals: Record<string,string> = {
  '1ST':'FIRST','2ND':'SECOND','3RD':'THIRD','4TH':'FOURTH','5TH':'FIFTH',
  '6TH':'SIXTH','7TH':'SEVENTH','8TH':'EIGHTH','9TH':'NINTH','10TH':'TENTH',
};
function key(address: string) {
  return address.toUpperCase().replace(/[.,]/g, ' ').trim().replace(/\s+/g, ' ')
    .replace(/ (PEMBROKE|SUNCOOK)( NH)?( 03275)?$/, '')
    .replace(/^(\d+(?:-\d+)?)(?=[A-Z]{2})/, '$1 ')
    .replace(/\b\d+(?:ST|ND|RD|TH)\b/g, s => ordinals[s] ?? s)
    .replace(/\b[A-Z]+$/, s => suffixes[s] ?? s);
}

export function publicHomes(sales: Sale[], listings: (Parcel & { parcel_address: string | null })[]) {
  const homes: Home[] = [];
  for (const { address, assessed, lat, lon, market_sale, sale_qualified, sale_price, sale_date } of sales) {
    if (!address || !(assessed > 0)) continue;
    const home: Home = { address, assessed, lat, lon };
    if (market_sale && sale_qualified === 'Q' && sale_price >= 10000) {
      home.sale = { price: sale_price, date: sale_date };
    }
    homes.push(home);
  }
  for (const { parcel_address: address, assessed, lat, lon } of listings) {
    if (address && assessed > 0 && !homes.some(h => key(h.address) === key(address))) {
      homes.push({ address, assessed, lat, lon });
    }
  }
  return homes;
}

export function matches(homes: Home[], input: string) {
  const id = input.trim().toUpperCase();
  if (!id) return [];
  const exact = homes.filter(h => h.id === id);
  if (exact.length) return exact;
  const target = key(input);
  return target ? homes.filter(h => h.address && key(h.address) === target) : [];
}

export function lookup(homes: Home[], input: string) {
  const found = matches(homes, input);
  return found.length === 1 ? found[0] : null;
}

export function neighbors(homes: Home[], selected: Home) {
  // Local planar approximation at the selected latitude, not driving distance.
  const longitudeScale = Math.cos(selected.lat * Math.PI / 180);
  return homes.flatMap(({ id, address, lat, lon, sale }) => {
    if (!sale || (id && selected.id ? id === selected.id : key(address) === key(selected.address))) return [];
    const miles = 69.1 * Math.hypot(lat - selected.lat, (lon - selected.lon) * longitudeScale);
    return miles <= 1 ? [{ id, address, miles, ...sale }] : [];
  }).sort((a,b) => a.miles - b.miles).slice(0, 3);
}

export function taxEstimate(assessed: number | null, history: Record<string, number>) {
  if (!assessed || assessed <= 0 || !Number.isFinite(assessed)) return null;
  const year = Object.keys(history).filter(y => /^\d{4}$/.test(y) && Number.isFinite(history[y]) && history[y] > 0).sort().pop();
  if (!year) return null;
  const rate = history[year];
  return { year, rate, annual: Math.round(assessed * Math.round(rate * 100) / 100000) };
}

type Motion = { topic: string; issue: string; url: string | null; date: string; committee: string; outcome: string; subject: string };
export type Decision = Omit<Motion, 'outcome' | 'subject'> & { streets: string[] };

import {streetKey,streetMatcher} from './street-identity.mjs';

export function householdDecisions(motions: Motion[], routes: { street: string }[]): Decision[] {
  // Longest first so “North Main Street” cannot also count for “Main Street”.
  const mentions=streetMatcher(routes.map(r=>r.street));
  return motions.flatMap(({ topic, issue, url, date, committee, outcome, subject }) => {
    if (!url || outcome !== 'passed') return [];
    const streets = [...mentions(subject)];
    if (!streets.length && (!['Budget and money','Zoning and land use','Roads and maintenance'].includes(topic) || issue === 'One-off business')) return [];
    return [{ topic, issue, url, date, committee, streets }];
  }).sort((a,b) => b.date.localeCompare(a.date));
}

export function relevant(decisions: Decision[], address: string) {
  const street = streetKey(key(address).replace(/^\d\S* /, ''));
  return decisions.map(d => ({ ...d, streetMatch: d.streets.includes(street) }))
    .filter(d => d.streetMatch || !d.streets.length)
    .sort((a,b) => Number(b.streetMatch) - Number(a.streetMatch)).slice(0, 2);
}
export function neighborhoodWeek(now: Date, day: string | null, calendar: { generated_at: string; other: EventRow[] }) {
  const week = residentWeek(calendar.other.filter(e => /closed|closure|holiday|rubbish|trash|recycling/i.test(e.title)), now);
  const weekdays = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const weekday = weekdays.indexOf(day ?? '');
  const today = new Date(week.start + 'T12:00Z').getUTCDay();
  const pickup = weekday < 0 ? null : offset(week.start, (weekday - today + 7) % 7);
  return {...week, pickup, stale: calendar.generated_at.slice(0,10) < offset(week.start,-7)};
}