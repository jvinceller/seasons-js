// Schedule logic tests: node test.js
const test = require('node:test');
const assert = require('node:assert');
const { _internals: s } = require('./seasons.js');

const at = (v) => new Date(v);
const day = (d) => `${d.getMonth() + 1}-${d.getDate()}`;

test('Easter Sunday', () => {
  assert.equal(day(s.easterSunday(2026)), '4-5');
  assert.equal(day(s.easterSunday(2027)), '3-28');
  assert.equal(day(s.easterSunday(2028)), '4-16');
});

test('full moon within 15 minutes of published times', () => {
  for (const known of ['2026-01-03T10:03Z', '2026-12-24T01:28Z']) {
    assert.ok(s.hoursFromFullMoon(at(known)) < 0.25, known + ' off by ' + s.hoursFromFullMoon(at(known)) + ' h');
  }
});

test('date range wrapping New Year', () => {
  const w = { dates: [['12-01', '02-15']] };
  assert.ok(s.matches(w, at('2026-12-21T12:00')));
  assert.ok(s.matches(w, at('2027-02-15T23:00')));
  assert.ok(!s.matches(w, at('2027-02-16T00:01')));
});

test('overnight window belongs to the evening it starts', () => {
  const w = { dates: [['12-31', '12-31']], time: ['18:00', '02:00'] };
  assert.ok(s.matches(w, at('2026-12-31T23:59')));
  assert.ok(s.matches(w, at('2027-01-01T01:00')));
  assert.ok(!s.matches(w, at('2026-12-31T01:00')));
  assert.ok(!s.matches(w, at('2027-01-01T03:00')));
});

test('southern hemisphere shifts seasonal effects only', () => {
  const w = { dates: [['06-21', '09-10']] };
  assert.ok(s.matches(w, at('2027-01-15T12:00'), 'south', true));
  assert.ok(!s.matches(w, at('2027-01-15T12:00'), 'south', false));
});

test('Easter offsets', () => {
  const w = { easter: [-7, 1] };
  assert.ok(s.matches(w, at('2027-03-21T09:00')));
  assert.ok(s.matches(w, at('2027-03-29T23:00')));
  assert.ok(!s.matches(w, at('2027-03-30T00:30')));
});

test('holidays on moving dates', () => {
  assert.equal(day(s.nthWeekday(2027, 11, 4, 4)), '11-25'); // Thanksgiving
  assert.equal(day(s.nthWeekday(2027, 5, 0, 2)), '5-9');    // Mother's Day
  assert.equal(day(s.nthWeekday(2027, 6, 0, 3)), '6-20');   // Father's Day
});

test('regions', () => {
  const Seasons = require('./seasons.js');
  const { _internals } = Seasons;
  assert.ok(_internals.matches({ on: ['2027-02-06'], span: [-1, 2] }, at('2027-02-08T12:00')));
});
