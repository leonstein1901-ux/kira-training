// Seite "Übungen":
//   #/uebungen          -> Übersicht (aktive Übungen + Archiv)
//   #/uebungen/neu      -> Formular für eine neue Übung
//   #/uebungen/<id>     -> Details einer Übung mit allen Stufen
//   #/uebungen/<id>/aendern -> Änderung vorschlagen (Abstimmung)
//   #/uebungen/abstimmungen -> alle Abstimmungen (siehe abstimmungen.js)

import { getMember } from '../auth.js';
import {
  loadExercises, loadExercise, createExercise, loadMembers,
  loadEntries, loadProposals, createProposal, resolveProposals,
} from '../data.js';
import { escapeHtml, showToast } from '../utils.js';
import { stageUpReady, HINT_COUNT } from '../stage-hint.js';
import { renderAbstimmungen, proposalCard, bindVoteButtons, waitingForMe } from './abstimmungen.js';

const DENKSPIEL = 'Denkspiel';
let onlyGames = false;   // Filter der Übersicht, bleibt beim Zurückgehen erhalten

export async function renderUebungen(container, params) {
  const [sub, action] = params;
  if (sub === 'neu') return renderNewForm(container);
  if (sub === 'abstimmungen') return renderAbstimmungen(container);
  if (sub && action === 'aendern') return renderEditForm(container, sub);
  if (sub) return renderDetail(container, sub);
  return renderList(container);
}

// Vorschläge laden – ohne Netz und ohne Speicher einfach keine
async function proposalsOrEmpty() {
  try {
    return await loadProposals();
  } catch {
    return [];
  }
}

// Nach einem neuen Vorschlag: passende Meldung
function proposalToast(status) {
  showToast(status === 'accepted'
    ? '✓ Angenommen – du bist gerade allein in der Familie, deine Stimme reicht.'
    : '🗳️ Abstimmung gestartet – die Familie hat 3 Tage Zeit.');
}

// "Stufe 2 von 4"
export function stageLabel(exercise) {
  return `Stufe ${exercise.current_stage} von ${exercise.stages.length}`;
}

// ---------------------------------------------------------------------
// Übersicht
// ---------------------------------------------------------------------

async function renderList(container) {
  await resolveProposals();
  const [exercises, proposals, { entries }] = await Promise.all([
    loadExercises(), proposalsOrEmpty(), loadEntries({ limit: 200 }),
  ]);
  const openCount = proposals.filter((p) => p.status === 'open').length;
  const forMe = waitingForMe(proposals, getMember().id);
  const ready = (exercise) => stageUpReady(exercise, entries, proposals);
  const active = exercises.filter((e) => !e.archived);
  const archived = exercises.filter((e) => e.archived);

  // Filter nur zeigen, wenn es aktive Denkspiele gibt
  const hasGames = active.some((e) => e.category === DENKSPIEL);
  if (!hasGames) onlyGames = false;

  container.innerHTML = `
    <a href="https://github.com/leonstein1901-ux/kira-training/blob/main/docs/trainingsplan.md"
       class="plan-link" target="_blank" rel="noopener">
      📖 <span><strong>Trainingsplan lesen</strong><br>
      <small>Grundregeln · Signalwörter · was 1–5 bedeutet</small></span>
    </a>
    <a href="#/uebungen/abstimmungen" class="plan-link vote-link ${forMe ? 'attention' : ''}">
      🗳️ <span><strong>Abstimmungen</strong><br>
      <small>${openCount === 0 ? 'Gerade läuft keine'
        : `${openCount} offen${forMe ? ` · <strong>${forMe} ${forMe === 1 ? 'wartet' : 'warten'} auf dich</strong>` : ''}`}</small></span>
    </a>
    <a href="#/uebungen/neu" class="btn btn-primary">＋ Neue Übung</a>

    ${hasGames ? `
      <fieldset class="field list-filter">
        <legend class="visually-hidden">Übungen filtern</legend>
        <div class="choice-row">
          <label class="choice"><input type="radio" name="category" value="" ${onlyGames ? '' : 'checked'}><span>Alle</span></label>
          <label class="choice"><input type="radio" name="category" value="${DENKSPIEL}" ${onlyGames ? 'checked' : ''}><span>Denkspiele</span></label>
        </div>
      </fieldset>` : ''}
    <div id="exercise-lists"></div>

    <p class="muted small center">
      <a href="anleitung.html">📲 Anleitung: App aufs iPhone holen</a> – zum Weiterschicken an die Familie
    </p>
  `;

  const drawLists = () => {
    const visible = (e) => !onlyGames || e.category === DENKSPIEL;
    const shown = active.filter(visible);
    const shownArchive = archived.filter(visible);
    container.querySelector('#exercise-lists').innerHTML = `
      ${shown.length === 0
        ? `<p class="empty">Noch keine Übungen. Leg die erste an!</p>`
        : `<ul class="list">${shown.map((e) => exerciseItem(e, ready(e))).join('')}</ul>`}

      ${shownArchive.length > 0 ? `
        <details class="archive">
          <summary>Archiv (${shownArchive.length})</summary>
          <ul class="list">${shownArchive.map((e) => exerciseItem(e)).join('')}</ul>
        </details>` : ''}
    `;
  };
  drawLists();
  container.querySelectorAll('[name="category"]').forEach((input) => {
    input.addEventListener('change', () => {
      onlyGames = input.value === DENKSPIEL;
      drawLists();
    });
  });
}

