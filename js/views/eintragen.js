// Seite "Eintragen": der Schnell-Eintrag.
// Ziel: einhändig in unter 10 Sekunden.
//   Übung antippen -> Bewertung antippen -> Ablenkung antippen -> Speichern
// Notiz und Zeitpunkt sind eingeklappt (optional).

import { getMember } from '../auth.js';
import { loadExercises, loadEntries, createEntry, loadProposals, createProposal } from '../data.js';
import { escapeHtml, showToast, toLocalInputValue, startOfWeek, formatAvg } from '../utils.js';
import { ratingField, distractionField, noteField, timeField } from './entry-fields.js';
import { stageUpReady, HINT_COUNT } from '../stage-hint.js';

export async function renderEintragen(container) {
  const member = getMember();
  const [exercises, { entries: recentEntries }] = await Promise.all([
    loadExercises(),
    loadEntries({ limit: 200 }),
  ]);
  const active = sortByLastUsed(exercises.filter((e) => !e.archived), recentEntries, member.id);

  if (active.length === 0) {
    container.innerHTML = `
      <p class="empty">Es gibt noch keine Übungen.</p>
      <a href="#/uebungen/neu" class="btn btn-primary">＋ Erste Übung anlegen</a>`;
    return;
  }

  const exerciseButtons = active.map((e) => `
    <label class="choice choice-exercise">
      <input type="radio" name="exercise" value="${e.id}">
      <span>
        <strong>${escapeHtml(e.name)}</strong>
        <small>Stufe ${e.current_stage}/${e.stages.length}</small>
      </span>
    </label>`).join('');

  container.innerHTML = `
    <section class="week-stats" id="week-stats">${weekStats(recentEntries, member.id)}</section>
    <div id="stage-hint"></div>
    <form id="quick-form" class="quick-form">
      <fieldset class="field">
        <legend>Übung</legend>
        <div class="choice-grid">${exerciseButtons}</div>
      </fieldset>

      ${ratingField()}
      ${distractionField()}

      <details class="more">
        <summary>Notiz / Zeitpunkt ändern</summary>
        <div class="stack">
          ${noteField()}
          ${timeField()}
        </div>
      </details>

      <p class="error" role="alert" id="form-error"></p>
      <button type="submit" class="btn btn-primary btn-save" disabled>Speichern</button>
    </form>
  `;

  const form = container.querySelector('#quick-form');
  const saveButton = form.querySelector('.btn-save');
  let timeChanged = false;   // Zeitpunkt nur übernehmen, wenn er geändert wurde

  // Speichern erst möglich, wenn Übung, Bewertung und Ablenkung gewählt sind
  form.addEventListener('change', (event) => {
    if (event.target.name === 'trainedAt') timeChanged = true;
    saveButton.disabled = !(form.exercise.value && form.rating.value && form.distraction.value);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const exercise = active.find((e) => e.id === form.exercise.value);
    const entry = {
      id: crypto.randomUUID(),           // auf dem Gerät erzeugt
      exercise_id: exercise.id,
      stage_number: exercise.current_stage,
      member_id: member.id,
      rating: Number(form.rating.value),
      distraction: form.distraction.value,
      note: form.note.value.trim() || null,
      trained_at: timeChanged && form.trainedAt.value
        ? new Date(form.trainedAt.value).toISOString()
        : new Date().toISOString(),
    };

    saveButton.disabled = true;
    form.querySelector('#form-error').textContent = '';
    try {
      const uploaded = await createEntry(entry);
      showToast(uploaded
        ? `✓ Gespeichert: ${exercise.name}`
        : `✓ Gespeichert – wird hochgeladen, sobald Internet da ist`);
      recentEntries.unshift(entry);
      container.querySelector('#week-stats').innerHTML = weekStats(recentEntries, member.id);
      showStageHint(container.querySelector('#stage-hint'), exercise, recentEntries);
      // Formular leeren für den nächsten Eintrag
      form.reset();
      timeChanged = false;
      form.querySelector('details').open = false;
      window.scrollTo(0, 0);
    } catch (err) {
      form.querySelector('#form-error').textContent = err.message;
      saveButton.disabled = false;
    }
  });

  // Beim Aufklappen zeigt das Zeitfeld "jetzt" (solange nicht selbst geändert)
  form.querySelector('details').addEventListener('toggle', () => {
    if (!timeChanged) form.trainedAt.value = toLocalInputValue(new Date());
  });
}

