// Seite "Tagebuch":
//   #/tagebuch        -> alle Einträge, neueste zuerst, filterbar
//   #/tagebuch/<id>   -> eigenen Eintrag bearbeiten / löschen

import { getMember } from '../auth.js';
import { loadExercises, loadMembers, loadEntries, loadEntry, updateEntry, deleteEntry } from '../data.js';
import { escapeHtml, showToast, dayLabel, timeLabel } from '../utils.js';
import { ratingField, distractionField, noteField, timeField, ratingDots } from './entry-fields.js';

const PAGE_SIZE = 50;
const FILTER_KEY = 'kira.diaryFilter';

export async function renderTagebuch(container, params) {
  const [id] = params;
  if (id) return renderEdit(container, id);
  return renderList(container);
}

// ---------------------------------------------------------------------
// Liste
// ---------------------------------------------------------------------

async function renderList(container) {
  const me = getMember();
  const filter = JSON.parse(sessionStorage.getItem(FILTER_KEY) || '{}');
  const [exercises, members] = await Promise.all([loadExercises(), loadMembers()]);
  const exerciseById = new Map(exercises.map((e) => [e.id, e]));
  const memberById = new Map(members.map((m) => [m.id, m]));

  // Gibt es eine gefilterte Übung/Person nicht mehr, Filter zurücksetzen
  if (filter.exerciseId && !exerciseById.has(filter.exerciseId)) filter.exerciseId = '';
  if (filter.memberId && !memberById.has(filter.memberId)) filter.memberId = '';

  const activeOptions = exercises.filter((e) => !e.archived).map(option).join('');
  const archivedOptions = exercises.filter((e) => e.archived).map(option).join('');

  container.innerHTML = `
    <div class="filters">
      <label class="visually-hidden" for="filter-exercise">Übung</label>
      <select id="filter-exercise">
        <option value="">Alle Übungen</option>
        ${activeOptions}
        ${archivedOptions ? `<optgroup label="Archiv">${archivedOptions}</optgroup>` : ''}
      </select>
      <label class="visually-hidden" for="filter-member">Person</label>
      <select id="filter-member">
        <option value="">Alle Personen</option>
        ${members.map((m) => `<option value="${m.id}">${escapeHtml(m.display_name)}</option>`).join('')}
      </select>
    </div>
    <p class="notice" id="offline-note" hidden>Offline – du siehst die zuletzt gespeicherten Einträge.</p>
    <div id="entry-list"></div>
    <button type="button" id="more" class="btn btn-secondary" hidden>Mehr laden</button>
  `;

  const exerciseSelect = container.querySelector('#filter-exercise');
  const memberSelect = container.querySelector('#filter-member');
  const listBox = container.querySelector('#entry-list');
  const moreButton = container.querySelector('#more');
  const offlineNote = container.querySelector('#offline-note');
  exerciseSelect.value = filter.exerciseId || '';
  memberSelect.value = filter.memberId || '';

  let entries = [];
  let loadCounter = 0;   // nur die neueste Anfrage zählt (Filter schnell gewechselt)

  async function load(reset) {
    const myLoad = ++loadCounter;
    const offset = reset ? 0 : entries.length;
    moreButton.disabled = true;
    const { entries: page, offline } = await loadEntries({
      exerciseId: exerciseSelect.value || undefined,
      memberId: memberSelect.value || undefined,
      offset,
      limit: PAGE_SIZE,
    });
    if (myLoad !== loadCounter) return;   // veraltet -> ignorieren
    entries = reset ? page : entries.concat(page);
    listBox.innerHTML = entries.length
      ? renderGroups(entries, exerciseById, memberById, me.id)
      : '<p class="empty">Keine Einträge gefunden.</p>';
    moreButton.hidden = offline || page.length < PAGE_SIZE;
    offlineNote.hidden = !offline;
    moreButton.disabled = false;
  }

  function onFilterChange() {
    sessionStorage.setItem(FILTER_KEY, JSON.stringify({
      exerciseId: exerciseSelect.value, memberId: memberSelect.value,
    }));
    load(true).catch(showLoadError);
  }

  function showLoadError(err) {
    listBox.innerHTML = `<p class="error">${escapeHtml(err.message)}</p>`;
  }

  exerciseSelect.addEventListener('change', onFilterChange);
  memberSelect.addEventListener('change', onFilterChange);
  moreButton.addEventListener('click', () => load(false).catch(showLoadError));

  await load(true);
}

