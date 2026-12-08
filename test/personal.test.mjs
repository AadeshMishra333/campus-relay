import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activityFromFields, keywords, saveActivity } from '../app/personal.js';
import { planFromCheckIn } from '../app/schedule.js';

const fields = { title: 'React Lab', location: 'Tech Hub', start: '10:00', end: '11:00', description: 'Build components', tags: ' React, teamwork, react ' };

test('editing one date preserves the other and survives JSON round trips', () => {
  const original = activityFromFields(fields, 'first');
  let days = saveActivity({}, '2026-12-06', original);
  days = saveActivity(days, '2026-12-07', { ...original, id: 'second', title: 'Second day' });
  days = saveActivity(days, '2026-12-06', { ...original, title: 'React Lab updated' });
  const restored = JSON.parse(JSON.stringify(days));
  assert.deepEqual(restored['2026-12-06'].map(({ title }) => title), ['React Lab updated']);
  assert.deepEqual(restored['2026-12-07'].map(({ title }) => title), ['Second day']);
  assert.deepEqual(restored['2026-12-06'][0].tags, ['react', 'teamwork']);
});

test('invalid times and whitespace-only titles cannot enter a personal schedule', () => {
  assert.throws(() => activityFromFields({ ...fields, end: '09:00' }, 'first'), /end must be after/);
  assert.throws(() => activityFromFields({ ...fields, start: '25:00' }, 'first'), /end must be after/);
  assert.throws(() => activityFromFields({ ...fields, title: '  ' }, 'first'), /title and a venue/);
});

test('changing goal keywords reorders conflicting activities while keeping travel feasible', () => {
  const react = activityFromFields(fields, 'react');
  const career = activityFromFields({ ...fields, location: 'Hall', tags: 'careers' }, 'career');
  const meetup = activityFromFields({ ...fields, start: '11:05', end: '12:00', tags: '' }, 'meetup');
  const activities = [react, career, meetup];
  const beforeFirst = { time: 0, location: null };
  const reactPlan = planFromCheckIn(activities, keywords('React'), beforeFirst, false);
  assert.equal(reactPlan.next.id, 'react');
  assert.deepEqual(reactPlan.remaining.map(({ id }) => id), ['meetup']);
  const careerPlan = planFromCheckIn(activities, keywords('CAREERS'), beforeFirst, false);
  assert.equal(careerPlan.next.id, 'career');
  assert.deepEqual(careerPlan.remaining, []);
});

test('an activity matching more selected tags wins a conflict', () => {
  const single = activityFromFields({ ...fields, tags: 'react' }, 'single');
  const double = activityFromFields({ ...fields, tags: 'react, teamwork' }, 'double');
  const result = planFromCheckIn([single, double], keywords('react, teamwork'), { time: 0, location: null }, false);
  assert.equal(result.next.id, 'double');
});
