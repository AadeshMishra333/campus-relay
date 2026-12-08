import { events, tracks } from './events.js';
import { setupEditor } from './editor.js';
import { breakMinutes, checkInArrival, conflictReason, matchesGoal, matchingTags, planFromCheckIn, travelMinutes } from './schedule.js';

const preferences = document.querySelector('#preferences');
const agenda = document.querySelector('#agenda');
const catalogue = document.querySelector('#catalogue');
const timelinePanel = document.querySelector('.catalogue');
const timelineLink = document.querySelector('#view-timeline');
const summary = document.querySelector('#summary');
const nextHeading = document.querySelector('#next-heading');
const nextMeta = document.querySelector('#next-meta');
const nextReason = document.querySelector('#next-reason');
const planPriorities = document.querySelector('#plan-priorities');
const sessionFeedback = document.querySelector('#session-feedback');
const checkIn = document.querySelector('#check-in');
const checkInComplete = document.querySelector('#check-in-complete');
const checkInStatus = document.querySelector('#check-in-status');
const reset = document.querySelector('#check-in-reset');
const finishSession = document.querySelector('#finish-session');
const skipSession = document.querySelector('#skip-session');
const restartDay = document.querySelector('#restart-day');
const samplePosition = document.querySelector('#sample-position');
const timelinePosition = document.querySelector('#timeline-position');
const catalogueCount = document.querySelector('#catalogue-count');
const samplePriority = document.querySelector('#sample-priority');
const agendaPanel = document.querySelector('.agenda');
const conflictDialog = document.querySelector('#attendance-conflicts');
const conflictIntro = document.querySelector('#conflict-intro');
const conflictList = document.querySelector('#conflict-list');
const firstCheckpoint = events.find(({ id }) => id === 'prototype');
const attended = new Set([firstCheckpoint.id]);
const skipped = new Set();
const chosen = new Set();
let pendingChoice;
let attendanceOptions = [];
let plannedSessions = [];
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

function sessionAction(action, event) {
  const button = element('button', 'action-button row-action', action);
  button.type = 'button';
  button.dataset.sessionAction = action;
  button.dataset.sessionId = event.id;
  button.setAttribute('aria-label', action + (action === 'Choose this session' ? ': ' : ' ') + event.title);
  return button;
}

function renderSession(event, status, { state = '', editable = false, action } = {}) {
  const row = element('li', state ? `event event--${state}` : 'event');
  if (state === 'current') row.setAttribute('aria-current', 'step');
  const timing = element('div', 'event-time');
  timing.append(element('span', 'start', clock(event.start)), element('span', 'end', `to ${clock(event.end)}`));

  const info = element('div', 'event-info');
  info.append(element('h3', '', event.title), element('p', '', event.kind ? event.kind + ' · ' + event.location : event.location));
  if (editable) {
    if (event.description) info.append(element('p', 'activity-note', event.description));
    if (event.tags.length) info.append(element('p', 'activity-tags', event.tags.join(' · ')));
    info.append(sessionAction('Edit', event));
  }
  if (action) info.append(sessionAction(action, event));
  row.append(timing, info);

  if (status) row.append(element('span', 'event-status', status));
  return row;
}

function explainNext(next, remaining, missed, position, goal) {
  if (missed) {
    const trip = missed.session.location === position.location ? 'the break' : 'the break and walk';
    const outcome = next ? 'You can still reach this session on time.' : 'No later session fits your available time.';
    return `After ${trip}, you’d arrive at ${missed.session.location} at ${clock(missed.arrival)}, after ${missed.session.title} starts at ${clock(missed.session.start)}. ${outcome}`;
  }
  if (!next) return 'No more sessions fit your available time.';
  const tags = matchingTags(next, goal);
  if (tags.length) return 'Matches your goal · ' + tags.join(', ');
  if (matchesGoal(next, goal)) return 'You can arrive on time, and this session matches your priority.';
  if (Array.isArray(goal) && goal.length) {
    const later = remaining.find((event) => matchesGoal(event, goal));
    if (later) return 'This session fits before ' + later.title + ', which matches ' + matchingTags(later, goal).join(', ') + '.';
    return 'This session fits. No remaining planned sessions match your active priorities.';
  }
  return 'You can arrive on time and still make the rest of your agenda.';
}

