import { events, tracks } from './events.js';
import { setupEditor } from './editor.js';
import { breakMinutes, checkInArrival, matchesGoal, matchingTags, planFromCheckIn, travelMinutes } from './schedule.js';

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
const catalogueCount = document.querySelector('#catalogue-count');
const samplePriority = document.querySelector('#sample-priority');
const agendaPanel = document.querySelector('.agenda');
const firstCheckpoint = events.find(({ id }) => id === 'prototype');
const attended = new Set([firstCheckpoint.id]);
let schedule = { isPersonal: false, date: '', goal: [], activities: [] };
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

function renderSession(event, status, state = '', editable = false) {
  const row = element('li', state ? `event event--${state}` : 'event');
  if (state === 'current') row.setAttribute('aria-current', 'step');
  const timing = element('div', 'event-time');
  timing.append(element('span', 'start', clock(event.start)), element('span', 'end', `to ${clock(event.end)}`));

  const info = element('div', 'event-info');
  info.append(element('h3', '', event.title), element('p', '', event.kind ? event.kind + ' · ' + event.location : event.location));
  if (editable) {
    if (event.description) info.append(element('p', 'activity-note', event.description));
    if (event.tags.length) info.append(element('p', 'activity-tags', event.tags.join(' · ')));
    const edit = element('button', 'action-button edit-activity', 'Edit');
    edit.type = 'button';
    edit.dataset.activityId = event.id;
    edit.setAttribute('aria-label', 'Edit ' + event.title);
    info.append(edit);
  }
  row.append(timing, info);

  if (status) row.append(element('span', 'event-status', status));
  return row;
}

function explainNext(next, missed, position, goal) {
  if (missed) {
    const trip = missed.session.location === position.location ? 'the break' : 'the break and walk';
    return `After ${trip}, you’d reach ${missed.session.title} at ${clock(missed.arrival)}. It starts at ${clock(missed.session.start)}.`;
  }
  if (!next) return 'No more sessions fit your available time.';
  const tags = matchingTags(next, goal);
  if (tags.length) return 'Matches your goal · ' + tags.join(', ');
  if (matchesGoal(next, goal)) return 'You can arrive on time, and this session matches your priority.';
  return 'You can arrive on time and still make the rest of your agenda.';
}

function render() {
  const { isPersonal, date, goal, activities } = schedule;
  const sessions = isPersonal ? activities : events;
  const target = isPersonal ? goal : priority;
  const position = { time: lastFinished?.end ?? 0, location: lastFinished?.location ?? null };
  const takeBreak = answer === 'yes';
  const { next, remaining, missed } = planFromCheckIn(sessions, target, position, takeBreak);
  recommendedSession = next;
  const selected = new Set(remaining.map(({ id }) => id));
  if (next) selected.add(next.id);
  const empty = isPersonal && sessions.length === 0;
  nextHeading.textContent = next?.title ?? (empty ? 'Your day is empty' : 'No next session');
  nextMeta.hidden = !next;
  nextMeta.textContent = next ? `${clock(next.start)} · ${next.location}` : '';
  nextReason.textContent = empty ? 'Add an activity to start planning this date.' : explainNext(next, missed, position, target);
  finishSession.hidden = !next;
  samplePosition.textContent = lastFinished ? `Finished ${lastFinished.title} · ${clock(position.time)} · ${position.location}` : 'Before your first activity';
  const checkpoint = lastFinished ? clock(position.time) + ' · ' + position.location : 'Start of day';
  timelinePosition.textContent = checkpoint + (takeBreak ? ' · Break until ' + clock(position.time + breakMinutes) : '');
  const count = sessions.length;
  catalogueCount.textContent = isPersonal ? `${count} ${count === 1 ? 'activity' : 'activities'} on ${date}` : `${count} sessions on the sample day`;
  samplePriority.hidden = isPersonal;
  agendaPanel.hidden = empty;
  restartDay.hidden = attended.size === (isPersonal ? 0 : 1);
  restartDay.textContent = isPersonal ? 'Restart this day' : 'Restart sample day';
  summary.textContent = remaining.length === 1 ? '1 later session' : `${remaining.length} later sessions`;
  agenda.replaceChildren(...remaining.map((event) => renderSession(event, matchesGoal(event, target) ? 'Priority' : '')));
  catalogue.replaceChildren(...sessions.map((event) => {
    const row = (label, style) => renderSession(event, label, style, isPersonal);
    if (event.id === lastFinished?.id) return row('You are here', 'current');
    if (attended.has(event.id)) return row('Attended');
    if (event.start < position.time) return row(event.end <= position.time ? 'Ended' : 'Started', 'unavailable');
    if (checkInArrival(event, position, takeBreak) > event.start) return row('Can’t reach in time', 'unavailable');
    if (event.id === next?.id) return row('Next up', 'next');
    return row(selected.has(event.id) ? 'In plan' : '');
  }));

  checkIn.hidden = answer !== null || !next || !lastFinished;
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
function resetProgress() {
  lastFinished = schedule.isPersonal ? null : firstCheckpoint;
  attended.clear();
  if (lastFinished) attended.add(lastFinished.id);
  answer = null;
}

restartDay.addEventListener('click', () => {
  resetProgress();
  render();
  nextHeading.focus();
});
document.querySelector('#check-in-question').textContent = `Need a ${breakMinutes}-minute break?`;
document.querySelector('#travel-note').textContent = `Includes ${travelMinutes} minutes between different venues.`;
const editActivity = setupEditor((nextSchedule) => {
  const dayChanged = schedule.isPersonal !== nextSchedule.isPersonal ||
    (nextSchedule.isPersonal && (schedule.date !== nextSchedule.date || schedule.activities !== nextSchedule.activities));
  schedule = nextSchedule;
  if (dayChanged) resetProgress();
  render();
});
catalogue.addEventListener('click', (event) => {
  const edit = event.target.closest('button[data-activity-id]');
  if (edit) editActivity(edit.dataset.activityId);
});
