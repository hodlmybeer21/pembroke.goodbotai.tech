import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as resident from '../lib/resident.ts';
const data = name => JSON.parse(readFileSync(`data/${name}.json`, 'utf8'));

test('Seven Pembroke dates, including today, with continuous closures shown once through their actual end', () => {
  const event = (date, title, time='') => ({date, title, time, all_day: !time, url: '/calendar'});
  const week = resident.residentWeek([
    event('2026-12-20','Later'), event('2026-12-12','Past'), event('2026-12-14','Board','7:00 PM'),
    event('2026-12-20','Closed'), event('2026-12-19','Closed'), event('2026-12-13','Today'),
    event('2026-12-14','Energy','5:00 PM'),
  ], new Date('2026-12-14T02:00Z'));
  assert.equal(week.start,'2026-12-13');
  assert.equal(week.end,'2026-12-19');
  assert.deepEqual(week.items.map(e=>e.title), ['Today','Energy','Board','Closed']);
  assert.equal(week.items.at(-1).through,'2026-12-20');
});

test('Exact local parcel only, with suffix aliases, no approximate number/unit match and no private fields', () => {
  const record = {address:'8 UNION ST', assessed:300000, owner:'private', lat:43, lon:-71};
  const homes = resident.publicHomes([record], []);
  assert.deepEqual(resident.lookup(homes,' 8 Union Street, Pembroke, NH 03275 '),
    {address:'8 UNION ST', assessed:300000, lat:43, lon:-71});
  for (const query of ['8 Union St #3','18 Union St','Union St','']) assert.equal(resident.lookup(homes,query),null);
  assert.equal(resident.lookup([...homes,...homes],'8 Union St'),null);
  assert.equal(resident.lookup(resident.publicHomes([], [{...record, parcel_address:'8 UNION ST'}]),'8 Union St').assessed,300000);
});

test('Neighbors within one mile: nearest qualified market sales only, never the selected home', () => {
  const sale = {address:'1 Park Rd', lat:43, lon:-71, market_sale:true, sale_qualified:'Q', sale_date:'2026-02-04', sale_price:300000, assessed:281200};
  const homes = resident.publicHomes([sale, {...sale,address:'2 Park Rd', lat:43.01},
    {...sale,address:'3 Park Rd', lat:43.001}, {...sale,address:'4 Park Rd',lat:44},
    {...sale,address:'5 Park Rd',sale_qualified:'U'}, {...sale,address:'6 Park Rd',sale_price:1},
  ],[]);
  assert.deepEqual(resident.neighbors(homes,homes[0]).map(h=>h.address),['3 Park Rd','2 Park Rd']);
});

test('Estimated annual tax uses latest published rate, not next year’s projection', () => {
  assert.deepEqual(resident.taxEstimate(300000, {'2025':21.84,'2026_projected':24.13,'2024':19.64}),
    { year:'2025',rate:21.84,annual:6552 });
  assert.equal(resident.taxEstimate(300000,{}),null);
});

test('Street references precede broader property and budget decisions; never ship motion text or names', () => {
  const g = data('governance-summary');
  const decisions = resident.householdDecisions(g.motions, data('streets').streets);
  const matches = resident.relevant(decisions,'123 Main St');
  assert.equal(matches[0].streetMatch,true);
  assert.ok(matches.some(d => d.topic === 'Budget and money' && !d.streetMatch));
  assert.ok(matches.every(d=>d.date && d.url));
  assert.ok(!resident.relevant(decisions,'123 Main Street Extension').some(d=>d.streetMatch));
  assert.ok(decisions.every(d => !('subject' in d || 'mover' in d)));
});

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
const props = {
  homes:resident.publicHomes(data('property-values').sales,[]),
  decisions:resident.householdDecisions(data('governance-summary').motions, data('streets').streets),
  rates:data('property-trends').tax_rate_history,
};
test('My Pembroke keeps searches off URLs, with a labeled, unnamed field and no network or storage calls', async () => {
  const {MyPembroke} = await import('../components/MyPembroke.tsx');
  const html = render(MyPembroke,props);
  assert.match(html,/id="my-pembroke"/);
  assert.match(html,/for="resident-address"/);
  assert.match(html,/on this device/i);
  assert.doesNotMatch(html, /<input[^>]+ name=|<form[^>]+action=|160 MAIN ST/);
  assert.doesNotMatch(readFileSync('components/MyPembroke.tsx','utf8'),/fetch\(|XMLHttpRequest|localStorage|sessionStorage|sendBeacon|router\./);
});

test('Dashboard renders real trash, tax, nearby sales and source decisions without address-bearing links', async () => {
  const {ResidentResults} = await import('../components/MyPembroke.tsx');
  const html = render(ResidentResults,{...props,address:'160 Main Street'});
  const home = resident.lookup(props.homes,'160 Main St');
  const tax = resident.taxEstimate(home.assessed, props.rates);
  for (const text of ['Wednesday', 'Estimated annual tax', '$'+tax.annual.toLocaleString('en-US'), tax.year,
    'Nearby sales', resident.neighbors(props.homes,home)[0].address, 'Mentions your street', 'Minutes']) assert.ok(html.includes(text),text);
  assert.doesNotMatch(html,/href="[^"]*(?:160|Main|address=)/i);
});

