import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('reviewed public snapshot: coverage, field boundaries and transfer flags', () => {
  const rows = JSON.parse(readFileSync('data/parcels.json','utf8'));
  assert.equal(rows.length,2580);
  assert.equal(new Set(rows.map(r=>r.id)).size,2580);
  assert.equal(rows.filter(r=>!r.address).length,33);
  assert.equal(rows.filter(r=>r.landUse).length,2537);
  for (const [id,address] of Object.entries({'256-0010-001-000':'801 SOUCOOK LANE','256-0013-000-000':'851 DOVER RD','262-0002-000-000':'422-430 FOURTH RANGE RD','262-0002-001-000':'411-413 THIRD RANGE RD'})) {
    const row=rows.find(r=>r.id===id);
    assert.equal(row.address,address);
    assert.equal(row.source,'State');
  }
  assert.equal(rows.filter(r=>r.assessment!==null).length,343);
  const events = rows.flatMap(r=>r.history);
  assert.equal(events.length,934);
  assert.equal(events.filter(e=>e.flag==='Conflict').length,2);
  for(const r of rows){
    assert.deepEqual(Object.keys(r).sort(),['address','assessment','history','id','landUse','lat','lon','source']);
    if(r.landUse!==null) assert.match(r.landUse,/^[A-Za-z0-9 &+/-]{1,40}$/);
    assert.equal(!r.address,r.source==='Unavailable');
    assert.match(r.id,/^[A-Za-z0-9-]+$/);
    assert.match(r.address,/^[A-Za-z0-9 &().#/'-]*$/);
    assert.ok(['Archive','State','Unavailable'].includes(r.source));
    assert.ok(r.lat>43.12 && r.lat<43.25 && r.lon< -71.39 && r.lon> -71.50);
    assert.ok(r.assessment===null || Number.isInteger(r.assessment) && r.assessment>0);
    for(const e of r.history){
      assert.deepEqual(Object.keys(e).sort(),['amount','day','flag']);
      assert.ok(['Q','U','Conflict'].includes(e.flag));
      assert.match(e.day,/^\d{4}-\d{2}-\d{2}$/);
      assert.ok(Number.isInteger(e.amount) && e.amount>=0);
    }
  }
});
