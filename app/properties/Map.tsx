import L from 'leaflet';
import {bands, assessmentColor, loadOverlay, type Overlay} from './mapLayers';
import 'leaflet/dist/leaflet.css';
import {useEffect, useRef, useState} from 'react';
import type {Parcel} from './Directory';

// Anchor each group at a real parcel. Check neighboring cells too so
// points straddling a grid line cannot produce overlapping buttons.
function groupParcels(rows: Parcel[], project: (row: Parcel) => {x:number; y:number}) {
  const spacing = 46;
  const cells = new Map<string, {x:number; y:number; members:Parcel[]}>();
  for (const row of rows) {
    const {x,y} = project(row);
    const col = Math.floor(x / spacing), line = Math.floor(y / spacing);
    let match: Parcel[] | undefined;
    for (let i = col-1; i <= col+1 && !match; i++) {
      for (let j = line-1; j <= line+1; j++) {
        const anchor = cells.get(`${i}:${j}`);
        if (anchor && Math.abs(anchor.x-x) < spacing && Math.abs(anchor.y-y) < spacing) {
          match = anchor.members;
          break;
        }
      }
    }
    if (match) match.push(row);
    else cells.set(`${col}:${line}`, {x,y,members:[row]});
  }
  return Array.from(cells.values(), cell => cell.members);
}

const maxZoom = 19;
const point = (row: Parcel) => L.latLng(row.lat, row.lon);
const assessmentLabel = (row: Parcel) => row.assessment == null
  ? 'Assessment missing' : `Historic assessment: $${row.assessment.toLocaleString('en-US')}`;

function groupAction(group: Parcel[], zoom: number) {
  if (group.length === 1) return 'choose';
  const first = group[0];
  return zoom >= maxZoom || group.every(p => p.lat === first.lat && p.lon === first.lon)
    ? 'list' : 'zoom';
}

function fit(map: L.Map, rows: Parcel[], limit = 17) {
  if (rows.length) map.fitBounds(L.latLngBounds(rows.map(point)), {
    padding:[36,36], maxZoom:limit, animate:false
  });
}

function OverlayToggle({map,kind}:{map:{current:L.Map|null};kind:Overlay}) {
  const [enabled,setEnabled] = useState(false);
  const [status,setStatus] = useState('');
  const parcels = kind==='parcels';
  const color = parcels ? '#9333ea' : '#15803d';
  useEffect(()=>{
    if (!enabled || !map.current) return;
    const target = map.current;
    const controller = new AbortController();
    const timeout = window.setTimeout(()=>controller.abort(),45000);
    let disposed = false;
    let layer:L.GeoJSON|undefined;
    setStatus('Loading…');
    loadOverlay(kind,controller.signal).then(data=>{
      if (disposed) return;
      layer = L.geoJSON(data,{interactive:false,style:{color,weight:parcels?1.5:2,
        fill:!parcels,fillOpacity:0.28,interactive:false}});
      layer.addTo(target);
      if (!parcels) layer.bringToBack();
      setStatus('');
    }).catch(()=>{
      if (!disposed) {
        layer?.remove();
        setStatus('Unavailable. Toggle off and on to retry.');
      }
    }).finally(()=>window.clearTimeout(timeout));
    return ()=>{
      disposed = true;
      window.clearTimeout(timeout);
      controller.abort();
      layer?.remove();
    };
  },[enabled,kind,map,parcels,color]);
  return <label className="inline-flex min-h-11 items-center gap-1">
    <input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>
    <span aria-hidden style={{color}}>{parcels?'▢':'■'}</span>
    {parcels?'Parcel boundaries':'Conservation lands'}
    {enabled && <span role="status">{status}</span>}
  </label>;
}