function render() {
  const { isPersonal, date, goal, activities } = schedule;
  const sessions = isPersonal ? activities : events;
  const target = isPersonal ? goal : priority;
  const position = { time: lastFinished?.end ?? 0, location: lastFinished?.location ?? null };
  const takeBreak = answer === 'yes';
  const uncompleted = isPersonal ? sessions.filter((event) => !attended.has(event.id)) : sessions;
  const { next, remaining, missed } = planFromCheckIn(uncompleted, target, position, takeBreak, skipped, chosen);
  recommendedSession = next;
  const selected = new Set(remaining.map(({ id }) => id));
  if (next) selected.add(next.id);
  plannedSessions = uncompleted.filter((event) =>
    selected.has(event.id) || (chosen.has(event.id) && event.start >= position.time));
  attendanceOptions = uncompleted.filter((event) => !skipped.has(event.id) &&
    checkInArrival(event, position, takeBreak) <= event.start);
  const empty = isPersonal && sessions.length === 0;
  nextHeading.textContent = next?.title ?? (empty ? 'Your day is empty' : 'No next session');
  nextMeta.hidden = !next;
  nextMeta.textContent = next ? `${clock(next.start)} · ${next.location}` : '';
  nextReason.textContent = empty ? 'Add an activity to start planning this date.' : explainNext(next, remaining, missed, position, target);
  if (chosen.has(next?.id)) nextReason.textContent = 'You chose this session. ' + nextReason.textContent;
  planPriorities.hidden = !isPersonal;
  planPriorities.textContent = goal.length ? 'Active priorities · ' + goal.join(', ') : 'No active priority tags';
  finishSession.hidden = !next;
  skipSession.hidden = !next;
  const checkpoint = lastFinished ? clock(position.time) + ' · ' + position.location : 'Start of day';
  samplePosition.textContent = !isPersonal && lastFinished === firstCheckpoint
    ? 'Sample starts at ' + checkpoint
    : lastFinished ? 'After ' + lastFinished.title + ' · ' + checkpoint : 'Before your first activity';
  timelinePosition.textContent = checkpoint + (takeBreak ? ' · Break until ' + clock(position.time + breakMinutes) : '');
  const count = sessions.length;
  catalogueCount.textContent = isPersonal ? `${count} ${count === 1 ? 'activity' : 'activities'} on ${date}` : `${count} sessions on the sample day`;
  samplePriority.hidden = isPersonal;
  agendaPanel.hidden = empty;
  timelinePanel.hidden = empty;
  timelineLink.hidden = empty;
  restartDay.hidden = chosen.size === 0 && skipped.size === 0 && attended.size === (isPersonal ? 0 : 1);
  restartDay.textContent = isPersonal ? 'Restart this day' : 'Restart sample day';
  summary.textContent = remaining.length === 1 ? '1 later session' : `${remaining.length} later sessions`;
  agenda.replaceChildren(...remaining.map((event) => {
    const status = chosen.has(event.id) ? 'Chosen' : matchesGoal(event, target) ? 'Priority' : '';
    return renderSession(event, status, { action: 'Skip' });
  }));
  const plannedChoices = attendanceOptions.filter((event) => selected.has(event.id) && chosen.has(event.id));
  catalogue.replaceChildren(...sessions.map((event) => {
    const row = (label, state, action) => renderSession(event, label, { state, editable: isPersonal, action });
    if (event.id === lastFinished?.id) return row('You are here', 'current');
    if (attended.has(event.id)) return row('Attended');
    if (skipped.has(event.id)) return row('Skipped', 'unavailable', 'Restore');
    if (chosen.has(event.id)) return row(selected.has(event.id) ? 'Chosen' : 'Choice unavailable', 'next', 'Clear choice');
    if (event.start < position.time) return row(event.end <= position.time ? 'Ended' : 'Started', 'unavailable');
    if (checkInArrival(event, position, takeBreak) > event.start) return row('Can’t reach in time', 'unavailable');
    if (event.id === next?.id) return row('Next up', 'next', 'Choose this session');
    const conflict = plannedChoices.some((choice) => conflictReason(choice, event));
    return row(conflict ? 'Conflicts with choice' : selected.has(event.id) ? 'In plan' : '', conflict ? 'unavailable' : '', 'Choose this session');
  }));

  checkIn.hidden = answer !== null || !next || !lastFinished;
  checkInComplete.hidden = answer === null;
  const feedback = { yes: 'Break added.', no: 'Plan kept.', skip: 'Check-in dismissed.' };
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
  (checkIn.hidden ? nextHeading : checkIn.querySelector('button')).focus();
});
finishSession.addEventListener('click', () => {
  if (!recommendedSession) return;
  lastFinished = recommendedSession;
  attended.add(lastFinished.id);
  chosen.delete(lastFinished.id);
  answer = null;
  sessionFeedback.textContent = '';
  render();
  nextHeading.focus();
});