function exerciseItem(exercise, stageUpHint = false) {
  const stage = exercise.stages.find((s) => s.number === exercise.current_stage);
  return `
    <li>
      <a class="list-item" href="#/uebungen/${exercise.id}">
        <span class="exercise-row">
          <span class="list-title">${escapeHtml(exercise.name)}${exercise.video_url ? ' <span class="video-badge" aria-label="mit Video">▶</span>' : ''}</span>
          <span class="stage-count" aria-label="${stageLabel(exercise)}">${exercise.current_stage}<small>/${exercise.stages.length}</small></span>
        </span>
        <span class="list-sub">${stage ? `Stufe ${exercise.current_stage}: ${escapeHtml(stage.title)}` : stageLabel(exercise)}</span>
        ${stageSteps(exercise)}
        ${stageUpHint ? '<span class="hint-tag">⬆️ bereit für die nächste Stufe?</span>' : ''}
      </a>
    </li>
  `;
}

// Dünner Balken: erledigte / aktuelle / offene Stufen (Stil aus der Fortschritt-Seite)
export function stageSteps(exercise) {
  const steps = exercise.stages.map((s) => {
    const cls = s.number < exercise.current_stage ? 'done' : s.number === exercise.current_stage ? 'current' : '';
    return `<span class="stage-step ${cls}"></span>`;
  }).join('');
  return `<span class="stage-steps" aria-hidden="true" style="--steps:${exercise.stages.length}">${steps}</span>`;
}

// Dauer, Sicherheitshinweis, Material und Aufbau (nur bei Übungen mit "details")
function detailsHtml(details) {
  if (!details) return '';
  const items = (list) => list.map((text) => `<li>${escapeHtml(text)}</li>`).join('');
  return `
    ${details.duration ? `<p class="muted">Dauer: ${escapeHtml(details.duration)}</p>` : ''}
    ${details.safety ? `<p class="notice safety"><strong>⚠️ Sicherheit</strong><br>${escapeHtml(details.safety)}</p>` : ''}
    ${details.material?.length ? `<h3>Material</h3><ul class="detail-list">${items(details.material)}</ul>` : ''}
    ${details.setup?.length ? `<h3>Aufbau</h3><ol class="detail-list">${items(details.setup)}</ol>` : ''}
  `;
}

// ---------------------------------------------------------------------
// Details
// ---------------------------------------------------------------------

