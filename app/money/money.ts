const town = 'https://www.pembroke-nh.com/';
export const rates = {
  2026: { parts: [1423,573,174,104], date:'Nov 4, 2026', source:town+'DocumentCenter/View/4232/2026-Tax-Rate-Breakdown' },
  2025: { parts: [1375,542,158,109], date:'Oct 22, 2025', source:town+'DocumentCenter/View/248/2025-Tax-Rate-Breakdown' }
};
export type Year = keyof typeof rates;
export function estimate(raw:string,year:Year){
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw.trim())) return null;
  const value = Number(raw.replaceAll(',',''));
  if(value<=0 || !Number.isSafeInteger(value*2274)) return null;
  const parts=rates[year].parts;
  const dollars=(cents:number)=>Math.round(value*cents/1000)/100;
  return {total:dollars(parts.reduce((a,b)=>a+b)),parts:parts.map(dollars)};
}
export const valuation = 1269825496;
export function scenario(raw:string,change:string){
  if(!estimate(raw,2026) || !/^-?\d+$/.test(change) || !Number.isSafeInteger(Number(change))) return null;
  return Math.round(Number(raw.replaceAll(',',''))*Number(change)/valuation*100)/100;
}
const minutes=town+'AgendaCenter/ViewFile/Minutes/';
const votes=[
  {date:'2026-07-15',title:'Electricity contract',detail:'Constellation Energy · Five years, capped at 10.677¢ per kWh. Total cost depends on usage.',result:'4–0',url:minutes+'_07152026-335'},
  {date:'2026-06-03',title:'Dump truck and accessories',detail:'Authorized a $312,250 withdrawal from the Town Equipment Capital Reserve Fund.',result:'5–0',url:minutes+'_06032026-289'},
  {date:'2026-06-03',title:'Hazard mitigation contract',detail:'Central NH Regional Planning Commission · The town would seek 50% reimbursement. Amount received unknown.',result:'5–0',url:minutes+'_06032026-289'},
  {date:'2026-03-18',title:'Generator monitoring contracts',detail:'Milton Cat · Annual monitoring approved. Price not stated in the motion.',result:'5–0',url:minutes+'_03182026-146'},
  {date:'2025-06-16',title:'Sewer main replacement',detail:'Advanced · Quote accepted for 82 feet of pipe, capped at $31,675.',result:'',url:minutes+'_06162025-109'},
  {date:'2025-02-18',title:'Snow blower purchase',detail:'Greenland Equipment · Ariens Deluxe purchase capped at $1,500.',result:'',url:minutes+'_02182025-104'}
].map(v=>({...v,board:v.date.startsWith('2025')?'Sewer Commission':'Board of Selectmen'}));
const normalize=(s:string)=>s.trim().toLowerCase().replaceAll(',','');
export function findVotes(q:string){
 return votes.filter(v=>normalize([v.date,v.title,v.detail,v.board].join(' ')).includes(normalize(q)));
}
