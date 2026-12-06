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

export function makePlan(events, track) {
  const ordered = [...events].sort((left, right) => left.end - right.end || left.start - right.start);
  const empty = { score: 0, events: [] };
  const bestEndingAt = [];
  let best = empty;

  // For each session, find the highest-scoring plan that can end with it.
  for (const [index, event] of ordered.entries()) {
    let previous = empty;
    for (let candidate = 0; candidate < index; candidate += 1) {
      if (fitsAfter(ordered[candidate], event) && bestEndingAt[candidate].score > previous.score) {
        previous = bestEndingAt[candidate];
      }
    }

    const score = matchesGoal(event, track) ? 3 : 1;
    const next = { score: previous.score + score, events: [...previous.events, event] };
    bestEndingAt.push(next);
    if (next.score > best.score) best = next;
  }

  return best.events;
}

export function planFromCheckIn(events, track, position, takeBreak) {
  const planWithBreak = (pause) => makePlan(events.filter((session) => checkInArrival(session, position, pause) <= session.start), track);

  const [previous, ...previousRemaining] = planWithBreak(false);
  if (!takeBreak) return { next: previous ?? null, remaining: previousRemaining, missed: null };

  const [next, ...remaining] = planWithBreak(true);
  const arrival = previous && checkInArrival(previous, position, true);
  const missed = previous && arrival > previous.start ? { session: previous, arrival } : null;
  return { next: next ?? null, remaining, missed };
}
