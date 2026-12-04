// Seite "Übungen":
//   #/uebungen          -> Übersicht (aktive Übungen + Archiv)
//   #/uebungen/neu      -> Formular für eine neue Übung
//   #/uebungen/<id>     -> Details einer Übung mit allen Stufen

import { loadExercises, loadExercise, createExercise, loadMembers } from '../data.js';
import { escapeHtml } from '../utils.js';

export async function renderUebungen(container, params) {
  const [sub] = params;
  if (sub === 'neu') return renderNewForm(container);
  if (sub) return renderDetail(container, sub);
  return renderList(container);
}

// "Stufe 2 von 4"
export function stageLabel(exercise) {
  return `Stufe ${exercise.current_stage} von ${exercise.stages.length}`;
}

// ---------------------------------------------------------------------
// Übersicht
// ---------------------------------------------------------------------

async function renderList(container) {
  const exercises = await loadExercises();
  const active = exercises.filter((e) => !e.archived);
  const archived = exercises.filter((e) => e.archived);

  container.innerHTML = `
    <a href="https://github.com/leonstein1901-ux/kira-training/blob/main/docs/trainingsplan.md"
       class="plan-link" target="_blank" rel="noopener">
      📖 <span><strong>Trainingsplan lesen</strong><br>
      <small>Grundregeln · Signalwörter · was 1–5 bedeutet</small></span>
    </a>
    <a href="#/uebungen/neu" class="btn btn-primary">＋ Neue Übung</a>

    ${active.length === 0
      ? `<p class="empty">Noch keine Übungen. Leg die erste an!</p>`
      : `<ul class="list">${active.map(exerciseItem).join('')}</ul>`}

    ${archived.length > 0 ? `
      <details class="archive">
        <summary>Archiv (${archived.length})</summary>
        <ul class="list">${archived.map(exerciseItem).join('')}</ul>
      </details>` : ''}
  `;
}

function exerciseItem(exercise) {
  const stage = exercise.stages.find((s) => s.number === exercise.current_stage);
  return `
    <li>
      <a class="list-item" href="#/uebungen/${exercise.id}">
        <span class="list-title">${escapeHtml(exercise.name)}${exercise.video_url ? ' <span class="video-badge" aria-label="mit Video">▶</span>' : ''}</span>
        <span class="list-sub">${stageLabel(exercise)}${stage ? ` · ${escapeHtml(stage.title)}` : ''}</span>
      </a>
    </li>
  `;
}

// ---------------------------------------------------------------------
// Details
// ---------------------------------------------------------------------

async function renderDetail(container, id) {
  const [exercise, members] = await Promise.all([loadExercise(id), loadMembers()]);
  if (!exercise) {
    container.innerHTML = `
      <p class="empty">Diese Übung gibt es nicht (mehr).</p>
      <a href="#/uebungen" class="btn btn-link">Zurück zur Übersicht</a>`;
    return 'Übung';
  }

  const creator = members.find((m) => m.id === exercise.created_by);
  const created = new Date(exercise.created_at).toLocaleDateString('de-DE');

  const stagesHtml = exercise.stages.map((stage) => {
    let state = 'stage-todo';
    let marker = stage.number;
    if (stage.number < exercise.current_stage) { state = 'stage-done'; marker = '✓'; }
    if (stage.number === exercise.current_stage) state = 'stage-current';
    return `
      <li class="stage ${state}">
        <span class="stage-marker" aria-hidden="true">${marker}</span>
        <div>
          <div class="stage-title">
            Stufe ${stage.number}: ${escapeHtml(stage.title)}
            ${state === 'stage-current' ? '<span class="pill">aktuell</span>' : ''}
          </div>
          ${stage.description ? `<p class="stage-desc">${escapeHtml(stage.description)}</p>` : ''}
        </div>
      </li>`;
  }).join('');

  container.innerHTML = `
    <a href="#/uebungen" class="back-link">‹ Alle Übungen</a>

    ${exercise.archived ? '<p class="notice">Diese Übung ist archiviert.</p>' : ''}

    ${exercise.video_url ? `
      <video class="exercise-video" src="${escapeHtml(exercise.video_url)}" controls playsinline preload="metadata"></video>` : ''}

    <p class="big-stage">${stageLabel(exercise)}</p>
    ${exercise.description ? `<p class="prewrap">${escapeHtml(exercise.description)}</p>` : ''}

    <h3>Stufen</h3>
    <ol class="stages">${stagesHtml}</ol>

    <p class="muted small">
      Angelegt ${creator ? `von ${escapeHtml(creator.display_name)} ` : ''}am ${created}
    </p>
    <p class="muted small">
      Ändern, Archivieren und Stufenaufstieg laufen später über eine Familienabstimmung.
    </p>
  `;
  return exercise.name;
}