function setSkipped(session, shouldSkip) {
  if (shouldSkip) {
    skipped.add(session.id);
    chosen.delete(session.id);
  }
  else skipped.delete(session.id);
  sessionFeedback.textContent = (shouldSkip ? 'Skipped ' : 'Restored ') + session.title + '.';
  render();
  nextHeading.focus();
}

skipSession.addEventListener('click', () => {
  if (recommendedSession) setSkipped(recommendedSession, true);
});
agenda.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-session-id]');
  const session = (schedule.isPersonal ? schedule.activities : events).find(({ id }) => id === button?.dataset.sessionId);
  if (session) setSkipped(session, true);
});

function resetProgress() {
  lastFinished = schedule.isPersonal ? null : firstCheckpoint;
  attended.clear();
  skipped.clear();
  chosen.clear();
  if (lastFinished) attended.add(lastFinished.id);
  answer = null;
  sessionFeedback.textContent = '';
}

restartDay.addEventListener('click', () => {
  resetProgress();
  render();
  nextHeading.focus();
});
document.querySelector('#take-break').textContent = `Take a ${breakMinutes}-minute break`;
document.querySelector('#travel-note').textContent = `Includes ${travelMinutes} minutes between different venues.`;
const editActivity = setupEditor((nextSchedule) => {
  const dayChanged = schedule.isPersonal !== nextSchedule.isPersonal ||
    (nextSchedule.isPersonal && schedule.date !== nextSchedule.date);
  schedule = nextSchedule;
  if (dayChanged) resetProgress();
  render();
});

function attend(session, conflicts = []) {
  for (const { event } of conflicts) chosen.delete(event.id);
  chosen.add(session.id);
  sessionFeedback.textContent = 'Chosen: ' + session.title + '.' +
    (conflicts.length ? ' Replaced ' + conflicts.map(({ event }) => event.title).join(', ') + '.' : '');
  render();
  nextHeading.focus();
}

function requestAttendance(session) {
  const conflicts = plannedSessions
    .filter((event) => event.id !== session.id)
    .map((event) => ({ event, reason: conflictReason(event, session) }))
    .filter(({ reason }) => reason);
  if (!conflicts.length) return attend(session);

  pendingChoice = { session, conflicts };
  const details = (event) => [event.title, clock(event.start) + '–' + clock(event.end), event.location].join(' · ');
  conflictIntro.textContent = 'You selected ' + details(session) + '. It conflicts with these sessions.';
  conflictList.replaceChildren(...conflicts.map(({ event, reason }) => element('li', '', details(event) + ' · ' + reason)));
  conflictDialog.returnValue = '';
  conflictDialog.showModal();
}

conflictDialog.addEventListener('close', () => {
  const decision = pendingChoice;
  pendingChoice = undefined;
  if (conflictDialog.returnValue === 'replace' && decision) attend(decision.session, decision.conflicts);
});

catalogue.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-session-id]');
  if (!button) return;
  const { sessionAction, sessionId } = button.dataset;
  if (sessionAction === 'Edit') editActivity(sessionId);
  if (sessionAction === 'Choose this session') {
    const session = attendanceOptions.find(({ id }) => id === sessionId);
    if (session) requestAttendance(session);
  }
  if (sessionAction === 'Clear choice') {
    chosen.delete(sessionId);
    sessionFeedback.textContent = 'Choice cleared. Plan updated.';
    render();
    nextHeading.focus();
  }
  if (sessionAction === 'Restore') {
    const session = (schedule.isPersonal ? schedule.activities : events).find(({ id }) => id === sessionId);
    if (session) setSkipped(session, false);
  }
});

document.querySelector('#planner').hidden = false;
document.querySelector('#planner-fallback').hidden = true;
