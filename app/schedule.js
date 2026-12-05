export const travelMinutes = 10;
export const breakMinutes = 10;

function travelBetween(from, to) {
  return from === to ? 0 : travelMinutes;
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

    const score = event.track === track ? 3 : 1;
    const next = { score: previous.score + score, events: [...previous.events, event] };
    bestEndingAt.push(next);
    if (next.score > best.score) best = next;
  }

  return best.events;
}

export function planFromCheckIn(events, track, position, takeBreak) {
  const arrivalAt = (session, pause) => position.time + pause + travelBetween(position.location, session.location);
  const planAfter = (pause) => makePlan(events.filter((session) => arrivalAt(session, pause) <= session.start), track);

  const [previous, ...previousRemaining] = planAfter(0);
  if (!takeBreak) return { next: previous ?? null, remaining: previousRemaining, missed: null };

  const [next, ...remaining] = planAfter(breakMinutes);
  const arrival = previous && arrivalAt(previous, breakMinutes);
  const missed = previous && arrival > previous.start ? { session: previous, arrival } : null;
  return { next: next ?? null, remaining, missed };
}
