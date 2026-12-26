import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { answerLocal } from '../lib/ask-local.ts';
const history = JSON.parse(readFileSync(new URL('../data/tax-history/pembroke-tax-history.json', import.meta.url)));
const ask = (q, records = []) => answerLocal(q, history, records);

test('tax rate with breakdown, evidence and missing year', () => {
  const result = ask('Why did my taxes go up?');
  assert.match(result.content, /2026.*22.74.*1,000/);
  assert.match(result.content, /14.23/);
  assert.match(result.sources[0].url, /4232\/2026-Tax-Rate-Breakdown/);
  assert.match(ask('2025 tax rate').content, /13.75/);
  assert.match(ask('2027 tax rate').content, /not available/);
  assert.equal(ask('What time does the library close?'), null);
});

test('compares approved budgets, not actuals or recommendations', () => {
  const school = ask('How has school spending changed?');
  assert.match(school.content, /FY2027.*34,927,573/);
  assert.match(school.content, /1,498,226.*4.48%/);
  assert.equal(school.sources.length, 2);
  assert.match(ask('Where does the town spend money?').content, /11,588,075/);
  assert.match(ask('2026 town budget').content, /not available/);
});

test('development and street mentions link to minutes without names or addresses', () => {
  const records = [{street:'Pembroke Street', day:'2026-02-03', url:'https://www.pembroke-nh.com/AgendaCenter/1', title:'Example Person 24 Pembroke Street'}];
  const result = ask('What was discussed on Pembroke St.?', records);
  assert.equal(result.sources[0].url, records[0].url);
  assert.doesNotMatch(JSON.stringify(result), /Person|24 Pembroke/);
  assert.match(ask('What development is planned?', records).content, /not proof/);
  assert.match(ask('Development on Unknown Road?', records).content, /No matching/);
  assert.equal(ask('Trash pickup on Pembroke Street?', records), null);
});

test('Ask offers local examples, renders links and keeps local exchanges out of fallback history', () => {
  const ui = readFileSync('app/ask/AskChat.tsx', 'utf8');
  for (const route of ['/money','/development']) assert.ok(ui.includes(`href="${route}"`));
  assert.match(ui, /href=\{source.url\}/);
  assert.match(ui, /!m.local/);
  assert.ok(ui.indexOf('answerLocal(') >= 0 && ui.indexOf('answerLocal(') < ui.indexOf('fetch("\/api\/ask"'));
  const examples = ui.match(/const EXAMPLES[^=]*= (\[[^;]+\]);/)[1];
  assert.ok(JSON.parse(examples).filter(example => ask(example)).length >= 5);
});

test('projects only publish known topics; meeting mentions are street-only', async () => {
  const { discussionIndex } = await import('../lib/ask-local.ts');
  const projects = JSON.parse(readFileSync('data/development.json'));
  const rows = discussionIndex(projects, [{meeting_date:'2026-05-01',summary:'Private Name at 42 Borough Rd.',url:'https://www.pembroke-nh.com/AgendaCenter/2'}], [{street:'Borough Road'}]);
  assert.match(ask('High Street', rows).sources[0].label, /Block C replacement/);
  assert.match(ask('Borough Road', rows).sources[0].label, /Meeting/);
  assert.doesNotMatch(JSON.stringify(rows), /Private Name|42 Borough|parcel|address/);
  assert.doesNotMatch(JSON.stringify(ask('development', rows)), /Borough/);
});
