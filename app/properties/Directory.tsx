'use client';
import dynamic from 'next/dynamic';
import {useState,useMemo,useCallback,useRef,useLayoutEffect,useEffect} from 'react';
import {readSaved,writeSaved} from './saved-properties';
import records from '@/data/parcels.json';
import {ParcelDetails} from './ParcelDetails';
import s from './Atlas.module.css';

export type Parcel = {id:string; address:string; landUse:string|null; source:string; lat:number; lon:number;
  assessment:number|null; history:{day:string; amount:number; flag:string}[]};
const parcels: Parcel[] = records;
const byId=new Map(parcels.map(p=>[p.id,p]));
const ParcelMap = dynamic(()=>import('./Map'),{ssr:false,loading:()=> <div className="h-72">Loading map…</div>});
const money = (n:number)=>'$'+n.toLocaleString('en-US');
const size = 12;
const aliases:Record<string,string> = {
  ROAD:'RD', STREET:'ST', AVENUE:'AVE', DRIVE:'DR', LANE:'LN', COURT:'CT',
  CIRCLE:'CIR', TERRACE:'TER', PLACE:'PL', BOULEVARD:'BLVD', HIGHWAY:'HWY',
  TRAIL:'TRL', MEADOWS:'MDWS', EXTENSION:'EXT', PARKWAY:'PKWY', NORTH:'NO', SOUTH:'SO',
  FIRST:'1ST', SECOND:'2ND', THIRD:'3RD', FOURTH:'4TH', FIFTH:'5TH', SIXTH:'6TH', SEVENTH:'7TH'
};
const compact = (text:string)=>text.toUpperCase().replace(/[^A-Z0-9]/g,'');
const normalize = (text:string)=>text.toUpperCase().replace(/[^A-Z0-9-]+/g,' ').trim()
  .split(' ').map(word=>aliases[word]??word).join(' ');
const index = new Map(parcels.map(p=>[p.id,{
  address:normalize(p.address), id:compact(p.id),
  sale:p.history.filter(e=>e.flag==='Q' && e.amount>0).sort((a,b)=>b.day.localeCompare(a.day))[0]
}]));
const last = (p:Parcel)=>index.get(p.id)?.sale;
const collator = new Intl.Collator('en-US',{numeric:true});
function matches(p:Parcel,q:string,id:string){
  const item=index.get(p.id)!;
  if(item.id===id) return true;
  if(/^\d+(ST|ND|RD|TH)(?: |$)/.test(q)) return (' '+item.address).includes(' '+q);
  if(/^\d/.test(q)){
    if(/^\d{3}-\d{4}(?:-|$)/.test(q) && item.id.startsWith(id)) return true;
    const [number,...street]=q.split(' ');
    const [house,...rest]=item.address.split(' ');
    if(number===house) return compact(rest.join(' ')).startsWith(compact(street.join(' ')));
    const joined=q.match(/^(\d+)([A-Z].*)$/);
    return !!joined && joined[1]===house && compact(rest.join(' ')).startsWith(compact(normalize(joined[2])));
  }
  return item.id.includes(id) || item.address.includes(q) || compact(item.address).includes(compact(q));
}