// ---------------------------------------------------------------------
// Neue Übung
// ---------------------------------------------------------------------

function renderNewForm(container) {
  container.innerHTML = `
    <a href="#/uebungen" class="back-link">‹ Abbrechen</a>

    <form id="exercise-form" class="stack" novalidate>
      <label for="ex-name">Name der Übung</label>
      <input id="ex-name" name="name" type="text" maxlength="80" required
             placeholder="z. B. Leinenführigkeit">

      <label for="ex-desc">Beschreibung (optional)</label>
      <textarea id="ex-desc" name="description" rows="3"
                placeholder="Worum geht es? Worauf achten?"></textarea>

      <h3>Stufen</h3>
      <p class="muted small">Von leicht nach schwer. Ihr startet auf Stufe 1.</p>
      <ol id="stage-list" class="stage-inputs"></ol>
      <button type="button" id="add-stage" class="btn btn-secondary">＋ Stufe hinzufügen</button>

      <p class="error" role="alert" id="form-error"></p>
      <button type="submit" class="btn btn-primary">Übung anlegen</button>
    </form>
  `;

  const form = container.querySelector('#exercise-form');
  const list = container.querySelector('#stage-list');

  addStageRow(list);   // mit einer Stufe beginnen
  container.querySelector('#add-stage').addEventListener('click', () => {
    addStageRow(list).querySelector('input').focus();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const errorBox = form.querySelector('#form-error');

    const name = form.name.value.trim();
    const description = form.description.value.trim();
    const stages = [...list.querySelectorAll('li')].map((li) => ({
      title: li.querySelector('input').value.trim(),
      description: li.querySelector('textarea').value.trim(),
    }));

    // Prüfen, bevor wir zum Server gehen
    if (!name) return showError('Bitte einen Namen eingeben.', form.name);
    const emptyIndex = stages.findIndex((s) => !s.title);
    if (emptyIndex >= 0) {
      return showError(`Stufe ${emptyIndex + 1} braucht einen Titel.`,
        list.querySelectorAll('li')[emptyIndex].querySelector('input'));
    }

    setBusy(form, true);
    try {
      const id = await createExercise({ name, description, stages });
      location.hash = `#/uebungen/${id}`;
    } catch (err) {
      setBusy(form, false);
      showError(err.message);
    }

    function showError(text, field) {
      errorBox.textContent = text;
      field?.focus();
    }
  });

  return 'Neue Übung';
}

// Fügt ein Eingabefeld-Paar (Titel + Beschreibung) für eine Stufe hinzu
function addStageRow(list) {
  const li = document.createElement('li');
  li.className = 'stage-input';
  li.innerHTML = `
    <div class="stage-input-head">
      <span class="stage-number"></span>
      <button type="button" class="btn-icon" aria-label="Stufe entfernen">✕</button>
    </div>
    <input type="text" maxlength="80" placeholder="Titel, z. B. Ruhige Straße">
    <textarea rows="2" placeholder="Beschreibung (optional)"></textarea>
  `;
  li.querySelector('.btn-icon').addEventListener('click', () => {
    li.remove();
    renumber(list);
  });
  list.appendChild(li);
  renumber(list);
  return li;
}

// Stufen neu durchnummerieren; die letzte verbleibende Stufe kann man nicht löschen
function renumber(list) {
  const rows = list.querySelectorAll('li');
  rows.forEach((li, i) => {
    li.querySelector('.stage-number').textContent = `Stufe ${i + 1}`;
    li.querySelector('.btn-icon').hidden = rows.length === 1;
  });
}

function setBusy(form, busy) {
  form.querySelectorAll('button, input, textarea').forEach((el) => { el.disabled = busy; });
}
