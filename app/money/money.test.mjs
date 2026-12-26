import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load = () => import('./money.ts');
test('official split reconciles with DRA and local published snapshot; no stale or projected bills', async()=>{
 const {rates, estimate}=await load();
 const local=JSON.parse(readFileSync(new URL('../../data/property-trends.json',import.meta.url)));
 assert.deepEqual(rates[2025].parts,local.tax_breakdown.map(x=>Math.round(100*x.rate)));
 assert.deepEqual(estimate('100,000',2026),{total:2274,parts:[1423,573,174,104]});
 assert.equal(estimate('400000',2025).total,8736);
 for(const value of ['','-1','0','1e4','1,2','abc'])assert.equal(estimate(value,2026),null);
});
test('proposal change uses municipal valuation, not gross budget or school base', async()=>{
 const {scenario}=await load();
 assert.equal(scenario('400000','100000'),31.5);
 assert.equal(scenario('400000','-100000'),-31.5);
 assert.equal(scenario('','0'),null);
 assert.equal(scenario('400000',''),null);
});
test('search returns only dated selected votes, linked back to local minutes newest first',async()=>{
 const {findVotes}=await load();
 const motions=JSON.parse(readFileSync(new URL('../../data/governance.json',import.meta.url))).motions;
 assert.deepEqual(findVotes(' CONTRACT ').map(x=>x.date),['2026-07-15','2026-06-03','2026-03-18']);
 assert.equal(findVotes('312250').length,1);
 assert.equal(findVotes('unrelated').length,0);
 for(const vote of findVotes('')) assert.ok(motions.some(x=>x.date===vote.date && x.outcome==='passed' && x.url===vote.url));
});
test('dashboard renders split, scenarios, neighbors, qualified spending and searchable timeline',async()=>{
 const {createRequire}=await import('node:module');
 const require=createRequire(import.meta.url);
 const ts=require('typescript');
 const source=readFileSync(new URL('./page.tsx',import.meta.url),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const page={}; const model=await load();
 new Function('exports','require',js)(page,id=>id==='./money'?model:require(id));
 const html=require('react-dom/server').renderToStaticMarkup(require('react').createElement(page.default));
 for(const text of ['Where your taxes go','Follow the money','Allenstown','Expended','Budget scenario','2026-Tax-Rate-Breakdown','2025-municipal-tax-rates','type="search"','$9,096.00','$1,675,499','_07152026-335'])assert.ok(html.includes(text),text);
});
