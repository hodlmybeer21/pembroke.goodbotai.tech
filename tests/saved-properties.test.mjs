import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load = () => import('../app/properties/saved-properties.ts');
function store(){
  const data=new Map();
  return {data,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
}
test('reading is opt-in safe; explicit saves persist only unique IDs across visits',async()=>{
  const {readSaved,writeSaved}=await load();
  const db=store();
  assert.deepEqual(readSaved(()=>db),[]);
  assert.equal(db.data.size,0);
  writeSaved(()=>db,['001','002','001']);
  assert.deepEqual([...db.data.values()],['["001","002"]']);
  assert.deepEqual(readSaved(()=>db),['001','002']);
});
test('remove one and clear all leave unrelated storage alone',async()=>{
  const {writeSaved,readSaved}=await load();
  const db=store(); db.setItem('other','keep');
  writeSaved(()=>db,['a','b']);
  writeSaved(()=>db,['b']);
  assert.deepEqual(readSaved(()=>db),['b']);
  writeSaved(()=>db,[]);
  assert.deepEqual([...db.data],[['other','keep']]);
});
test('blocked access, corrupted data and quota failures are explicit, not false successes',async()=>{
  const {writeSaved,readSaved}=await load();
  const blocked=()=>{throw new Error('Denied')};
  assert.equal(readSaved(blocked),null);
  assert.equal(writeSaved(blocked,[]),false);
  const db=store();
  for(const value of ['{','{}','[1]','[""]']) assert.equal(readSaved(()=>({...db,getItem:()=>value})),null);
  assert.equal(writeSaved(()=>db,['old']),true);
  assert.equal(writeSaved(()=>({...db,setItem:blocked}),['new']),false);
  assert.deepEqual(readSaved(()=>db),['old']);
});
test('directory offers local saving separately from comparison and reopens via the existing filtered selection handler',()=>{
  const source=readFileSync('app/properties/Directory.tsx','utf8');
  assert.ok(source.includes('Saved properties'));
  assert.ok(source.includes('this browser only'));
  assert.ok(source.includes('toggleSaved(selected.id)'));
  assert.ok(source.includes('choose(record)'));
  assert.ok(source.includes('Clear all saved'));
  for(const route of ['/money','/development']) assert.ok(source.includes(`href="${route}"`));
});