export default function Directory(){
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState('all');
  const [sort,setSort]=useState('address');
  const [page,setPage]=useState(0);
  const [map,setMap]=useState(false);
  const [saved,setSaved]=useState<Parcel[]>([]);
  const [selection,setSelection]=useState<{parcel:Parcel}>();
  const selected=selection?.parcel;
  const [ids,setIds]=useState<string[]|null>([]);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    function refresh(){setIds(readSaved());setFailed(false)}
    refresh();
    window.addEventListener('storage',refresh);
    return ()=>window.removeEventListener('storage',refresh);
  },[]);
  function updateSaved(next:string[]){
    const ok=writeSaved(()=>window.localStorage,next);
    setFailed(!ok);
    if(ok) setIds(next);
  }
  function toggleSaved(id:string){
    if(ids) updateSaved(ids.includes(id)?ids.filter(value=>value!==id):[id,...ids]);
  }
  const isSaved=!!selected && ids?.includes(selected.id);
  const saveError=failed?'Change not saved. Check browser storage permissions and available space.':
    ids===null?'Cannot read saved properties. Check browser permissions or clear the saved list.':'';
  const panel=useRef<HTMLDivElement>(null);
  const start=useRef<HTMLDivElement>(null);
  const ordered=useMemo(()=>[...parcels].sort((a,b)=>{
    const missing=Number(!a.address.trim())-Number(!b.address.trim());
    if(missing) return missing;
    if(sort==='recent') return (last(b)?.day??'').localeCompare(last(a)?.day??'');
    if(sort==='price') return (last(b)?.amount??0)-(last(a)?.amount??0);
    if(sort==='assessment') return (b.assessment??-1)-(a.assessment??-1);
    if(sort==='id') return collator.compare(a.id,b.id);
    return collator.compare(a.address,b.address)||collator.compare(a.id,b.id);
  }),[sort]);
  const rows=useMemo(()=>{
    const q=normalize(query), id=compact(query);
    return ordered.filter(p=>{
      if(query.trim() && (!id || !matches(p,q,id))) return false;
      switch(filter){
        case 'qualified': return !!last(p);
        case 'assessed': return p.assessment!==null;
        case 'missing': return p.assessment===null;
        case 'address': return !p.address;
        case 'transfers': return !p.history.length;
        default: return true;
      }
    });
  },[ordered,query,filter]);
  const choose=useCallback((row:Parcel)=>{
    let pool=rows;
    let position=pool.findIndex(p=>p.id===row.id);
    if(position<0){
      pool=ordered;
      position=pool.findIndex(p=>p.id===row.id);
      if(position<0) return;
      setQuery(''); setFilter('all');
    }
    setPage(Math.floor(position/size));
    setSelection({parcel:pool[position]});
  },[rows,ordered]);
  useLayoutEffect(()=>{
    if(selection){
      panel.current?.focus({preventScroll:true});
      panel.current?.scrollIntoView({block:'start'});
    }
  },[selection]);
  function restart(){setPage(0);setSelection(undefined)}
  function reset(){restart();setQuery('');setFilter('all');setSort('address')}
  function move(next:number){
    setSelection(undefined);setPage(next);
    requestAnimationFrame(()=>{start.current?.focus();start.current?.scrollIntoView()});
  }
  function compare(p:Parcel){
    const added=saved.includes(p);
    return <button className={s.add} aria-label={`${added?'Remove':'Compare'} ${p.address||p.id}`} aria-pressed={added}
      disabled={!added && saved.length>=3} onClick={()=>setSaved(added?saved.filter(x=>x!==p):[...saved,p])}>
      {added?'✓ Added':'+ Compare'}</button>;
  }
  const paging=<div className={s.paging}>
    <button disabled={!page} onClick={()=>move(page-1)}>Previous</button>
    Page {page+1} of {Math.ceil(rows.length/size)}
    <button disabled={(page+1)*size>=rows.length} onClick={()=>move(page+1)}>Next</button>
  </div>;
  return <section aria-label="Parcel explorer">
    <nav aria-label="Related town information" className={`${s.bar} ${s.note}`}>
      <a className="py-3 underline underline-offset-4" href="/money">Town money →</a>
      <a className="py-3 underline underline-offset-4" href="/development">Development →</a>
    </nav>
    <details className={s.list}>
      <summary className="cursor-pointer px-4 py-3 font-semibold text-[#0c6058]">
        Saved properties · {ids?.length??'Unavailable'}
      </summary>
      <div className="px-4 pb-3">
        <p className={s.note}>Open a record and choose Save property to keep its ID in this browser only. Anyone using this browser can see your list.</p>
        {!!ids?.length && <>
          <p className={s.note}>Opening a property outside your results clears the search and record filter.</p>
          <ul className="mt-2 max-h-72 divide-y overflow-auto">
            {ids.map(id=>{
              const record=byId.get(id);
              return <li key={id} className={s.bar}>
                <button className="min-w-0 flex-1 text-left [overflow-wrap:anywhere]" disabled={!record}
                  aria-current={selected?.id===id} onClick={()=>record && choose(record)}>
                  {record?(record.address||'No verified address'):'Record unavailable'}
                  <small className="block font-normal">{id}</small>
                </button>
                <button aria-label={`Remove ${id} from saved properties`} onClick={()=>toggleSaved(id)}>Remove</button>
              </li>;
            })}
          </ul>
        </>}
        {ids?.length!==0 && <button className={s.add} onClick={()=>{
          if(window.confirm('Clear all saved properties from this browser?')) updateSaved([]);
        }}>Clear all saved</button>}
        {saveError && <p role="alert">{saveError}</p>}
      </div>
    </details>
    <div className={s.controls}>
      <label htmlFor="parcel-search">Address or parcel ID
        <input id="parcel-search" type="search" autoComplete="off" spellCheck={false} value={query}
          placeholder="Street, number or map-lot ID" onChange={e=>{restart();setQuery(e.target.value)}}/>
      </label>
      <label>Records<select value={filter} onChange={e=>{restart();setFilter(e.target.value)}}>
        <option value="all">All records</option><option value="qualified">Qualified sale</option>
        <option value="assessed">Has assessment</option><option value="missing">No assessment</option>
        <option value="address">No address</option><option value="transfers">No transfers</option>
      </select></label>
      <label>Sort by<select value={sort} onChange={e=>{restart();setSort(e.target.value)}}>
        <option value="address">Address</option><option value="id">Parcel ID</option>
        <option value="recent">Newest Q sale</option><option value="price">Highest last Q sale</option>
        <option value="assessment">Highest assessment</option>
      </select></label>
      <button onClick={reset}>Reset</button>
    </div>
    {saved.length>0 && <aside className={s.tray}>
      <div className={s.bar}><strong>Compare · {saved.length} of 3</strong><button onClick={()=>setSaved([])}>Clear all</button></div>
      <div className={s.scroll} tabIndex={0}><table aria-label="Parcel comparison"><thead><tr>{saved.map(p=><th key={p.id} scope="col">
        <button aria-label={`Open ${p.id}`} onClick={()=>choose(p)}>{p.address||'Address unavailable'}<small>{p.id}</small></button>
      </th>)}</tr></thead><tbody>
        <tr>{saved.map(p=><td key={p.id}><small>Last qualified sale</small>{last(p)?money(last(p)!.amount):'None recorded'}<small>{last(p)?.day}</small></td>)}</tr>
        <tr>{saved.map(p=><td key={p.id}><small>State land use</small>{p.landUse||'Not listed'}</td>)}</tr>
        <tr>{saved.map(p=><td key={p.id}><small>Historical assessment</small>{p.assessment===null?'Missing':money(p.assessment)}</td>)}</tr>
        <tr>{saved.map(p=><td key={p.id}><button aria-label={`Remove ${p.id} from comparison`} onClick={()=>setSaved(saved.filter(x=>x!==p))}>Remove</button></td>)}</tr>
      </tbody></table></div>
      <small>Tax year unknown. Only qualified (Q) sales above $0 are shown.</small>
    </aside>}
    <div className={s.bar} ref={start} tabIndex={-1}>
      <strong role="status">{rows.length?`${rows.length.toLocaleString('en-US')} results`:'No matches'}</strong>
      <div className={s.toggle}><button aria-pressed={!map} onClick={()=>setMap(false)}>List</button><button aria-pressed={map} onClick={()=>setMap(true)}>Map</button></div>
    </div>
    {!rows.length ? <p>Try a street name or parcel ID, or reset the filters.</p> : <>
      {map && <div className={s.map}>
        <p>Select a dot. Locations are approximate, not boundaries. OpenStreetMap receives your IP address and requests for tiles in the viewed area, not your search text.</p>
        <ParcelMap rows={rows} selected={selection?.parcel} selectionEvent={selection} choose={choose}/>
      </div>}
      {selected && <div className={s.panel} ref={panel} aria-label="Selected parcel" role="region" tabIndex={-1}>
        <div className={s.bar}>{compare(selected)}<button onClick={()=>move(page)}>Close record ×</button></div>
        <div className={`${s.bar} ${s.note}`}>
          <button className={s.add} disabled={ids===null} aria-pressed={!!isSaved}
            onClick={()=>toggleSaved(selected.id)}>{isSaved?'✓ Remove from saved':'Save property'}</button>
          <small>Optional · Save the parcel ID in this browser only.</small>
        </div>
        {saveError && <p role="alert">{saveError}</p>}
        <ParcelDetails parcel={selected} choose={choose}/>
      </div>}
      {!map && <>
        <p className={s.note}>Open a record or compare up to three. Q sales are qualified sales above $0.</p>
        {paging}
        <div className={s.list}>{rows.slice(page*size,(page+1)*size).map(p=><div key={p.id} data-parcel={p.id} className={s.row}>
          <button className={s.open} aria-current={selected===p} onClick={()=>choose(p)}>
            <span><strong>{p.address||`Parcel ${p.id}`}</strong><small>{p.address?p.id:'No verified address'}</small>{p.landUse && <small>{p.landUse}</small>}</span>
            <span><small>Last Q sale</small>{last(p)?money(last(p)!.amount):'None recorded'}</span>
            <span><small>Historical assessment</small>{p.assessment===null?'Missing':money(p.assessment)}</span>
          </button>{compare(p)}
        </div>)}</div>
        {rows.length>size && paging}
      </>}
    </>}
  </section>;
}