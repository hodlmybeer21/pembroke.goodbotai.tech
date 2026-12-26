import test from 'node:test';
import assert from 'node:assert/strict';
import * as r from '../lib/resident.ts';
import parcels from '../data/parcels.json' with {type:'json'};

test('inventory is independent of sales, exact ID wins and ambiguous locations require selection',()=>{
 const homes=r.parcelHomes(parcels);
 assert.equal(homes.length,parcels.length);
 const home=r.lookup(homes,'801Soucook Ln, Pembroke NH 03275');
 assert.equal(home.id,'256-0010-001-000');
 assert.equal(home.assessed,null);
 assert.equal(home.landUse,'Commercial Land');
 assert.equal(r.lookup(homes,home.id),home);
 assert.equal(r.lookup(homes,'422-430 4th Range Road').id,'262-0002-000-000');
 for(const q of ['1Soucook Ln','801 Soucook Ln #2','422 4th Range Rd','Main St','']) assert.equal(r.lookup(homes,q),null);
 assert.equal(r.matches(homes,'Main Street').length,2);
 assert.equal(r.lookup([home,{...home,id:'other'}],home.address),null);
});
test('latest positive Q per distinct nearby parcel, archive window and missing tax inputs',()=>{
 const row=parcels[0];
 const history=[{day:'2024-01-02',amount:150000,flag:'Q'},{day:'2025-01-02',amount:250000,flag:'Q'},
 {day:'2026-01-02',amount:550000,flag:'Conflict'},{day:'2026-09-02',amount:0,flag:'Q'}];
 const homes=r.parcelHomes([{...row,history},{...row,id:'second',history},
 {...row,id:'old',history:[{day:'2021-12-31',amount:220000,flag:'Q'}]}]);
 assert.deepEqual(r.neighbors(homes,homes[0]).map(x=>x.price),[250000]);
 for(const value of [null,0,-1]) assert.equal(r.taxEstimate(value,{'2025':21.84}),null);
 assert.equal(r.taxEstimate(300000,{'2025':Infinity}),null);
});
test('weekly neighborhood brief anchors regular route in Eastern time and limits notices to the week',()=>{
 const calendar={generated_at:'2026-12-24T12:00Z',other:['2027-01-01','2027-01-03'].map(date=>({date,all_day:true,title:'Office Closed',url:'/calendar'}))};
 const brief=r.neighborhoodWeek(new Date('2026-12-27T02:00Z'),'Wednesday',calendar);
 assert.equal(brief.start,'2026-12-26');
 assert.equal(brief.pickup,'2026-12-30');
 assert.deepEqual(brief.items.map(x=>x.date),['2027-01-01']);
 assert.equal(r.neighborhoodWeek(new Date('2027-03-01T12:00Z'),null,calendar).stale,true);
});
test('browser preference only accepts a reviewed ID, reads without writing, forgets and handles blocked storage',async()=>{
 const {parcelPreference}=await import('../lib/resident-preference.ts');
 const homes=r.parcelHomes(parcels);
 const values=new Map();
 const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const pref=parcelPreference(homes,()=>storage);
 assert.equal(pref.read(),null);
 assert.equal(pref.save('801 Soucook Lane'),false);
 assert.equal(values.size,0);
 assert.equal(pref.save(homes[0].id),true);
 assert.deepEqual([...values.values()],[homes[0].id]);
 assert.equal(pref.read(),homes[0].id);
 assert.equal(pref.forget(),true);
 assert.equal(values.size,0);
 const denied=parcelPreference(homes,()=>{throw Error()});
 assert.equal(denied.read(),null);
 assert.equal(denied.save(homes[0].id),false);
 assert.equal(denied.forget(),false);
});
import { readFileSync } from 'node:fs';
// Render TSX in memory with the project's compiler, without a Next build.
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
registerHooks({
  resolve(id, ctx, next) {
    if (id.startsWith('@/lib/')) return next(pathToFileURL(id.slice(2) + '.ts').href, ctx);
    return next(id, ctx);
  },
  load(url, ctx, next) {
    if (url.endsWith('.module.css')) return { shortCircuit:true, format:'module', source:'export default {}' };
    if (!url.endsWith('.tsx')) return next(url, ctx);
    const { outputText } = ts.transpileModule(readFileSync(new URL(url),'utf8'), {
      compilerOptions:{ module:ts.ModuleKind.ESNext, target:ts.ScriptTarget.ES2020, jsx:ts.JsxEmit.ReactJSX }
    });
    return { shortCircuit:true, format:'module', source:outputText };
  }
});
const render = (component, props) => renderToStaticMarkup(createElement(component, props));

test('parcel-first result offers explicit consent and a local weekly brief without borrowing assessments',async()=>{
 const {ResidentResults}=await import('../components/MyPembroke.tsx');
 const show=address=>render(ResidentResults,{address,homes:[],rates:{'2025':21.84},decisions:[],now:new Date('2026-12-26T18:00Z')});
 const html=show('801 Soucook Ln');
 for(const label of ['801 SOUCOOK LANE','256-0010-001-000','Commercial Land','Assessment unavailable','Neighborhood brief','Remember','only the parcel ID','/development','/alerts','/money','/properties']) assert.ok(html.includes(label),label);
 assert.doesNotMatch(html,/Estimated annual tax|href="[^" ]*(801|Soucook|256-0010)/i);
 const choices=show('Main St');
 assert.match(choices,/Choose a parcel/);
 assert.doesNotMatch(choices,/Estimated annual tax|Remember|Nearby sales/);
 assert.match(show('160 Main St'),/hypothetical/i);
 assert.match(show('160 Main St'),/Dec 30/);
});
test('minutes abbreviations match a whole street but not an extension or a similarly named street',()=>{
 const motion={issue:'Road upkeep',topic:'Roads and maintenance',url:'/minutes',outcome:'passed',date:'2026-11-01',committee:'Board'};
 const routes=[{street:'Main Street'},{street:'North Main Street'},{street:'Main Street Extension'}];
 const decisions=r.householdDecisions(['Repair Main St.','Repair North Main Street','Repair Main Street Extension'].map(subject=>({...motion,subject})),routes);
 assert.deepEqual(decisions.map(x=>x.streets),[['MAIN ST'],['NORTH MAIN ST'],['MAIN ST EXTENSION']]);
 assert.ok(r.relevant(decisions,'160Main St')[0].streetMatch);
});
