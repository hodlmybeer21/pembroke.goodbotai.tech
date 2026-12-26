import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {useEffect, useRef} from 'react';
import type {Parcel} from './Directory';

export default function ParcelMap({rows, selected, choose}: {
  rows: Parcel[]; selected?: Parcel; choose: (row: Parcel)=>void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  useEffect(()=>{
    const m = L.map(host.current!, {preferCanvas:true, scrollWheelZoom:false, zoomAnimation:false});
    map.current = m;
    m.setView([43.18,-71.45],12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>', maxZoom:19
    }).addTo(m);
    const observer = new ResizeObserver(()=>m.invalidateSize());
    observer.observe(host.current!);
    return ()=>{observer.disconnect(); m.remove(); map.current=null;};
  },[]);
  useEffect(()=>{
    const m = map.current!;
    const pins = L.layerGroup().addTo(m);
    const bounds = L.latLngBounds([]);
    for (const row of rows) {
      const point = L.latLng(row.lat,row.lon);
      bounds.extend(point);
      L.circleMarker(point,{radius:5,color:'#115e59',weight:1,fillOpacity:0.65})
        .on('click',()=>choose(row)).addTo(pins);
    }
    if(bounds.isValid()) m.fitBounds(bounds,{padding:[16,16],maxZoom:17,animate:false});
    return ()=>{pins.remove();};
  },[rows,choose]);
  useEffect(()=>{
    if(!selected) return;
    const m = map.current!;
    const point = L.latLng(selected.lat,selected.lon);
    m.setView(point,Math.max(17,m.getZoom()),{animate:false});
    const pin = L.circleMarker(point,{radius:10,color:'#fff',fillColor:'#be123c',fillOpacity:1,interactive:false}).addTo(m);
    return ()=>{pin.remove();};
  },[selected]);
  return <div aria-label="Approximate parcel locations" role="region" className="relative z-0 h-72 rounded-xl md:h-96" ref={host}/>;
}
