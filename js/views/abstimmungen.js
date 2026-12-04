// Abstimmungen: #/uebungen/abstimmungen
//
// Änderungen an Übungen (ändern, archivieren, Stufe hoch) entscheidet die
// Familie gemeinsam. Regeln (prüft die Datenbank, siehe resolve_proposals):
//   * Wer vorschlägt, stimmt automatisch mit Ja.
//   * Angenommen, sobald mehr als die Hälfte aller Mitglieder Ja sagt.
//   * Abgelehnt, sobald mindestens die Hälfte Nein sagt.
//   * Nach 3 Tagen: Mehrheit der abgegebenen Stimmen; Gleichstand = abgelehnt.

import { getMember } from '../auth.js';
import { loadProposals, loadMembers, loadExercises, castVote, resolveProposals } from '../data.js';
import { escapeHtml, showToast } from '../utils.js';

export async function renderAbstimmungen(container) {
  await resolveProposals();
  const [proposals, members, exercises] = await Promise.all([loadProposals(), loadMembers(), loadExercises()]);
  const me = getMember().id;

  const open = proposals.filter((p) => p.status === 'open');
  // Offene, bei denen ich noch nicht abgestimmt habe, zuerst
  open.sort((a, b) => Number(hasVoted(a, me)) - Number(hasVoted(b, me)));
  const decided = proposals.filter((p) => p.status !== 'open');
  const ctx = { members, exercises, me };

  container.innerHTML = `
    <a href="#/uebungen" class="back-link">‹ Alle Übungen</a>

    <p class="muted small rules">
      Angenommen, sobald mehr als die Hälfte der Familie (${majority(members.length)} von ${members.length}) Ja sagt.
      Sonst entscheidet nach 3 Tagen die Mehrheit der Stimmen – bei Gleichstand bleibt alles, wie es ist.
    </p>

    <h2 class="section-title">Offen</h2>
    ${open.length === 0 ? '<p class="empty">Gerade läuft keine Abstimmung.</p>' : ''}
    <div class="proposal-list">${open.map((p) => proposalCard(p, ctx)).join('')}</div>

    ${decided.length > 0 ? `
      <h2 class="section-title">Entschieden <small class="muted">· letzte 14 Tage</small></h2>
      <div class="proposal-list">${decided.map((p) => proposalCard(p, ctx)).join('')}</div>` : ''}
  `;

  bindVoteButtons(container, () => renderAbstimmungen(container));
  return 'Abstimmungen';
}

// ---------------------------------------------------------------------
// Bausteine (auch von der Übungs-Detailseite benutzt)
// ---------------------------------------------------------------------

export function hasVoted(proposal, memberId) {
  return proposal.votes.some((v) => v.member_id === memberId);
}

// Wie viele offene Abstimmungen warten auf meine Stimme?
export function waitingForMe(proposals, memberId) {
  return proposals.filter((p) => p.status === 'open' && !hasVoted(p, memberId)).length;
}

function majority(memberCount) {
  return Math.floor(memberCount / 2) + 1;
}

const TYPE_LABELS = {
  stage_up: '⬆️ Stufe hoch',
  archive_exercise: '🗄️ Archivieren',
  edit_exercise: '✏️ Ändern',
};

export function proposalCard(p, { members, exercises, me }, { showExercise = true } = {}) {
  const exercise = exercises.find((e) => e.id === p.exercise_id);
  const before = p.payload.before || {};
  const exName = exercise?.name || before.name || 'Übung';
  const nameOf = (id) => members.find((m) => m.id === id)?.display_name || '?';
  const myVote = p.votes.find((v) => v.member_id === me)?.vote;
  const yes = p.votes.filter((v) => v.vote === 'yes');
  const no = p.votes.filter((v) => v.vote === 'no');
  const missing = members.filter((m) => !p.votes.some((v) => v.member_id === m.id));

  let status;
  if (p.status === 'open') status = `<span class="pill">läuft · ${timeLeft(p.deadline)}</span>`;
  else if (p.status === 'accepted') status = '<span class="pill pill-yes">✓ angenommen</span>';
  else status = '<span class="pill pill-no">✗ abgelehnt</span>';

  return `
    <article class="card proposal ${p.status}" data-id="${p.id}">
      <div class="proposal-head">
        <strong>${TYPE_LABELS[p.type]}${showExercise ? `: ${exercise
          ? `<a href="#/uebungen/${exercise.id}">${escapeHtml(exName)}</a>` : escapeHtml(exName)}` : ''}</strong>
        ${status}
      </div>

      ${changeDetails(p)}

      <p class="muted small">
        Vorgeschlagen von ${escapeHtml(nameOf(p.created_by))} am ${new Date(p.created_at).toLocaleDateString('de-DE')}
        ${p.resolved_at && p.status !== 'open' ? ` · entschieden am ${new Date(p.resolved_at).toLocaleDateString('de-DE')}` : ''}
      </p>

      <p class="vote-count">
        <span>👍 Ja ${yes.length}</span> <span>👎 Nein ${no.length}</span>
        <span class="muted">· ${p.votes.length} von ${members.length} haben abgestimmt</span>
      </p>
      <p class="muted small">
        ${yes.length ? `Ja: ${yes.map((v) => escapeHtml(nameOf(v.member_id))).join(', ')}` : ''}
        ${no.length ? `${yes.length ? ' · ' : ''}Nein: ${no.map((v) => escapeHtml(nameOf(v.member_id))).join(', ')}` : ''}
        ${p.status === 'open' && missing.length ? ` · Fehlt noch: ${missing.map((m) => escapeHtml(m.display_name)).join(', ')}` : ''}
      </p>

      ${p.status === 'open' ? `
        <div class="vote-buttons">
          <button type="button" class="btn btn-choice ${myVote === 'yes' ? 'selected' : ''}" data-vote="yes"
                  aria-pressed="${myVote === 'yes'}">👍 Ja</button>
          <button type="button" class="btn btn-choice ${myVote === 'no' ? 'selected' : ''}" data-vote="no"
                  aria-pressed="${myVote === 'no'}">👎 Nein</button>
        </div>
        <p class="muted small">${myVote
          ? `Deine Stimme: <strong>${myVote === 'yes' ? 'Ja' : 'Nein'}</strong> – du kannst sie noch ändern.`
          : '<strong>Du hast noch nicht abgestimmt.</strong>'}</p>` : ''}
    </article>`;
}