// Zuletzt benutzte Übungen oben: erst nach eigener Nutzung, dann nach
// Nutzung der Familie, dann alphabetisch.
function sortByLastUsed(exercises, entries, memberId) {
  const lastOwn = new Map();
  const lastAny = new Map();
  for (const entry of entries) {   // entries sind schon neueste zuerst
    if (!lastAny.has(entry.exercise_id)) lastAny.set(entry.exercise_id, entry.trained_at);
    if (entry.member_id === memberId && !lastOwn.has(entry.exercise_id)) {
      lastOwn.set(entry.exercise_id, entry.trained_at);
    }
  }
  const key = (e) => [lastOwn.get(e.id) || '', lastAny.get(e.id) || ''];
  return [...exercises].sort((a, b) => {
    const [ownA, anyA] = key(a);
    const [ownB, anyB] = key(b);
    if (ownA !== ownB) return ownB.localeCompare(ownA);
    if (anyA !== anyB) return anyB.localeCompare(anyA);
    return a.name.localeCompare(b.name, 'de');
  });
}

// Nach dem Speichern: Ist die Übung reif für die nächste Stufe?
// (Regel siehe js/stage-hint.js) -> Hinweis mit Knopf für die Abstimmung.
async function showStageHint(box, exercise, entries) {
  let proposals;
  try {
    proposals = await loadProposals();
  } catch {
    return;   // offline und nichts gespeichert -> kein Hinweis
  }
  if (!stageUpReady(exercise, entries, proposals)) return;

  box.innerHTML = `
    <div class="stage-hint">
      <p><strong>⬆️ ${escapeHtml(exercise.name)}: bereit für Stufe ${exercise.current_stage + 1}?</strong><br>
      Die letzten ${HINT_COUNT} Einträge auf Stufe ${exercise.current_stage} waren alle 4 oder 5 – an verschiedenen Tagen.</p>
      <div class="hint-actions">
        <button type="button" class="btn btn-primary" id="hint-yes">🗳️ Abstimmung starten</button>
        <button type="button" class="btn btn-secondary" id="hint-no">Später</button>
      </div>
    </div>`;
  box.querySelector('#hint-no').addEventListener('click', () => { box.innerHTML = ''; });
  box.querySelector('#hint-yes').addEventListener('click', async (event) => {
    event.target.disabled = true;
    try {
      const status = await createProposal('stage_up', exercise.id);
      showToast(status === 'accepted'
        ? `✓ ${exercise.name} ist jetzt auf Stufe ${exercise.current_stage + 1}!`
        : '🗳️ Abstimmung gestartet – die Familie hat 3 Tage Zeit.');
      box.innerHTML = '';
      // Stufe in den Übungsknöpfen aktualisieren: Seite neu zeichnen
      if (status === 'accepted') window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch (err) {
      showToast(err.message);
      event.target.disabled = false;
    }
  });
}

// Drei Kacheln "Diese Woche": Trainings der Familie, eigene, Ø Bewertung.
// (Bewusst keine Serien / "Tage am Stück" – kein Druck.)
function weekStats(entries, memberId) {
  const since = startOfWeek().toISOString();
  const week = entries.filter((e) => e.trained_at >= since);
  const mine = week.filter((e) => e.member_id === memberId).length;
  const avg = week.length ? formatAvg(week.reduce((sum, e) => sum + e.rating, 0) / week.length) : '–';
  return `
    <h2 class="week-stats-title">Diese Woche</h2>
    <div class="stats">
      <div class="stat accent"><span class="stat-value">${week.length}</span><span class="stat-label">Familie</span></div>
      <div class="stat"><span class="stat-value">${mine}</span><span class="stat-label">Du</span></div>
      <div class="stat"><span class="stat-value">${avg}</span><span class="stat-label">Ø Bewertung</span></div>
    </div>`;
}
