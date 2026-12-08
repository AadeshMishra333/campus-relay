import { activityFromFields, keywords, saveActivity } from './personal.js';

const storageKey = 'campus-relay.personal.v1';
const emptyActivities = [];
const suggestionUrl = document.querySelector('meta[name="tag-suggestions-endpoint"]').content || './api/tag-suggestions';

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
  const editPriorities = document.querySelector('#edit-priorities');
  const priorityEditor = document.querySelector('#priority-editor');
  const priorityPicker = document.querySelector('#personal-priority');
  const priorityTags = document.querySelector('#priority-tags');
  const activePriorities = document.querySelector('#active-priorities');
  const suggest = document.querySelector('#suggest-tags');
  const suggestions = document.querySelector('#suggested-tags');
  const suggestionStatus = document.querySelector('#suggestion-status');
  const description = form.elements.description;
  const tagField = form.elements.tags;
  let data = { mode: 'sample', date: today(), goal: '', days: {} };
  let editingId = null;
  let storageError = '';
  let suggestionRequest = null;

  function tagButton(tag, selected) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tag-choice';
    button.textContent = tag;
    button.dataset.tag = tag;
    button.setAttribute('aria-pressed', String(selected.includes(tag)));
    return button;
  }

  function toggleTag(value, tag) {
    const current = keywords(value);
    return (current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag]).join(', ');
  }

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
    const dates = Object.keys(data.days).sort();
    savedDates.replaceChildren(new Option('Choose a saved date', ''), ...dates.map((day) => new Option(day, day)));
    savedDates.value = Object.hasOwn(data.days, data.date) ? data.date : '';
    savedDates.closest('label').hidden = dates.length === 0;
    const activities = data.days[data.date] ?? emptyActivities;
    const selected = keywords(data.goal);
    const available = [...new Set(activities.flatMap((activity) => activity.tags))].sort();
    priorityPicker.hidden = available.length === 0;
    priorityTags.replaceChildren(...available.map((tag) => tagButton(tag, selected)));
    activePriorities.replaceChildren(...selected.map((tag) => {
      const remove = tagButton(tag, selected);
      remove.removeAttribute('aria-pressed');
      remove.classList.add('remove-priority');
      remove.textContent = tag + ' ×';
      remove.setAttribute('aria-label', 'Remove priority ' + tag);
      return remove;
    }));
    if (!selected.length) activePriorities.textContent = 'No priority tags selected.';
    message.textContent = storageError || status;
    onChange({ isPersonal, date: data.date, goal: selected, activities });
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

  function clearSuggestions() {
    suggestionRequest?.abort();
    suggestionRequest = null;
    suggest.disabled = false;
    suggestions.replaceChildren();
    suggestionStatus.textContent = '';
  }

  function closeForm() {
    clearSuggestions();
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
    priorityEditor.hidden = true;
    editPriorities.setAttribute('aria-expanded', 'false');
    save();
  });
  editPriorities.addEventListener('click', () => {
    priorityEditor.hidden = !priorityEditor.hidden;
    editPriorities.setAttribute('aria-expanded', String(!priorityEditor.hidden));
  });
  date.addEventListener('change', () => selectDate(date.value));
  savedDates.addEventListener('change', () => selectDate(savedDates.value));
  document.querySelector('#goal-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const additions = keywords(goal.value);
    if (!additions.length) {
      message.textContent = 'Enter a priority keyword first.';
      return;
    }
    const next = [...new Set([...keywords(data.goal), ...additions])].join(', ');
    if (savePriorities(next, 'Priorities saved.')) goal.value = '';
  });
  function savePriorities(value, status) {
    if (value.length > goal.maxLength) {
      message.textContent = 'Remove a priority tag before adding more.';
      return false;
    }
    data.goal = value;
    save(status);
    return true;
  }
  activePriorities.addEventListener('click', (event) => {
    const tag = event.target.closest('button[data-tag]')?.dataset.tag;
    if (!tag) return;
    const next = keywords(data.goal).filter((item) => item !== tag).join(', ');
    savePriorities(next, 'Removed priority: ' + tag + '.');
    (activePriorities.querySelector('button') ?? goal).focus();
  });
  priorityTags.addEventListener('click', (event) => {
    const tag = event.target.closest('button[data-tag]')?.dataset.tag;
    if (!tag) return;
    const next = toggleTag(data.goal, tag);
    if (!savePriorities(next, 'Priorities saved.')) return;
    const replacement = [...priorityTags.children].find((button) => button.dataset.tag === tag);
    (replacement ?? goal).focus();
  });
  description.addEventListener('input', clearSuggestions);
  tagField.addEventListener('input', syncSuggestionButtons);
  function syncSuggestionButtons() {
    const selected = keywords(tagField.value);
    for (const button of suggestions.children) {
      button.setAttribute('aria-pressed', String(selected.includes(button.dataset.tag)));
    }
  }
  suggestions.addEventListener('click', (event) => {
    const tag = event.target.closest('button[data-tag]')?.dataset.tag;
    if (!tag) return;
    const next = toggleTag(tagField.value, tag);
    if (next.length > tagField.maxLength) {
      suggestionStatus.textContent = 'Remove an activity tag before adding more.';
      return;
    }
    tagField.value = next;
    syncSuggestionButtons();
  });
  suggest.addEventListener('click', async () => {
    const text = description.value.trim();
    if (!text) {
      suggestionStatus.textContent = 'Enter a description first.';
      description.focus();
      return;
    }
    clearSuggestions();
    const controller = new AbortController();
    suggestionRequest = controller;
    suggest.disabled = true;
    suggestionStatus.textContent = 'Getting suggestions…';
    try {
      const config = await fetch(suggestionUrl, { signal: controller.signal });
      const capabilities = config.ok ? await config.json() : {};
      if (controller.signal.aborted) return;
      if (!capabilities.available) {
        suggestionStatus.textContent = 'Gemini is unavailable here. You can enter tags manually.';
        return;
      }
      const result = await fetch(suggestionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: text }),
        signal: controller.signal,
      });
      const data = await result.json();
      if (controller.signal.aborted) return;
      if (!result.ok) {
        suggestionStatus.textContent = data.error;
        return;
      }
      suggestions.replaceChildren(...data.tags.map((tag) => tagButton(tag, keywords(tagField.value))));
      suggestionStatus.textContent = capabilities.mock ? 'Demo suggestions. Select tags to add them.' :
        (data.tags.length ? 'Live Gemini suggestions. Select tags to add them.' : 'Gemini found no useful tags.');
    } catch {
      if (!controller.signal.aborted) suggestionStatus.textContent = 'Suggestions are unavailable. You can enter tags manually.';
    } finally {
      if (suggestionRequest === controller) {
        suggestionRequest = null;
        suggest.disabled = false;
      }
    }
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