function option(exercise) {
  return `<option value="${exercise.id}">${escapeHtml(exercise.name)}</option>`;
}

// Einträge nach Tag gruppieren: "Heute", "Gestern", "Mi., 2. Dez." …
function renderGroups(entries, exerciseById, memberById, myId) {
  let html = '';
  let currentDay = null;
  for (const entry of entries) {
    const day = dayLabel(entry.trained_at);
    if (day !== currentDay) {
      if (currentDay !== null) html += '</ul>';
      html += `<h3 class="day">${day}</h3><ul class="list entries">`;
      currentDay = day;
    }
    html += entryItem(entry, exerciseById.get(entry.exercise_id), memberById.get(entry.member_id), entry.member_id === myId);
  }
  return html + '</ul>';
}

function entryItem(entry, exercise, member, isOwn) {
  const content = `
    <div class="entry-head">
      <span class="list-title">${escapeHtml(exercise?.name ?? 'Unbekannte Übung')}</span>
      <span class="entry-time">${timeLabel(entry.trained_at)}</span>
    </div>
    <div class="entry-meta">
      ${ratingDots(entry.rating)}
      <span class="tag tag-${entry.distraction}">Ablenkung ${entry.distraction}</span>
      <span class="muted">Stufe ${entry.stage_number}</span>
    </div>
    ${entry.note ? `<p class="entry-note">${escapeHtml(entry.note)}</p>` : ''}
    <div class="entry-foot muted">
      ${escapeHtml(member?.display_name ?? '?')}${entry._pending ? ' · <span class="pending">⏳ wird hochgeladen</span>' : ''}${isOwn ? ' · <span class="edit-hint">bearbeiten ›</span>' : ''}
    </div>`;

  // Eigene Einträge sind antippbar (bearbeiten), fremde nur zum Ansehen
  return isOwn
    ? `<li><a class="list-item entry own" href="#/tagebuch/${entry.id}">${content}</a></li>`
    : `<li><div class="list-item entry">${content}</div></li>`;
}

// ---------------------------------------------------------------------
// Eigenen Eintrag bearbeiten
// ---------------------------------------------------------------------

async function renderEdit(container, id) {
  const me = getMember();
  const [entry, exercises] = await Promise.all([loadEntry(id), loadExercises()]);

  if (!entry || entry.member_id !== me.id) {
    container.innerHTML = `
      <a href="#/tagebuch" class="back-link">‹ Tagebuch</a>
      <p class="empty">${entry ? 'Nur eigene Einträge können bearbeitet werden.' : 'Diesen Eintrag gibt es nicht (mehr).'}</p>`;
    return 'Eintrag';
  }

  const exercise = exercises.find((e) => e.id === entry.exercise_id);

  container.innerHTML = `
    <a href="#/tagebuch" class="back-link">‹ Tagebuch</a>
    <p class="big-stage">${escapeHtml(exercise?.name ?? '')} · Stufe ${entry.stage_number}</p>

    <form id="edit-form" class="stack">
      ${ratingField(entry.rating)}
      ${distractionField(entry.distraction)}
      ${noteField(entry.note ?? '')}
      ${timeField(entry.trained_at)}
      <p class="error" role="alert" id="form-error"></p>
      <button type="submit" class="btn btn-primary">Änderungen speichern</button>
    </form>

    <button type="button" id="delete" class="btn btn-danger">Eintrag löschen</button>
  `;

  const form = container.querySelector('#edit-form');
  const errorBox = container.querySelector('#form-error');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await updateEntry(id, {
        rating: Number(form.rating.value),
        distraction: form.distraction.value,
        note: form.note.value.trim() || null,
        trained_at: form.trainedAt.value
          ? new Date(form.trainedAt.value).toISOString()
          : entry.trained_at,
      });
      showToast(navigator.onLine ? '✓ Änderungen gespeichert' : '✓ Gespeichert – wird später hochgeladen');
      location.hash = '#/tagebuch';
    } catch (err) {
      errorBox.textContent = err.message;
    }
  });

  container.querySelector('#delete').addEventListener('click', async () => {
    if (!confirm('Diesen Eintrag wirklich löschen?')) return;
    try {
      await deleteEntry(id);
      showToast('Eintrag gelöscht');
      location.hash = '#/tagebuch';
    } catch (err) {
      errorBox.textContent = err.message;
    }
  });

  return 'Eintrag bearbeiten';
}
