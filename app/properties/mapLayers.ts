export const bands = [
  {min:600000,color:'#581c87',label:'$600k+'},
  {min:400000,color:'#be185d',label:'$400k–<$600k'},
  {min:250000,color:'#0369a1',label:'$250k–<$400k'},
  {min:0,color:'#0f766e',label:'Under $250k'}
];
export function assessmentColor(value:number|null) {
  return bands.find(b => value !== null && value >= b.min)?.color ?? '#b45309';
}
export type Overlay = 'parcels'|'conservation';
export function overlayUrl(kind:Overlay,offset?:number) {
  const parcels = kind==='parcels';
  const service = parcels ? 'CAD_ParcelMosaic/FeatureServer/1' : 'EC_Conservation/FeatureServer/6';
  const query = new URLSearchParams({where:parcels ? "townid='4170'" : '1=1'});
  if (!parcels) query.set('geometry','-71.51,43.11,-71.37,43.26');
  if (!parcels) Object.entries({geometryType:'esriGeometryEnvelope',inSR:'4326',spatialRel:'esriSpatialRelIntersects'})
    .forEach(([key,value])=>query.set(key,value));
  if (offset===undefined) query.set('returnCountOnly','true');
  else Object.entries({outFields:'objectid',outSR:'4326',returnGeometry:'true',geometryPrecision:'6',
    resultOffset:String(offset),resultRecordCount:'1000',orderByFields:'objectid ASC'})
    .forEach(([key,value])=>query.set(key,value));
  query.set('f',offset===undefined?'json':'geojson');
  return `https://nhgeodata.unh.edu/hosting/rest/services/Hosted/${service}/query?${query}`;
}

export function checkPage(page:GeoJSON.FeatureCollection,seen:Set<number>) {
  if (page.type!=='FeatureCollection' || !page.features?.length) throw Error('Missing polygons');
  for (const feature of page.features) {
    const id = feature.properties?.objectid;
    const shape = feature.geometry;
    if (!Number.isSafeInteger(id) || seen.has(id) ||
        (shape.type!=='Polygon' && shape.type!=='MultiPolygon') || !shape.coordinates.length) throw Error('Invalid polygon');
    seen.add(id);
  }
}

export async function loadOverlay(kind:Overlay,signal:AbortSignal):Promise<GeoJSON.FeatureCollection> {
  async function request(offset?:number) {
    const result = await fetch(overlayUrl(kind,offset),{signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if (!result.ok) throw Error('Layer unavailable');
    return result.json();
  }
  const {count} = await request();
  if (!Number.isSafeInteger(count) || count<=0 || count>10000) throw Error('Unexpected coverage');
  const seen = new Set<number>();
  const features:GeoJSON.Feature[] = [];
  while (seen.size<count) {
    const page = await request(seen.size);
    checkPage(page,seen);
    features.push(...page.features);
  }
  if (seen.size!==count) throw Error('Coverage changed');
  return {type:'FeatureCollection',features};
}
