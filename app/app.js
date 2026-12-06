import { events, tracks } from './events.js';
import { breakMinutes, checkInArrival, planFromCheckIn, travelMinutes } from './schedule.js';

const preferences = document.querySelector('#preferences');
const agenda = document.querySelector('#agenda');
const catalogue = document.querySelector('#catalogue');
const summary = document.querySelector('#summary');
const nextHeading = document.querySelector('#next-heading');
const nextMeta = document.querySelector('#next-meta');
const nextReason = document.querySelector('#next-reason');
const checkIn = document.querySelector('#check-in');
const checkInComplete = document.querySelector('#check-in-complete');
const checkInStatus = document.querySelector('#check-in-status');
const reset = document.querySelector('#check-in-reset');
const finishSession = document.querySelector('#finish-session');
const restartDay = document.querySelector('#restart-day');
const samplePosition = document.querySelector('#sample-position');
const timelinePosition = document.querySelector('#timeline-position');
const firstCheckpoint = events.find(({ id }) => id === 'prototype');
const attended = new Set([firstCheckpoint.id]);
let lastFinished = firstCheckpoint;
let recommendedSession = null;
let priority = 'community';
let answer = null;

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function clock(minutes) {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

function renderSession(event, status, state = '') {
  const row = element('li', state ? `event event--${state}` : 'event');
  if (state === 'current') row.setAttribute('aria-current', 'step');
  const timing = element('div', 'event-time');
  timing.append(element('span', 'start', clock(event.start)), element('span', 'end', `to ${clock(event.end)}`));

  const info = element('div', 'event-info');
  info.append(element('h3', '', event.title), element('p', '', `${event.kind} · ${event.location}`));
  row.append(timing, info);

  if (status) row.append(element('span', 'event-status', status));
  return row;
}

function explainNext(next, missed, position) {
  if (missed) {
    const trip = missed.session.location === position.location ? 'the break' : 'the break and walk';
    return `After ${trip}, you’d reach ${missed.session.title} at ${clock(missed.arrival)}. It starts at ${clock(missed.session.start)}.`;
  }
  if (!next) return 'No more sessions fit your available time.';
  if (next.track === priority) return 'You can arrive on time, and this session matches your priority.';
  return 'You can arrive on time and still make the rest of your agenda.';
}

function render() {
  const position = { time: lastFinished.end, location: lastFinished.location };
  const takeBreak = answer === 'yes';
  const { next, remaining, missed } = planFromCheckIn(events, priority, position, takeBreak);
  recommendedSession = next;
  const selected = new Set(remaining.map(({ id }) => id));
  if (next) selected.add(next.id);
  nextHeading.textContent = next?.title ?? 'No next session';
  nextMeta.hidden = !next;
  nextMeta.textContent = next ? `${clock(next.start)} · ${next.location}` : '';
  nextReason.textContent = explainNext(next, missed, position);
  finishSession.hidden = !next;
  samplePosition.textContent = `Finished ${lastFinished.title} · ${clock(position.time)} · ${position.location}`;
  timelinePosition.textContent = `${clock(position.time)} · ${position.location}${takeBreak ? ` · Break until ${clock(position.time + breakMinutes)}` : ''}`;
  restartDay.hidden = attended.size === 1;
  summary.textContent = remaining.length === 1 ? '1 later session' : `${remaining.length} later sessions`;
  agenda.replaceChildren(...remaining.map((event) => renderSession(event, event.track === priority ? 'Priority' : '')));
  catalogue.replaceChildren(...events.map((event) => {
    if (event.id === lastFinished.id) return renderSession(event, 'You are here', 'current');
    if (attended.has(event.id)) return renderSession(event, 'Attended');
    if (event.start < position.time) return renderSession(event, event.end <= position.time ? 'Ended' : 'Started', 'unavailable');
    if (checkInArrival(event, position, takeBreak) > event.start) return renderSession(event, 'Can’t reach in time', 'unavailable');
    if (event.id === next?.id) return renderSession(event, 'Next up', 'next');
    return renderSession(event, selected.has(event.id) ? 'In plan' : '');
  }));

  checkIn.hidden = answer !== null || !next;
  checkInComplete.hidden = answer === null;
  const feedback = { yes: 'Break added.', no: 'Plan confirmed.', skip: 'Check-in skipped.' };
  checkInStatus.textContent = feedback[answer] ?? '';
}

for (const [value, label] of Object.entries(tracks)) {
  const choice = element('label', 'choice');
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'priority';
  input.value = value;
  input.checked = value === priority;
  choice.append(input, element('span', '', label));
  preferences.append(choice);
}

preferences.addEventListener('change', (event) => {
  priority = event.target.value;
  render();
});
checkIn.addEventListener('click', (event) => {
  const choice = event.target.closest('button[data-answer]');
  if (!choice) return;
  answer = choice.dataset.answer;
  render();
  nextHeading.focus();
});
reset.addEventListener('click', () => {
  answer = null;
  render();
  checkIn.querySelector('button').focus();
});
finishSession.addEventListener('click', () => {
  if (!recommendedSession) return;
  lastFinished = recommendedSession;
  attended.add(lastFinished.id);
  answer = null;
  render();
  nextHeading.focus();
});
restartDay.addEventListener('click', () => {
  lastFinished = firstCheckpoint;
  attended.clear();
  attended.add(firstCheckpoint.id);
  answer = null;
  render();
  nextHeading.focus();
});
document.querySelector('#check-in-question').textContent = `Need a ${breakMinutes}-minute break?`;
document.querySelector('#catalogue-count').textContent = `${events.length} sessions on the sample day`;
document.querySelector('#travel-note').textContent = `Includes ${travelMinutes} minutes between different venues.`;
render();
