import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshot} from '../app/alerts/snapshot.ts';
import {digest} from '../app/alerts/feed.ts';
import {discussionIndex,answerLocal} from '../lib/ask-local.ts';
import {householdDecisions,relevant} from '../lib/resident.ts';
import routes from '../data/streets.json' with {type:'json'};
const sales=snapshot();
const find=street=>digest(sales,{topics:['Qualified sales'],streets:[street],read:[]},'2026-12-26').matches;
test('route labels resolve sales without suffix collisions',()=>{
 for(const s of ['Pembroke Street (Route 3)','Route 3 (Pembroke Street)']) assert(find(s).some(x=>x.title.includes('526 PEMBROKE ST')));
 assert(!find('Borough Road').some(x=>x.title.includes('OLD BOROUGH RD')));
 assert(find('Old Borough Road').some(x=>x.title.includes('440 OLD BOROUGH RD')));
});
test('street identity across meeting search and resident decisions',()=>{
 const streets=routes.streets;
 const entries=['Old Borough Rd','Pembroke St','4th Range Road'].map((summary,i)=>({summary,meeting_date:'2026-11-01',url:`https://www.pembroke-nh.com/${i}`}));
 const records=discussionIndex([],entries,streets);
 const ask=q=>answerLocal(q,{years:[]},records).sources;
 assert.equal(ask('Borough Road').length,0);
 const decisions=householdDecisions(entries.map(e=>({subject:e.summary,date:e.meeting_date,outcome:'passed',url:e.url})),streets);
 for(const [i,name] of ['Old Borough Road','Pembroke Street','Fourth Range Road'].entries()){
 assert.deepEqual(ask(name).map(s=>s.url),[entries[i].url]);
 assert.equal(relevant(decisions,'123 '+name)[0]?.url,entries[i].url);
 }
});
