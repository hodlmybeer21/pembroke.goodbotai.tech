'use client';
import dynamic from 'next/dynamic';
import {useState,useMemo,useCallback,useRef} from 'react';
import records from '@/data/parcels.json';

export type Parcel = {id:string; address:string; source:string; lat:number; lon:number;
  assessment:number|null; history:{day:string; amount:number; flag:string}[]};
const parcels: Parcel[] = records;
const ParcelMap = dynamic(()=>import('./Map'),{ssr:false,loading:()=> <div className="h-72">Loading map…</div>});
const money = (n:number)=>'$'+n.toLocaleString('en-US');
const size = 12;
const clean = (s:string)=>s.toUpperCase().replace(/[^A-Z0-9]/g,'');

export default function Directory(){
  const [query,setQuery] = useState('');
  const [page,setPage] = useState(0);
  const [selected,setSelected] = useState<Parcel>();
  const panel = useRef<HTMLDivElement>(null);
  const rows = useMemo(()=>{
    const q = clean(query);
    if(!query.trim()) return parcels;
    if(!q) return [];
    return parcels.filter(r=>clean(r.address).includes(q)||clean(r.id).includes(q));
  },[query]);
  const choose = useCallback((row:Parcel)=>{
    setSelected(row);
    setPage(Math.floor(rows.indexOf(row)/size));
    requestAnimationFrame(()=>panel.current?.focus());
  },[rows]);
  function search(text:string){setQuery(text);setPage(0);setSelected(undefined);}
  return <section>
    <label className="block font-semibold" htmlFor="parcel-search">Address or parcel ID</label>
    <div className="flex gap-3 my-2">
      <input id="parcel-search" type="search" autoComplete="off" className="flex-1 min-w-0 rounded-lg border border-stone-400 p-3" value={query} placeholder="Street, number or map-lot ID" onChange={e=>search(e.target.value)}/>
      <button className="text-teal-800 font-semibold" onClick={()=>search('')}>Reset</button>
    </div>
    <p role="status" className="mb-3 text-sm">{rows.length ? `${rows.length.toLocaleString('en-US')} results · Select a dot or a record. Locations are approximate, not boundaries.` : 'No matches. Try a street name or parcel ID.'}</p>
    {rows.length>0 && <div className="grid md:grid-cols-2 gap-5 items-start">
      <div className="md:col-start-2 md:row-start-1">
        <ParcelMap rows={rows} selected={selected} choose={choose}/>
        <div ref={panel} tabIndex={-1} className="scroll-mt-24 mt-3 rounded-xl bg-teal-50 p-4">
          {selected ? <article>
            <h2 className="font-serif text-xl font-bold">{selected.address || 'Address unavailable'}</h2>
            <p className="text-sm">{selected.id} · Address: {selected.source}</p>
            <p className="my-3 font-semibold">{selected.assessment===null?'Assessment missing':`Historical assessment: ${money(selected.assessment)} · tax year unknown`}</p>
            <h3 className="font-semibold">Recorded transfers</h3>
            {!selected.history.length && <p>No transfers in this archive.</p>}
            {selected.history.map(e=><p className="border-t py-2 text-sm" key={e.day+':'+e.amount}>{e.day} · {money(e.amount)} · {e.flag==='Q'?'Qualified sale':e.flag==='U'?'Unqualified transfer':'Conflicting qualification'}</p>)}
          </article> : 'Select a parcel to see assessments and transfers.'}
        </div>
      </div>
      <div className="md:col-start-1 md:row-start-1">
        <div className="flex justify-between items-center text-sm">
          <button className="py-3 text-teal-800 disabled:opacity-40" disabled={!page} onClick={()=>setPage(page-1)}>Previous</button>
          <span>Page {page+1} of {Math.ceil(rows.length/size)}</span>
          <button className="py-3 text-teal-800 disabled:opacity-40" disabled={(page+1)*size>=rows.length} onClick={()=>setPage(page+1)}>Next</button>
        </div>
        {rows.slice(page*size,(page+1)*size).map(r=><button key={r.id} aria-pressed={selected===r} onClick={()=>choose(r)} className="block w-full text-left border-t p-3 hover:bg-stone-100 aria-pressed:bg-teal-100">
          <strong>{r.address || 'Address unavailable'}</strong>
          <span className="block text-sm text-stone-600">{r.id} · {r.assessment===null?'Assessment missing':'Historical assessment'}</span>
        </button>)}
      </div>
    </div>}
  </section>;
}
