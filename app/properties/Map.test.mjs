import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source = readFileSync(new URL('./Map.tsx', import.meta.url),'utf8');

test('historical mode distinguishes missing values and exact thresholds on single pins', async () => {
  assert.ok(source.includes('assessmentColor(row.assessment)'));
  const {assessmentColor} = await import('./mapLayers.ts');
  assert.equal(new Set([null,0,250000,400000,600000].map(assessmentColor)).size,5);
  for(const n of [250000,400000,600000]) assert.notEqual(assessmentColor(n-1),assessmentColor(n));
});

test('USGS aerial tiles use row before column and disclose external tile traffic', () => {
  assert.ok(source.includes('USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'));
  for(const text of ['tileerror','IP address','OpenStreetMap','USDA','USGS']) assert.ok(source.includes(text));
});

test('GRANIT overlays request fixed areas, object IDs and polygons only, reject incomplete data', async () => {
  const {overlayUrl,checkPage} = await import('./mapLayers.ts');
  assert.equal(typeof overlayUrl,'function');
  for(const kind of ['parcels','conservation']) {
    const u=new URL(overlayUrl(kind,500));
    assert.equal(u.hostname,'nhgeodata.unh.edu');
    assert.equal(u.searchParams.get('outFields'),'objectid');
    assert.equal(u.searchParams.get('resultOffset'),'500');
    assert.equal(u.searchParams.get('outSR'),'4326');
    assert.equal(u.searchParams.get('where'),kind==='parcels'?"townid='4170'":'1=1');
  }
  for(const page of [{error:{}},{features:[]},{features:[{geometry:{type:'Point'}}]}])
    assert.throws(()=>checkPage(page,new Set()));
  assert.ok(source.includes('NH GRANIT'));
});