test('Uncovered address distinguishes street service from parcel gaps; no invented tax or sales', async () => {
  const {ResidentResults} = await import('../components/MyPembroke.tsx');
  const html = render(ResidentResults,{...props,address:'99999 Main Street'});
  assert.match(html,/Wednesday/);
  assert.match(html,/No exact assessment/);
  assert.doesNotMatch(html,/Estimated annual tax|Nearby sales/);
  assert.match(render(ResidentResults,{...props,address:'Unknown'}),/Check routes/);
});

test('Weekly lead shows real calendar dates and source timestamp, not page rendering time', async () => {
  const { ResidentWeek } = await import('../components/ResidentWeek.tsx');
  const cal = {generated_at:'2026-12-12T10:31:43Z',source:'https://www.pembroke-nh.com/calendar.aspx',
    meetings:[{title:'Energy Committee Meeting',date:'2026-12-14',time:'5:00 PM',all_day:false,url:'/example'}],
    other:[{title:'Water Works- Office Closed',date:'2026-12-18',all_day:true,time:'',url:'/notice'}]};
  const html = render(ResidentWeek,{calendar:cal,now:new Date('2026-12-13T12:00Z')});
  for (const text of ['Pembroke this week','Dec 12, 2026','5:00 PM','Energy Committee Meeting','href="/example"','Closed','href="#my-pembroke"','href="/status"']) assert.ok(html.includes(text),text);
  assert.match(render(ResidentWeek,{calendar:cal,now:new Date('2027-01-01T12:00Z')}),/out of date/);
  assert.match(render(ResidentWeek,{calendar:null,now:new Date()}),/unavailable/);
});

test('Homepage puts weekly changes and local lookup before resources while keeping legacy tools and dated records', () => {
  const page = readFileSync('app/page.tsx','utf8');
  assert.match(page,/<ResidentWeek[^]*<MyPembroke[^]*<NhTaxHeatMap/);
  for (const link of ['trash','report','officials','participate','welcome','property-values','decisions','taxes/history']) assert.ok(page.includes(`"/${link}"`),link);
  for (const component of ['<Brief','<PersonaOnboardingGate','findSummary','source_span.end','values?.generated_at','routes.generated_at']) assert.ok(page.includes(component),component);
  assert.doesNotMatch(page,/Page refreshed|Refreshed every hour/);
});

test('Scoped mobile-first layout defines all CSS hooks, separate wide columns and decorative non-interactive townscape', () => {
  const css = readFileSync('components/Resident.module.css','utf8');
  for (const path of ['app/page.tsx','components/ResidentWeek.tsx','components/MyPembroke.tsx']) {
    for (const [,name] of readFileSync(path,'utf8').matchAll(/styles\.(\w+)/g)) assert.ok(css.includes('.'+name),name);
  }
  assert.match(css, /@media \(min-width: 850px\)[^]*\.lead[^]*grid-template-columns/);
  assert.match(readFileSync('components/MyPembroke.tsx','utf8'), /<svg[^>]*aria-hidden="true"/);
});

test('A closure affecting services leads the week even when meetings come first, with a source and a concrete date range', async () => {
  const {ResidentWeek} = await import('../components/ResidentWeek.tsx');
  const closure = {date:'2026-12-18',title:'Water Works- Office Closed',time:'',all_day:true,url:'/notice'};
  const calendar = {generated_at:'2026-12-12T10:31:43Z',
    meetings:[{title:'Energy Committee Meeting',date:'2026-12-14',time:'5:00 PM',all_day:false,url:'/example'}],
    other:[closure, {...closure,date:'2026-12-19'}]};
  const now = new Date('2026-12-13T12:00Z');
  const html = render(ResidentWeek,{calendar, now});
  assert.match(html,/Service changes/);
  assert.ok(html.indexOf(closure.title.split('-')[0]) < html.indexOf('Meeting'));
  assert.ok(html.includes(closure.url));
  assert.match(html,/Dec 18 – Dec 19/);
});