export default function ParcelMap({rows, selected, selectionEvent, choose}: {
  selectionEvent?: {parcel:Parcel};
  rows: Parcel[]; selected?: Parcel; choose: (row: Parcel)=>void;
}) {
  const [colorize,setColorize] = useState(false);
  const [aerial,setAerial] = useState(false);
  const [tileError,setTileError] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [overlap, setOverlap] = useState<Parcel[]>([]);

  useEffect(() => {
    const m = L.map(host.current!, {scrollWheelZoom:false, zoomAnimation:false, maxZoom});
    map.current = m;
    m.setView([43.18,-71.45],12);
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => m.invalidateSize({animate:false, debounceMoveend:true}));
    });
    observer.observe(host.current!);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    setTileError(false);
    const layer = aerial ? L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', {
      attribution:'USDA, USGS The National Map: Orthoimagery', maxNativeZoom:17, maxZoom
    }) : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>', maxZoom
    });
    layer.on('tileerror', () => setTileError(true)).addTo(map.current!);
    return () => { layer.off('tileerror'); layer.remove(); };
  }, [aerial]);

  useEffect(() => {
    dialog.current?.close();
    fit(map.current!, rows);
  }, [rows]);

  useEffect(() => {
    const m = map.current!;
    const pins = L.layerGroup().addTo(m);
    let zoom = -1;
    let groups: Parcel[][] = [];
    function draw() {
      pins.clearLayers();
      if (zoom !== m.getZoom()) {
        zoom = m.getZoom();
        groups = groupParcels(rows, row => m.project(point(row), zoom));
      }
      const view = m.getBounds().pad(0.15);
      for (const group of groups) {
        const row = group[0];
        const location = point(row);
        if (!view.contains(location)) continue;
        const action = groupAction(group, zoom);
        const label = action === 'choose' ? `${row.address}, ${row.id}. ${assessmentLabel(row)}`
          : `${group.length} parcels. ${action === 'zoom' ? 'Zoom in' : 'View list'}`;
        const badge = document.createElement('span');
        badge.className = 'grid place-items-center border-2 border-white shadow-md font-bold text-white ' +
          (group.length > 1 ? 'h-10 w-10 rounded-full bg-slate-800 text-xs' : row.assessment == null
            ? 'h-4 w-4 rounded-sm bg-amber-700' : 'h-4 w-4 rounded-full bg-teal-700');
        if (colorize && group.length === 1) badge.style.backgroundColor = assessmentColor(row.assessment);
        if (group.length > 1) badge.textContent = String(group.length);
        const icon = L.divIcon({html:badge, className:'grid place-items-center', iconSize:[44,44]});
        const marker = L.marker(location, {icon, title:label, keyboard:true}).addTo(pins);
        const el = marker.getElement()!;
        el.style.display = 'grid'; // Override Leaflet's block layout for centered hit targets.
        el.setAttribute('aria-label', label);
        function activate() {
          if (action === 'choose') choose(row);
          else if (action === 'list') setOverlap(group);
          else {
            const before = m.getZoom();
            fit(m, group, maxZoom);
            if (m.getZoom() <= before) m.setView(location, before+1, {animate:false});
          }
        }
        marker.on('click', activate);
        el.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            event.stopPropagation();
            activate();
          }
        });
      }
    }
    draw();
    m.on('moveend', draw);
    return () => { m.off('moveend', draw); pins.remove(); };
  }, [rows, choose, colorize]);

  useEffect(() => {
    if (!selected) return;
    const m = map.current!;
    const location = point(selected);
    m.setView(location, Math.max(17,m.getZoom()), {animate:false});
    const pin = L.circleMarker(location, {pane:'tooltipPane', radius:12, color:'#be123c',
      weight:4, fill:false, interactive:false}).addTo(m);
    return () => { pin.remove(); };
  }, [selected, selectionEvent]);

  useEffect(() => {
    if (overlap.length) dialog.current?.showModal();
  }, [overlap]);

  return <div>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-2 text-xs text-slate-700">
      <OverlayToggle map={map} kind="parcels"/>
      <OverlayToggle map={map} kind="conservation"/>
      <label><input type="checkbox" checked={aerial} onChange={e=>setAerial(e.target.checked)}/> Aerial imagery</label>
      <label><input type="checkbox" checked={colorize} onChange={e=>setColorize(e.target.checked)}/> Color by historical assessment</label>
      {colorize ? bands.map(b=><span key={b.min}><span style={{color:b.color}}>●</span> {b.label}</span>) :
        <span><span className="text-teal-700">●</span> Historic assessment</span>}
      <span><span className="text-amber-700">■</span> Assessment missing</span>
      <span><span className="font-bold text-rose-700">◯</span> Selected</span>
      <span>Tap a count to zoom or list parcels</span>
      <button type="button" disabled={!rows.length} onClick={() => fit(map.current!, rows)}
        className="ml-auto min-h-11 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-50">Fit results</button>
    </div>
    <div aria-label="Approximate parcel locations" role="region" className="relative z-0 h-72 rounded-xl md:h-96" ref={host}/>
    <p className="text-xs text-slate-600 mt-2">OpenStreetMap (streets) or USGS (aerial) receives your IP address and viewed tile area. Optional overlays send your IP address and a fixed Pembroke-area request to NH GRANIT (Parcel Mosaic and Conservation Lands). No search text or selected ID is sent by the map. Overlays are unfiltered reference data, not surveys or proof of public access.</p>
    {tileError && <p role="status">Some tiles failed to load. Switch maps or use the parcel list.</p>}
    <dialog ref={dialog} aria-label="Overlapping parcels" onClose={() => setOverlap([])}
      className="m-auto w-96 max-w-[92vw] rounded-xl bg-white p-4 text-slate-900 shadow-xl backdrop:bg-slate-900/40">
      <div className="flex items-center justify-between">
        <strong>{overlap.length} parcels here</strong>
        <button type="button" className="min-h-11 px-3" onClick={() => dialog.current?.close()}>Close</button>
      </div>
      <div className="max-h-[60dvh] overflow-y-auto overscroll-contain">
        {overlap.map(row => <button type="button" key={row.id}
          className="block min-h-11 w-full break-words border-t py-3 text-left text-sm hover:bg-slate-50 focus-visible:outline-offset-[-2px]"
          onClick={() => { dialog.current?.close(); choose(row); }}>
          <strong>{row.address}</strong> · {row.id}<br/>{assessmentLabel(row)}
        </button>)}
      </div>
    </dialog>
  </div>;
}
