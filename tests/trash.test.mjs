import test from 'node:test';
import assert from 'node:assert/strict';
import * as lookup from '../lib/matchTrash.ts';

test('Buck Street address resolves to the published segment', () => {
  assert.equal(lookup.matchTrash('200 Buck Street'), 'Monday');
  assert.equal(lookup.matchTrash('310 buck st., Pembroke, NH 03275'), 'Thursday');
  assert.equal(lookup.matchTrash('Buck Street'), null);
  assert.equal(lookup.matchTrash('305 Buck Street'), null);
});
test('split ranges are inclusive; gaps, partial names and no service never guess', () => {
  for (const [query, day] of [
    ['202 Pembroke Hill Rd', 'Monday'], ['357 Pembroke Hill Road', 'Friday'],
    ['206 Beacon Hill Rd.', 'Thursday'], ['241 Beacon Hill Road', 'Friday'],
    ['496 Third Range Road', 'Monday'], ['562 Third Range Road', 'Friday'],
    ['242 Fourth Range Rd', 'Thursday'], ['373 Fourth Range Road', 'Friday'],
    ['7 North Pembroke Road', 'Thursday'], ['823 N. Pembroke Rd', 'Friday'],
    ['21 Pembroke St', 'Thursday'], ['Main St.', 'Wednesday'],
    ['Fourth Range Road', null], ['300 Fourth Range Road', null],
    ['302 North Pembroke Road', null], ['Commerce Way', null], ['Bu', null], ['', null],
  ]) assert.equal(lookup.matchTrash(query), day, query);
});
test('street search shows alternatives without a false first-hit reminder', () => {
  const days = q => lookup.trashLookup(q).hits.map(h => h.day);
  assert.deepEqual(days('200 Buck Street'), ['Monday']);
  assert.deepEqual(days('Buck'), ['Monday', 'Thursday']);
  assert.deepEqual(days('305 Buck St'), ['Monday', 'Thursday']);
  assert.equal(lookup.trashLookup('305 Buck St').outsideRange, true);
  assert.deepEqual(days('Commerce Way'), ['No pickup']);
  assert.deepEqual(days('200'), []);
  assert.deepEqual(days('300 Pembroke Hill'), ['Monday', 'Friday']);
  assert.equal(lookup.matchTrash('300 Pembroke Hill'), null);
  assert.equal(lookup.matchTrash('200 Buck'), 'Monday');
});
import routes from '../data/trash-routes.json' with { type: 'json' };

test('every browse label finds its published day, including aliases and comma annotations', () => {
  for (const [day, streets] of Object.entries(routes.by_day)) {
    for (const street of streets) assert.equal(lookup.matchTrash(street), day, street);
  }
});