import type { Parcel } from './Directory';
import rows from '../../data/parcels.json';
import archive from '../../data/property-values.json';
import { factsFor, nearby, start, end } from './profile';
import s from './profile.module.css';

const date = new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'UTC'});
const day = (iso:string) => date.format(new Date(iso));
const money = (n:number) => '$'+n.toLocaleString('en-US');

export function ParcelDetails({parcel,choose}:{parcel:Parcel;choose:(row:Parcel)=>void}) {
  const facts = factsFor(parcel,rows,archive.sales);
  const neighbors = nearby(parcel,rows);
  const history = [...parcel.history].sort((a,b)=>b.day.localeCompare(a.day));
  const fields = facts && [
    ['Building size', Number(facts.sqft)>0 ? `${Number(facts.sqft).toLocaleString('en-US')} sq ft` : null],
    ['Year built',facts.year_built], ['Bedrooms',facts.beds], ['Baths',facts.baths],
    ['Acres',facts.acres], ['Zone',facts.zone], ['Recorded use',facts.use]
  ];
  return <article className={s.profile}>
    <header>
      <small>Parcel {parcel.id}</small>
      <h2>{parcel.address || 'Address unavailable'}</h2>
      {parcel.address && <p>Address · {parcel.source==='State' ? 'NH GRANIT / DRA, checked Dec 26, 2026' : 'Town archive, Dec 10, 2026'}</p>}
    </header>
    <section>
      <h3>Property record</h3>
      <p>Historical assessment</p>
      <strong className={s.amount}>{parcel.assessment == null ? 'Unavailable' : money(parcel.assessment)}</strong>
      {parcel.assessment != null && <p>Tax year unknown. Not a current valuation.</p>}
      {fields ? <dl>{fields.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value ?? 'Unknown'}</dd></div>)}</dl>
        : <p>No unique archive match for building or land details.</p>}
    </section>
    <section>
      <h3>Recorded transfers</h3>
      {!history.length && <p>No transfers in this partial archive.</p>}
      <ol>{history.map(e=><li key={`${e.day}:${e.amount}`}>
        <time dateTime={e.day}>{day(e.day)}</time><strong>{money(e.amount)}</strong>
        <small className={e.flag==='Conflict'?s.warning:undefined}>{e.flag==='Q'?'Qualified sale (Q)':e.flag==='U'?'Unqualified transfer (U)':e.flag==='Conflict'?'Conflicting flags (Q/U) · qualification unresolved':'Qualification unknown'}</small>
      </li>)}</ol>
    </section>
    <section>
      <h3>Nearby sales</h3>
      <p>Up to three nearest parcels, not comparable sales. Latest positive qualified sale per parcel within 2 miles, {day(start)} – {day(end)}. Straight-line distances are approximate.</p>
      {!neighbors.length && <p>No nearby sales in this period.</p>}
      {neighbors.map(({row,sale,miles})=><button key={row.id} type="button" onClick={()=>choose(row)}>
        <b>{row.address || row.id} <span aria-hidden="true">→</span></b>
        <strong>{money(sale.amount)}</strong>
        <small>{day(sale.day)} · {miles<0.01 ? 'under 0.01' : miles.toFixed(2)} mi</small>
      </button>)}
    </section>
    <footer>Property facts and transfers · Pembroke AxisGIS archive, {day(archive.generated_at)}. Partial records through {day(end)}.</footer>
  </article>;
}
