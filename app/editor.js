import { activityFromFields, keywords, saveActivity } from './personal.js';

const storageKey = 'campus-relay.personal.v1';
const emptyActivities = [];

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function timeValue(minutes) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
  const remainder = String(minutes % 60).padStart(2, '0');
  return hours + ':' + remainder;
}

export function setupEditor(onChange) {
  const switcher = document.querySelector('#schedule-mode');
  const editor = document.querySelector('#personal-editor');
  const date = document.querySelector('#personal-date');
  const savedDates = document.querySelector('#saved-dates');
  const goal = document.querySelector('#goal-keywords');
  const form = document.querySelector('#activity-form');
  const formHeading = document.querySelector('#activity-form-heading');
  const message = document.querySelector('#editor-status');
  const error = document.querySelector('#activity-error');
  const add = document.querySelector('#add-activity');
  let data = { mode: 'sample', date: today(), goal: '', days: {} };
  let editingId = null;
  let storageError = '';

  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (stored && typeof stored.days === 'object' && stored.days && typeof stored.goal === 'string' && typeof stored.date === 'string') {
      data = stored;
    }
  } catch {
    storageError = 'Saved schedules could not be loaded.';
  }

  function refresh(status = '') {
    const isPersonal = data.mode === 'personal';
    editor.hidden = !isPersonal;
    switcher.querySelector('[value="sample"]').checked = !isPersonal;
    switcher.querySelector('[value="personal"]').checked = isPersonal;
    date.value = data.date;
    goal.value = data.goal;
    const dates = Object.keys(data.days).sort();
    savedDates.replaceChildren(new Option('Choose a saved date', ''), ...dates.map((day) => new Option(day, day)));
    savedDates.value = Object.hasOwn(data.days, data.date) ? data.date : '';
    savedDates.closest('label').hidden = dates.length === 0;
    message.textContent = storageError || status;
    onChange({ isPersonal, date: data.date, goal: keywords(data.goal), activities: data.days[data.date] ?? emptyActivities });
  }

  function save(status) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
      storageError = '';
    } catch {
      storageError = 'Browser storage is unavailable. Changes will be lost when you reload.';
    }
    refresh(status);
  }

  function closeForm() {
    form.reset();
    form.hidden = true;
    editingId = null;
    error.textContent = '';
  }

  function openForm(activity) {
    closeForm();
    editingId = activity?.id ?? null;
    formHeading.textContent = activity ? 'Edit activity' : 'Add activity';
    if (activity) {
      form.elements.title.value = activity.title;
      form.elements.location.value = activity.location;
      form.elements.start.value = timeValue(activity.start);
      form.elements.end.value = timeValue(activity.end);
      form.elements.description.value = activity.description;
      form.elements.tags.value = activity.tags.join(', ');
    }
    form.hidden = false;
    form.elements.title.focus();
  }

  function selectDate(day) {
    if (!day) {
      date.value = data.date;
      return;
    }
    data.date = day;
    closeForm();
    save();
  }

  switcher.addEventListener('change', (event) => {
    data.mode = event.target.value;
    closeForm();
    save();
  });
  date.addEventListener('change', () => selectDate(date.value));
  savedDates.addEventListener('change', () => selectDate(savedDates.value));
  document.querySelector('#goal-form').addEventListener('submit', (event) => {
    event.preventDefault();
    data.goal = goal.value.trim();
    save('Goal saved.');
  });
  add.addEventListener('click', () => openForm());
  document.querySelector('#cancel-activity').addEventListener('click', () => {
    closeForm();
    add.focus();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    let activity;
    try {
      activity = activityFromFields(Object.fromEntries(new FormData(form)), editingId ?? crypto.randomUUID());
    } catch (problem) {
      error.textContent = problem.message;
      return;
    }
    data.days = saveActivity(data.days, data.date, activity);
    closeForm();
    save('Activity saved.');
    add.focus();
  });
  refresh();

  return (id) => {
    const activity = data.days[data.date]?.find((item) => item.id === id);
    if (activity) openForm(activity);
  };
}
