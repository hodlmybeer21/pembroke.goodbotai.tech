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
export type Home = Parcel & { address: string; sale?: { price: number; date: string } };

const suffixes: Record<string, string> = {
  ROAD:'RD', STREET:'ST', DRIVE:'DR', AVENUE:'AVE', LANE:'LN', COURT:'CT',
  BOULEVARD:'BLVD', TERRACE:'TER', CIRCLE:'CIR', PLACE:'PL', HIGHWAY:'HWY',
};
function key(address: string) {
  return address.toUpperCase().replace(/[.,]/g, ' ').trim().replace(/\s+/g, ' ')
    .replace(/ (PEMBROKE|SUNCOOK)( NH)?( 03275)?$/, '')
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

export function lookup(homes: Home[], input: string) {
  const target = key(input);
  const matches = homes.filter(home => key(home.address) === target);
  return matches.length === 1 ? matches[0] : null;
}

export function neighbors(homes: Home[], selected: Home) {
  // Local planar approximation at the selected latitude, not driving distance.
  const longitudeScale = Math.cos(selected.lat * Math.PI / 180);
  return homes.flatMap(({ address, lat, lon, sale }) => {
    if (!sale || key(address) === key(selected.address)) return [];
    const miles = 69.1 * Math.hypot(lat - selected.lat, (lon - selected.lon) * longitudeScale);
    return miles <= 1 ? [{ address, miles, ...sale }] : [];
  }).sort((a,b) => a.miles - b.miles).slice(0, 3);
}

export function taxEstimate(assessed: number, history: Record<string, number>) {
  const year = Object.keys(history).filter(y => /^\d{4}$/.test(y) && history[y] > 0).sort().pop();
  if (!year) return null;
  const rate = history[year];
  return { year, rate, annual: Math.round(assessed * rate / 1000) };
}

type Motion = { topic: string; issue: string; url: string | null; date: string; committee: string; outcome: string; subject: string };
export type Decision = Omit<Motion, 'outcome' | 'subject'> & { streets: string[] };

export function householdDecisions(motions: Motion[], routes: { street: string }[]): Decision[] {
  return motions.flatMap(({ topic, issue, url, date, committee, outcome, subject }) => {
    if (!url || outcome !== 'passed') return [];
    const words = ` ${subject.toUpperCase().replace(/[^A-Z0-9]+/g, ' ')} `;
    const streets = routes.filter(({ street }) => words.includes(` ${street.toUpperCase()} `)).map(r => key(r.street));
    if (!streets.length && (!['Budget and money','Zoning and land use','Roads and maintenance'].includes(topic) || issue === 'One-off business')) return [];
    return [{ topic, issue, url, date, committee, streets }];
  }).sort((a,b) => b.date.localeCompare(a.date));
}

export function relevant(decisions: Decision[], address: string) {
  const street = key(address).replace(/^\d\S* /, '');
  return decisions.map(d => ({ ...d, streetMatch: d.streets.includes(street) }))
    .filter(d => d.streetMatch || !d.streets.length)
    .sort((a,b) => Number(b.streetMatch) - Number(a.streetMatch)).slice(0, 2);
}
