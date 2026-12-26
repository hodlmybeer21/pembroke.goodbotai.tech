"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import records from '../../data/development.json';
import { filterProjects, type Project } from './filter';

const dates = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const date = (iso: string) => dates.format(new Date(iso));
const days = records.flatMap(p => p.history.map(h => h.day)).sort();
const field = 'w-full rounded-xl border border-teal-900/20 bg-white p-3 text-base font-normal focus:ring-2 focus:ring-teal-600';

function ProjectMap({ pins }: { pins: Project[] }) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false;
    let map: import('leaflet').Map | undefined;
    setFailed(false);
    import('leaflet').then(L => {
      if (disposed || !host.current) return;
      map = L.map(host.current, { scrollWheelZoom: false });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).on('tileerror', () => { if (!disposed) setFailed(true); }).addTo(map);
      const bounds = L.latLngBounds([]);
      for (const p of pins) {
        const point = L.latLng(p.lat!, p.lon!);
        bounds.extend(point);
        const link = document.createElement('a');
        link.href = '#project-' + p.parcel;
        link.textContent = `${p.address} · ${p.title} →`;
        L.marker(point, { title: p.address, icon: L.divIcon({
          className: 'rounded-full bg-teal-800 border-4 border-white shadow-lg', iconSize: [28,28]
        }) }).addTo(map).bindPopup(link);
      }
      map.fitBounds(bounds, {padding: [36,36], maxZoom: 16});
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => { disposed = true; map?.remove(); };
  }, [pins]);
  return <section className="rounded-2xl border bg-white p-4 lg:sticky lg:top-24">
    <h2 className="font-semibold">Project map · {pins.length} mapped</h2>
    <p className="my-2 text-sm text-stone-600">Only exact address and lot matches. Pins mark approximate parcel locations, not building footprints.</p>
    <div ref={host} className="isolate h-56 rounded-xl bg-teal-50 lg:h-80" aria-label="Project map" />
    {failed && <p role="status">Map unavailable or incomplete. See the addresses below.</p>}
    {pins.map(p => <a className="block pt-3 text-sm font-semibold text-teal-800 underline" key={p.parcel} href={'#project-'+p.parcel}>{p.address} →</a>)}
  </section>;
}

export default function Development() {
  const [query, search] = useState('');
  const [street, setStreet] = useState('');
  const [status, setStatus] = useState('');
  const [hearings, setHearings] = useState(false);
  const results = useMemo(() => filterProjects(records, query, street, status, hearings), [query,street,status,hearings]);
  const pins = useMemo(() => results.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon)), [results]);
  return <div className="mx-auto max-w-6xl px-4 py-8 text-stone-900">
    <header className="rounded-3xl bg-teal-950 p-6 text-white sm:p-9">
      <p className="text-xs font-bold uppercase tracking-widest text-teal-200">Pembroke · Planning Board</p>
      <h1 className="my-3 font-serif text-3xl sm:text-5xl">Planning & construction</h1>
      <p className="max-w-2xl text-sm leading-6 text-teal-50">Selected records · {date(days[0])} – {date(days[days.length-1])}. This archive is not a live permit list. A notice or motion does not confirm an outcome or that construction started.</p>
    </header>
    <div className="mt-5 grid gap-3 text-sm font-medium sm:grid-cols-[2fr_1fr_1fr]">
      <label>Search projects<input className={field} type="search" placeholder="Address, case number or keyword" value={query} onChange={e=>search(e.target.value)} /></label>
      <label>Street<select className={field} value={street} onChange={e=>setStreet(e.target.value)}><option value="">All streets</option>{[...new Set(records.map(p=>p.street).filter(Boolean))].sort().map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Status<select className={field} value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{[...new Set(records.map(p=>p.status))].sort().map(x=><option key={x}>{x}</option>)}</select></label>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
      <label className="flex items-center gap-2"><input className="size-5 accent-teal-800" type="checkbox" checked={hearings} onChange={e=>setHearings(e.target.checked)} />With hearing notices</label>
      <button className="p-2 font-semibold text-teal-800 underline" onClick={()=>{search('');setStreet('');setStatus('');setHearings(false)}}>Clear filters</button>
    </div>
    <p role="status" className="mb-3 font-semibold">{results.length} of {records.length} projects · {pins.length} mapped</p>
    <div className="grid items-start gap-5 lg:grid-cols-[2fr_3fr]">
      {pins.length ? <ProjectMap pins={pins}/> : <p>{results.length ? 'No verified parcel locations for these results.' : 'No projects match. Try a shorter search or clear the filters.'}</p>}
      <div className="space-y-4">{results.map(p=><article key={p.title} id={p.parcel ? 'project-'+p.parcel : undefined} className="scroll-mt-24 rounded-2xl border bg-white p-5 target:ring-2 target:ring-teal-600">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-teal-900"><span className="rounded-full bg-teal-50 px-3 py-1">{p.status}</span><time dateTime={p.day}>{date(p.day)}</time></div>
        <h2 className="mt-3 text-xl font-semibold">{p.title}</h2>
        <p className="mt-1 text-sm text-stone-600">{p.address ? `${p.address} · Parcel ${p.parcel}` : 'Street not verified'}</p>
        <h3 className="mt-4 text-xs font-bold uppercase tracking-wider text-teal-800">Record history</h3>
        {p.history.map(h=><p key={h.day} className="mt-2 border-l-2 border-teal-200 pl-3 text-sm leading-6"><time dateTime={h.day} className="font-semibold">{date(h.day)}</time> · {h.note}</p>)}
        {p.hearing && <p className="mt-3 text-sm">Hearing notice · {date(p.day)}, 6:30 pm meeting at Town Hall. Hearing subject to completeness review.</p>}
        <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold text-teal-800"><a className="underline" href={p.url}>{p.hearing ? 'Town agenda' : 'Town minutes'} ↗</a>{p.hearing && <a className="underline" href={p.hearing}>Hearing notice ↗</a>}</div>
      </article>)}</div>
    </div>
  </div>;
}