// Was soll sich ändern? (vorher -> nachher)
function changeDetails(p) {
  const before = p.payload.before || {};
  const after = p.payload.after || {};

  if (p.type === 'stage_up') {
    const next = before.stages?.[after.current_stage - 1];
    return `<p>Von Stufe ${before.current_stage} auf <strong>Stufe ${after.current_stage}</strong>${
      next ? `: ${escapeHtml(next.title)}` : ''}</p>`;
  }
  if (p.type === 'archive_exercise') {
    return '<p>Die Übung kommt ins Archiv. Alle Einträge bleiben erhalten.</p>';
  }

  // edit_exercise: nur zeigen, was sich wirklich ändert
  const parts = [];
  if (before.name !== after.name) {
    parts.push(`<li>Name: <del>${escapeHtml(before.name)}</del> → <ins>${escapeHtml(after.name)}</ins></li>`);
  }
  if ((before.description || '') !== (after.description || '')) {
    parts.push(`<li>Beschreibung: <ins class="prewrap">${escapeHtml(after.description || '(leer)')}</ins></li>`);
  }
  const stagesBefore = before.stages || [];
  const stagesAfter = after.stages || [];
  if (JSON.stringify(stagesBefore) !== JSON.stringify(stagesAfter)) {
    const rows = stagesAfter.map((s, i) => {
      const old = stagesBefore[i];
      const changed = !old || old.title !== s.title || (old.description || '') !== (s.description || '');
      return `<li class="${changed ? 'changed' : ''}">${escapeHtml(s.title)}${
        old && old.title !== s.title ? ` <small class="muted">(vorher: ${escapeHtml(old.title)})</small>` : ''}${
        !old ? ' <small class="muted">(neu)</small>' : ''}</li>`;
    }).join('');
    const removed = stagesBefore.slice(stagesAfter.length)
      .map((s) => `<li><del>${escapeHtml(s.title)}</del></li>`).join('');
    parts.push(`<li>Stufen:<ol class="stage-diff">${rows}${removed}</ol></li>`);
  }
  return parts.length ? `<ul class="change-list">${parts.join('')}</ul>` : '<p class="muted">Keine Änderung.</p>';
}

// "noch 2 Tage" / "noch 5 Std." / "endet gleich"
function timeLeft(deadline) {
  const hours = (new Date(deadline) - Date.now()) / 3600000;
  if (hours >= 36) return `noch ${Math.round(hours / 24)} Tage`;
  if (hours >= 1) return `noch ${Math.round(hours)} Std.`;
  return 'endet gleich';
}

// Ja/Nein-Knöpfe aller Karten im Container aktivieren
export function bindVoteButtons(container, refresh) {
  container.querySelectorAll('.proposal [data-vote]').forEach((button) => {
    button.addEventListener('click', async () => {
      const card = button.closest('.proposal');
      card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      try {
        const status = await castVote(card.dataset.id, button.dataset.vote);
        if (status === 'accepted') showToast('✓ Abgestimmt – der Vorschlag ist angenommen!');
        else if (status === 'rejected') showToast('Abgestimmt – der Vorschlag ist abgelehnt.');
        else showToast('✓ Stimme gespeichert');
        await refresh();
      } catch (err) {
        showToast(err.message);
        card.querySelectorAll('button').forEach((b) => { b.disabled = false; });
      }
    });
  });
}