async function renderDetail(container, id) {
  await resolveProposals();
  const [exercise, members, exercises, proposals, { entries }] = await Promise.all([
    loadExercise(id), loadMembers(), loadExercises(), proposalsOrEmpty(),
    loadEntries({ exerciseId: id, limit: 20 }),
  ]);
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
    ${detailsHtml(exercise.details)}

    <h3>Stufen</h3>
    <ol class="stages">${stagesHtml}</ol>

    <p class="muted small">
      Angelegt ${creator ? `von ${escapeHtml(creator.display_name)} ` : ''}am ${created}
    </p>
    <div id="proposal-area"></div>
  `;

  const me = getMember().id;
  const open = proposals.filter((p) => p.status === 'open' && p.exercise_id === id);
  const openTypes = new Set(open.map((p) => p.type));
  const isLast = exercise.current_stage >= exercise.stages.length;
  const area = container.querySelector('#proposal-area');
  const hint = stageUpReady(exercise, entries, proposals);

  area.innerHTML = `
    ${open.length ? `
      <h3>Laufende Abstimmung${open.length > 1 ? 'en' : ''}</h3>
      <div class="proposal-list">${open.map((p) => proposalCard(p, { members, exercises, me }, { showExercise: false })).join('')}</div>` : ''}

    ${hint ? `
      <div class="stage-hint">
        <p><strong>⬆️ Bereit für Stufe ${exercise.current_stage + 1}?</strong><br>
        Die letzten ${HINT_COUNT} Einträge auf dieser Stufe waren alle 4 oder 5 – an verschiedenen Tagen.</p>
        <button type="button" class="btn btn-primary" data-propose="stage_up">🗳️ Stufe hoch vorschlagen</button>
      </div>` : ''}

    ${exercise.archived ? '' : `
      <h3>Etwas ändern?</h3>
      <p class="muted small">Das entscheidet die Familie gemeinsam per Abstimmung.</p>
      <div class="stack">
        ${!isLast && !openTypes.has('stage_up') && !hint ? `
          <button type="button" class="btn btn-secondary" data-propose="stage_up">⬆️ Stufe ${exercise.current_stage + 1} vorschlagen</button>` : ''}
        ${!openTypes.has('edit_exercise') ? `
          <a href="#/uebungen/${id}/aendern" class="btn btn-secondary">✏️ Übung ändern vorschlagen</a>` : ''}
        ${!openTypes.has('archive_exercise') ? `
          <button type="button" class="btn btn-secondary" data-propose="archive_exercise">🗄️ Archivieren vorschlagen</button>` : ''}
      </div>`}
  `;

  const refresh = async () => {
    const fresh = document.createElement('div');
    await renderDetail(fresh, id);
    container.replaceChildren(...fresh.childNodes);
  };
  bindVoteButtons(area, refresh);

  area.querySelectorAll('[data-propose]').forEach((button) => {
    button.addEventListener('click', async () => {
      const type = button.dataset.propose;
      const question = type === 'stage_up'
        ? `Abstimmung starten: „${exercise.name}“ auf Stufe ${exercise.current_stage + 1}?`
        : `Abstimmung starten: „${exercise.name}“ ins Archiv? (Einträge bleiben erhalten)`;
      if (!confirm(question)) return;
      button.disabled = true;
      try {
        proposalToast(await createProposal(type, id));
        await refresh();
      } catch (err) {
        showToast(err.message);
        button.disabled = false;
      }
    });
  });

  return exercise.name;
}

// ---------------------------------------------------------------------
// Neue Übung
// ---------------------------------------------------------------------

function renderNewForm(container) {
  return renderExerciseForm(container, {
    title: 'Neue Übung',
    backHref: '#/uebungen',
    submitLabel: 'Übung anlegen',
    onSubmit: async (values) => {
      const id = await createExercise(values);
      location.hash = `#/uebungen/${id}`;
    },
  });
}

// ---------------------------------------------------------------------
// Änderung vorschlagen (gleiches Formular, schon ausgefüllt)
// ---------------------------------------------------------------------

async function renderEditForm(container, id) {
  const exercise = await loadExercise(id);
  if (!exercise) {
    container.innerHTML = '<p class="empty">Diese Übung gibt es nicht (mehr).</p>';
    return 'Übung';
  }
  renderExerciseForm(container, {
    exercise,
    title: 'Änderung vorschlagen',
    backHref: `#/uebungen/${id}`,
    submitLabel: '🗳️ Abstimmung starten',
    intro: 'Ändere, was anders sein soll. Die Familie stimmt dann darüber ab (3 Tage).',
    onSubmit: async (values) => {
      const same = values.name === exercise.name
        && values.description === (exercise.description || '')
        && JSON.stringify(values.stages) === JSON.stringify(
          exercise.stages.map((s) => ({ title: s.title, description: s.description || '' })));
      if (same) throw new Error('Du hast noch nichts geändert.');
      proposalToast(await createProposal('edit_exercise', id, values));
      location.hash = `#/uebungen/${id}`;
    },
  });
  return 'Änderung vorschlagen';
}

// Formular für Name, Beschreibung und Stufen.
// options: { exercise (zum Vorausfüllen), title, backHref, submitLabel, intro, onSubmit(values) }
function renderExerciseForm(container, { exercise, title, backHref, submitLabel, intro, onSubmit }) {
  container.innerHTML = `
    <a href="${backHref}" class="back-link">‹ Abbrechen</a>
    ${intro ? `<p class="muted">${intro}</p>` : ''}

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
      <button type="submit" class="btn btn-primary">${submitLabel}</button>
    </form>
  `;

  const form = container.querySelector('#exercise-form');
  const list = container.querySelector('#stage-list');

  if (exercise) {
    form.name.value = exercise.name;
    form.description.value = exercise.description || '';
    exercise.stages.forEach((stage) => addStageRow(list, stage));
    if (exercise.current_stage > 1) {
      list.insertAdjacentHTML('beforebegin', `<p class="muted small">Ihr seid gerade auf Stufe ${exercise.current_stage}. Fallen Stufen weg, bleibt ihr höchstens auf der letzten.</p>`);
    }
  } else {
    addStageRow(list);   // mit einer Stufe beginnen
  }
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
      await onSubmit({ name, description, stages });
    } catch (err) {
      setBusy(form, false);
      showError(err.message);
    }

    function showError(text, field) {
      errorBox.textContent = text;
      field?.focus();
    }
  });

  return title;
}

// Fügt ein Eingabefeld-Paar (Titel + Beschreibung) für eine Stufe hinzu
function addStageRow(list, stage = null) {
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
  if (stage) {
    li.querySelector('input').value = stage.title;
    li.querySelector('textarea').value = stage.description || '';
  }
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
