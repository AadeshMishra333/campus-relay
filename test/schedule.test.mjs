import assert from 'node:assert/strict';
import { test } from 'node:test';
import { events } from '../app/events.js';
import { checkInArrival, conflictReason, makePlan, planFromCheckIn } from '../app/schedule.js';

const ids = (plan) => plan.map(({ id }) => id);

test('an explicit activity choice replaces both an overlap and a walking conflict', () => {
  const first = { id: 'first', start: 600, end: 630, location: 'Hall', track: 'community' };
  const second = { id: 'second', start: 650, end: 680, location: 'Hall', track: 'community' };
  const choice = { id: 'choice', start: 635, end: 670, location: 'Lab', track: 'build' };
  const later = { id: 'later', start: 690, end: 720, location: 'Hall', track: 'community' };
  const sessions = [first, second, choice, later];
  assert.deepEqual(ids(makePlan(sessions, 'community')), ['first', 'second', 'later']);
  assert.match(conflictReason(choice, first), /Only 5 minutes/);
  assert.equal(conflictReason(second, choice), 'Times overlap');
  assert.equal(conflictReason(choice, later), null);
  const result = planFromCheckIn(sessions, 'community', { time: 600, location: 'Hall' }, false, new Set(), new Set(['choice']));
  assert.deepEqual(ids([result.next, ...result.remaining]), ['choice', 'later']);
});

test('switching priorities changes the whole schedule using the same catalogue', () => {
  assert.deepEqual(ids(makePlan(events, 'build')), ['prototype', 'deploy', 'portfolio', 'club']);
  assert.deepEqual(ids(makePlan(events, 'community')), ['prototype', 'design', 'open-demo', 'club']);
  assert.deepEqual(ids(makePlan(events, 'career')), ['mentor', 'deploy', 'portfolio', 'club']);
});

test('a 10-minute trip fits, a 9-minute trip fails, and staying put takes no travel time', () => {
  const first = { id: 'first', start: 10, end: 60, location: 'Lab', track: 'build' };
  const next = { id: 'next', start: 70, end: 85, location: 'Hall', track: 'build' };
  assert.deepEqual(ids(makePlan([next, first], 'build')), ['first', 'next']);
  assert.deepEqual(ids(makePlan([first, { ...next, start: 69 }], 'build')), ['first']);
  assert.deepEqual(ids(makePlan([first, { ...next, start: 60, location: 'Lab' }], 'build')), ['first', 'next']);
});

test('an empty catalogue produces an empty plan', () => {
  assert.deepEqual(makePlan([], 'build'), []);
});

test('the 11:00 check-in changes the next session when a break makes the walk too late', () => {
  const position = { time: 660, location: 'Maker Lab' };
  const before = planFromCheckIn(events, 'community', position, false);
  assert.equal(before.next.id, 'design');
  assert.equal(before.missed, null);

  const after = planFromCheckIn(events, 'community', position, true);
  assert.equal(after.next.id, 'deploy');
  assert.equal(after.missed.session.id, 'design');
  assert.equal(after.missed.arrival, 680);
  assert.deepEqual(ids(after.remaining), ['open-demo', 'club']);
});

test('timeline reachability includes the break and accepts an arrival exactly at the start', () => {
  const position = { time: 660, location: 'Maker Lab' };
  const design = events.find(({ id }) => id === 'design');
  assert.equal(checkInArrival(design, position, false), design.start);
  assert.equal(checkInArrival(design, position, true), design.start + 10);
  assert.equal(checkInArrival({ location: position.location }, position, true), 670);
});

test('skipping the next or a later session replans from the same checkpoint', () => {
  const position = { time: 660, location: 'Maker Lab' };
  const skipped = new Set(['design', 'club']);
  const result = planFromCheckIn(events, 'community', position, false, skipped);
  assert.equal(result.next.id, 'deploy');
  assert.deepEqual(ids(result.remaining), ['open-demo']);
  assert.equal(position.time, 660);

  skipped.delete('design');
  assert.equal(planFromCheckIn(events, 'community', position, false, skipped).next.id, 'design');
  assert.equal(planFromCheckIn(events, 'community', position, true, skipped).next.id, 'deploy');
});

test('a session in the same venue can start as soon as the break ends', () => {
  const session = { id: 'local', start: 670, end: 700, location: 'Maker Lab', track: 'build' };
  const result = planFromCheckIn([session], 'build', { time: 660, location: 'Maker Lab' }, true);
  assert.equal(result.next.id, 'local');
});

test('a break that leaves no reachable sessions returns an empty agenda', () => {
  const result = planFromCheckIn(events, 'community', { time: 860, location: 'Student Commons' }, true);
  assert.equal(result.next, null);
  assert.deepEqual(result.remaining, []);
  assert.equal(result.missed.session.id, 'club');
});

test('a finished recommendation supplies the time and venue for the next check-in', () => {
  const first = planFromCheckIn(events, 'community', { time: 660, location: 'Maker Lab' }, true).next;
  assert.equal(first.id, 'deploy');
  const nextCheckIn = { time: first.end, location: first.location };
  const result = planFromCheckIn(events, 'community', nextCheckIn, false);
  assert.equal(result.next.id, 'open-demo');
  assert.deepEqual(ids(result.remaining), ['club']);

  const last = result.remaining[0];
  const endOfDay = planFromCheckIn(events, 'community', { time: last.end, location: last.location }, false);
  assert.equal(endOfDay.next, null);
  assert.deepEqual(endOfDay.remaining, []);
});
