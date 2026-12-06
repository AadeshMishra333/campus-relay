export function keywords(text) {
  return [...new Set(text.split(',').map((word) => word.trim().toLowerCase()).filter(Boolean))];
}

function minutesFromTime(text) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(text)) return NaN;
  const [hours, minutes] = text.split(':').map(Number);
  return hours * 60 + minutes;
}

export function activityFromFields(fields, id) {
  const title = fields.title.trim();
  const location = fields.location.trim();
  const start = minutesFromTime(fields.start);
  const end = minutesFromTime(fields.end);
  if (!title || !location) throw new Error('Enter a title and a venue.');
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    throw new Error('Enter a start and an end time. The end must be after the start on the same day.');
  }
  return { id, title, location, start, end, description: fields.description.trim(), tags: keywords(fields.tags) };
}

export function saveActivity(days, date, activity) {
  const activities = days[date] ?? [];
  const next = [...activities.filter(({ id }) => id !== activity.id), activity];
  next.sort((left, right) => left.start - right.start || left.end - right.end);
  return { ...days, [date]: next };
}
