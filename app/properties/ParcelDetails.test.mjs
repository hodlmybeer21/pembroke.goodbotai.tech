import test from 'node:test';
import assert from 'node:assert/strict';
import rows from '../../data/parcels.json' with {type:'json'};
import archive from '../../data/property-values.json' with {type:'json'};

test('only exact unique IDs on both sides can show archive facts', async () => {
  const {factsFor} = await import('./profile.ts');
  const row = rows.find(r => r.id === archive.sales[0].cama);
  assert.equal(factsFor(row, rows, archive.sales)?.sqft, archive.sales[0].sqft);
  assert.equal(factsFor(row, rows, [...archive.sales, archive.sales[0]]), undefined);
  assert.equal(factsFor(row, [...rows,row], archive.sales), undefined);
  assert.equal(factsFor(row, rows, [{cama:row.id+' '}]), undefined);
});

test('nearest unique parcels retain references; exclude self, conflicts, nonpositive, stale and future', async () => {
  const {nearby} = await import('./profile.ts');
  const make = (id, lat, flag='Q', amount=10, day='2026-09-28') =>
    ({id,lat,lon:-71,history:[{flag,day,amount}]});
  const origin = make('a',43), b = make('b',43.01), c = make('c',43.005);
  c.history.unshift(make('c',43,'Q',20,'2024-09-29').history[0]);
  const results = nearby(origin,[origin,b,c,b,make('d',43,'Conflict'),make('e',43,'U'),
    make('f',43,'Q',0),make('g',43,'Q',5,'2024-09-28'),make('h',43,'Q',1,'2026-09-29')]);
  assert.equal(results.length,2);
  assert.equal(results[0].row,c);
  assert.equal(results[0].sale.amount,10);
  assert.equal(results[1].miles.toFixed(2),'0.69');
});

import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {renderToStaticMarkup} from 'react-dom/server';

test('render archived facts, unknowns and conflicts; nearby controls select original rows', () => {
  const require = createRequire(import.meta.url);
  const source = readFileSync(new URL('./ParcelDetails.tsx',import.meta.url),'utf8');
  const {outputText} = ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}});
  const exports = {};
  new Function('exports','require',outputText)(exports, name => name.endsWith('.css') ? {} :
    require(name==='./profile' ? './profile.ts' : name));
  let selected;
  const show = parcel => exports.ParcelDetails({parcel,choose:r=>{selected=r}});
  const tree = show(rows.find(r=>r.id===archive.sales[0].cama));
  assert.match(renderToStaticMarkup(tree),/1,944 sq ft/);
  assert.match(renderToStaticMarkup(tree),/9,005/);
  const land=renderToStaticMarkup(show(rows.find(r=>r.id==='256-0010-001-000')));
  assert.match(land,/Commercial Land/);
  assert.doesNotMatch(land,/Tax illustration/);
  assert.match(renderToStaticMarkup(show(rows.find(r=>!r.assessment))),/No unique archive match/);
  assert.match(renderToStaticMarkup(show(rows.find(r=>r.history.some(e=>e.flag==='Conflict')))),/Conflicting/);
  function visit(node){
    if (Array.isArray(node)) return node.forEach(visit);
    if (node?.type==='button') node.props.onClick();
    if (node?.props) visit(node.props.children);
  }
  visit(tree);
  assert.ok(rows.includes(selected));
});
