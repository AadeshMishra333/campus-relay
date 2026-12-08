export const travelMinutes = 10;
export const breakMinutes = 10;

function travelBetween(from, to) {
  return !from || from === to ? 0 : travelMinutes;
}

export function matchingTags(event, goal) {
  return Array.isArray(goal) ? (event.tags ?? []).filter((tag) => goal.includes(tag)) : [];
}

export function matchesGoal(event, goal) {
  return Array.isArray(goal) ? matchingTags(event, goal).length > 0 : event.track === goal;
}

export function checkInArrival(session, position, takeBreak) {
  return position.time + (takeBreak ? breakMinutes : 0) + travelBetween(position.location, session.location);
}

function fitsAfter(first, second) {
  return first.end + travelBetween(first.location, second.location) <= second.start;
}

export function conflictReason(first, second) {
  const [earlier, later] = first.start <= second.start ? [first, second] : [second, first];
  if (earlier.end > later.start) return 'Times overlap';
  if (!fitsAfter(earlier, later)) {
    return 'Only ' + (later.start - earlier.end) + ' minutes to walk between venues. Allow ' + travelMinutes + ' minutes.';
  }
  return null;
}

export function makePlan(events, track, chosen) {
  const ordered = [...events].sort((left, right) => left.end - right.end || left.start - right.start);
  const empty = { score: 0, events: [] };
  const bestEndingAt = [];
  let best = empty;
  // One explicit choice outweighs every recommendation score combined.
  const choiceWeight = events.reduce((sum, event) =>
    sum + (Array.isArray(track) ? 1 + 2 * matchingTags(event, track).length : 3), 1);

  // For each session, find the highest-scoring plan that can end with it.
  for (const [index, event] of ordered.entries()) {
    let previous = empty;
    for (let candidate = 0; candidate < index; candidate += 1) {
      if (fitsAfter(ordered[candidate], event) && bestEndingAt[candidate].score > previous.score) {
        previous = bestEndingAt[candidate];
      }
    }

    const matches = Array.isArray(track) ? matchingTags(event, track).length : Number(event.track === track);
    const score = 1 + 2 * matches + (chosen?.has(event.id) ? choiceWeight : 0);
    const next = { score: previous.score + score, events: [...previous.events, event] };
    bestEndingAt.push(next);
    if (next.score > best.score) best = next;
  }

  return best.events;
}

export function planFromCheckIn(events, track, position, takeBreak, skipped, chosen) {
  const planWithBreak = (pause) => makePlan(events.filter((session) =>
    !skipped?.has(session.id) && checkInArrival(session, position, pause) <= session.start), track, chosen);

  const [previous, ...previousRemaining] = planWithBreak(false);
  if (!takeBreak) return { next: previous ?? null, remaining: previousRemaining, missed: null };

  const [next, ...remaining] = planWithBreak(true);
  const arrival = previous && checkInArrival(previous, position, true);
  const missed = previous && arrival > previous.start ? { session: previous, arrival } : null;
  return { next: next ?? null, remaining, missed };
}
