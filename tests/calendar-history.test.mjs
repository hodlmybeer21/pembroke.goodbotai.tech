import test from 'node:test';
import assert from 'node:assert/strict';
import * as history from '../lib/calendar-history.ts';
import governance from '../data/governance-summary.json' with { type: 'json' };
const { previousRecord } = history;

test('latest earlier motion for the same board links to the source minutes', () => {
  const records = governance.motions.filter(m => m.url);
  const result = previousRecord('Select Board Meeting', '2026-12-16', records);
  assert.equal(result?.committee, 'Board of Selectmen');
  assert.match(result.url, /Minutes/);
  assert.equal(result.date, records.filter(r => r.committee === result.committee && r.date < '2026-12-16').map(r => r.date).sort().at(-1));
  assert.equal(previousRecord('Planning Board Workshop', '2025-01-14', records), null);
  assert.equal(previousRecord('Planning Board Workshop', '2026-12-16', records).committee, 'Planning Board');
  assert.equal(previousRecord('Energy Committee Meeting', '2026-12-16', records), null);
});
test('agenda is labeled as such and cannot displace earlier minutes; no invented record', () => {
  const agenda = {committee: 'Conservation Commission', date: '2026-05-01', url: '/agenda', doc_type: 'Agenda', summary: 'Open business'};
  const minutes = {...agenda, date: '2026-04-01', url: '/minutes', doc_type: 'Minutes'};
  const lookup = docs => history.meetingHistory('Conservation Commission Meeting', '2026-12-01', docs);
  assert.equal(lookup([agenda])?.label, 'Earlier agenda (not decisions)');
  assert.equal(lookup([minutes, agenda]).url, '/minutes');
  assert.equal(lookup([]), null);
});