"use client";

import { useState } from 'react';
import { estimate, findVotes, rates, scenario, valuation, type Year } from './money';

const card='rounded-2xl border border-stone-200 bg-white p-5 sm:p-7 shadow-sm min-w-0';
const title='font-serif text-2xl font-semibold tracking-tight';
const note='text-sm leading-relaxed text-stone-600 my-3';
const link='inline-block text-sm text-blue-800 underline underline-offset-4 py-2';
const field='block mt-2 w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base text-stone-900';
const usd=(n:number, digits=0)=>n.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:digits,maximumFractionDigits:digits});
const names=['Local schools','Town services','County','State education'];
const colors=['#21677a','#d68a20','#8561ae','#64b4a0'];
const reports='https://www.pembroke-nh.com/DocumentCenter/View/';
const history=[
 {year:2022,source:'866/2022-Annual-Report',page:19,rows:[[1952504,1578316],[414442,359955],[1261037,1238310]]},
 {year:2023,source:'867/2023-Annual-Report',page:21,rows:[[2022950,1675499],[437172,429634],[1334346,1280683]]}
];
const neighbors:[string,number][]=[['Allenstown',24.88],['Pembroke',21.84],['Bow',20.05],['Chichester',17.83],['Epsom',17.54]];

export default function Money(){
 const [year,setYear]=useState<Year>(2026);
 const [value,setValue]=useState('400,000');
 const [change,setChange]=useState('100000');
 const [dept,setDept]=useState(0);
 const [query,setQuery]=useState('');
 const rate=rates[year];
 const total=rate.parts.reduce((a,b)=>a+b);
 const bill=estimate(value,year);
 const delta=scenario(value,change);
 const votes=findVotes(query);
 return <div className="container-page space-y-5 pb-20 tabular-nums">
  <header>
   <p className="text-xs uppercase tracking-widest font-bold text-teal-800">Pembroke · Public finances</p>
   <h1 className="font-serif text-4xl sm:text-5xl tracking-tight mt-2 font-semibold">Where your taxes go</h1>
   <a className={link} href="#votes">Jump to spending and contract votes ↓</a>
  </header>
  <section className="rounded-3xl overflow-hidden border border-stone-200 bg-white grid md:grid-cols-2 shadow-sm">
   <div className="bg-slate-900 text-white p-5 sm:p-8">
    <div className="flex justify-between items-center gap-2 mb-5"><span>Tax year</span><div className="flex rounded-xl bg-slate-800 p-1">{([2025,2026] as const).map(y=><button key={y} aria-pressed={year===y} onClick={()=>setYear(y)} className={'px-4 py-2.5 rounded-lg '+(year===y?'bg-white text-slate-900 font-bold':'')}>{y}</button>)}</div></div>
    <label>Example assessed value ($)<input className={field} inputMode="numeric" value={value} onChange={e=>setValue(e.target.value)}/></label>
    <p className="mt-6 text-sm text-slate-300">Illustrative annual tax · {usd(total/100,2)} per $1,000</p>
    <div aria-live="polite" className="text-3xl sm:text-4xl font-semibold mt-1 break-words">{bill?usd(bill.total,2):'Enter a positive whole dollar value'}</div>
    <p className="mt-3 text-sm text-slate-300">Assessment × rate ÷ 1,000. Not a bill. Excludes exemptions and credits. Your input stays on this page.</p>
    <a className="inline-block text-sm mt-4 text-amber-300 underline" href={rate.source}>NH DRA tax breakdown · {rate.date} ↗</a>
   </div>
   <div className="p-5 sm:p-8 self-center min-w-0">
    <h2 className={title}>Your tax split</h2>
    <div aria-hidden className="flex h-5 rounded-full overflow-hidden mt-4 mb-2">{rate.parts.map((n,i)=><div key={i} style={{flex:n,background:colors[i]}}/>)}</div>
    {rate.parts.map((n,i)=><div key={i} className="flex flex-wrap justify-between items-center gap-1 border-b border-stone-100 py-3">
     <div><span className="inline-block w-3 h-3 rounded-full mr-2" style={{background:colors[i]}}/>{names[i]}<div className="ml-5 text-xs text-stone-600">{usd(n/100,2)} per $1,000 · {(100*n/total).toFixed(1)}%</div></div>
     <strong>{bill?usd(bill.parts[i],2):'—'}</strong></div>)}
    <p className={note}>Shares reflect published rates, not department spending. Rounding can affect totals.</p>
   </div>
  </section>
  <div className="grid md:grid-cols-2 gap-5">
   <section className={card}>
    <h2 className={title}>Budget scenario</h2>
    <p className={note}>How much would a proposal add to your annual tax? Enter only the change funded by town property taxes, after grants and other revenue.</p>
    <label>Change in town levy ($)<input type="number" className={field} value={change} onChange={e=>setChange(e.target.value)}/></label>
    <div className="flex gap-2 flex-wrap my-3">{[-100000,0,100000].map(n=><button key={n} onClick={()=>setChange(String(n))} className="rounded-xl bg-stone-100 px-3 py-3 text-sm hover:bg-stone-200">{n>0?'+':''}{usd(n)}</button>)}</div>
    <div className="rounded-xl bg-teal-50 text-teal-900 p-4 break-words" aria-live="polite">Hypothetical annual change<strong className="block text-2xl">{delta===null?'Check both inputs':(delta>0?'+':'')+usd(delta,2)}</strong></div>
    <p className={note}>Uses your example value above × levy change ÷ the fixed 2026 town valuation of {usd(valuation)}, regardless of selected tax year. Not a forecast or adopted increase.</p>
    <a className={link} href={rates[2026].source}>DRA municipal valuation · {rates[2026].date} ↗</a>
   </section>
   <section className={card}>
    <h2 className={title}>Nearby tax rates</h2>
    <p className={note}>2025 total rate per $1,000 of assessed value. Assessment practices differ, so a lower rate doesn’t necessarily mean a lower bill.</p>
    {neighbors.map(([name,n])=><div key={name} className="my-4"><div className="flex justify-between mb-1"><span>{name}</span><strong>{usd(n,2)}</strong></div><div className="h-2 rounded-full bg-stone-100"><div style={{width:`${100*n/neighbors[0][1]}%`}} className={'h-full rounded-full '+(name==='Pembroke'?'bg-teal-700':'bg-slate-400')}/></div></div>)}
    <a className={link} href="https://revenue.nh.gov/sites/g/files/ehbemt736/files/documents/2025-municipal-tax-rates.pdf">NH DRA · 2025 municipal tax rates ↗</a>
   </section>
  </div>
  <section className={card}>
   <h2 className={title}>Spending history</h2>
   <p className={note}>Compare selected town accounts. The unaudited reports combine spending with commitments, so final cash actuals are unknown here. The 2023 statement also excludes the final payable manifest.</p>
   <select aria-label="Town account" className={field+' max-w-sm'} value={dept} onChange={e=>setDept(Number(e.target.value))}>{['Police','Fire','Highways & streets'].map((name,i)=><option key={name} value={i}>{name}</option>)}</select>
   <div className="grid sm:grid-cols-2 gap-4 mt-4">{history.map(h=>{
    const [budget,used]=h.rows[dept];
    return <div className="rounded-xl bg-stone-50 p-4" key={h.year}><h3 className="font-bold text-lg">{h.year}</h3>
    <p className="flex flex-wrap justify-between text-sm my-2">Appropriation <strong>{usd(budget)}</strong></p>
    <div className="bg-stone-200 h-3 rounded-full"><div className="bg-teal-700 h-full rounded-full" style={{width:`${100*used/budget}%`}}/></div>
    <p className="flex flex-wrap justify-between text-sm my-2">Expended / encumbered <strong>{usd(used)}</strong></p>
    <a href={reports+h.source} className={link}>Town report · p. {h.page} ↗</a></div>})}</div>
   <h3 className="font-semibold mt-6">Town operating budgets · approved, not spent</h3>
   {[[2023,10671113,867],[2024,11624396,868],[2025,11588075,869]].map(([y,n,id])=><div key={y} className="flex justify-between items-center border-b border-stone-200 py-1"><a href={reports+id} className={link}>{y} town report ↗</a>{usd(n)}</div>)}
  </section>
  <section id="votes" className={card+' scroll-mt-24'}>
   <h2 className={title}>Follow the money</h2>
   <p className={note}>Selected spending and contract votes, newest first. An approval isn’t proof of payment. Open the minutes for the full motion.</p>
   <label>Search the timeline<input type="search" className={field} placeholder="Try generator, sewer or 2026…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <p role="status" className={note}>{votes.length?`${votes.length} matching ${votes.length===1?'vote':'votes'}`:'No matching votes. Try a different search.'}</p>
   <ol className="border-l border-stone-300 ml-2">{votes.map(v=><li key={v.title} className="pl-5 relative pb-5"><span className="absolute -left-1.5 top-1 h-3 w-3 bg-teal-700 rounded-full"/>
    <p className="text-sm text-stone-600"><time>{v.date}</time> · {v.board}</p>
    <h3 className="font-semibold text-lg mt-1">{v.title}</h3><p className="text-sm mt-1">{v.detail}</p>
    <span className="text-xs font-bold text-teal-800 bg-teal-50 rounded-full py-1 px-2 mr-3">Passed {v.result}</span><a className={link} href={v.url}>Meeting minutes ↗</a></li>)}</ol>
  </section>
 </div>;
}
