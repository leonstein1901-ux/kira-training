// Bausteine für Eintrags-Formulare (Schnell-Eintrag und Bearbeiten im Tagebuch).
// Auswahl-Knöpfe sind technisch Radio-Buttons, die wie große Knöpfe aussehen –
// so funktioniert die Auswahl ohne extra JavaScript.

import { escapeHtml, toLocalInputValue } from '../utils.js';

export const DISTRACTIONS = ['niedrig', 'mittel', 'hoch'];

// Bewertung 1–5
export function ratingField(selected = null) {
  const buttons = [1, 2, 3, 4, 5].map((n) => `
    <label class="choice choice-rating">
      <input type="radio" name="rating" value="${n}" ${n === selected ? 'checked' : ''}>
      <span>${n}</span>
    </label>`).join('');
  return `
    <fieldset class="field">
      <legend>Wie lief's?</legend>
      <div class="choice-row">${buttons}</div>
      <div class="scale-hint"><span>1 = schlecht</span><span>5 = super</span></div>
    </fieldset>`;
}

// Ablenkung niedrig / mittel / hoch
export function distractionField(selected = null) {
  const buttons = DISTRACTIONS.map((d) => `
    <label class="choice">
      <input type="radio" name="distraction" value="${d}" ${d === selected ? 'checked' : ''}>
      <span>${d}</span>
    </label>`).join('');
  return `
    <fieldset class="field">
      <legend>Ablenkung</legend>
      <div class="choice-row">${buttons}</div>
    </fieldset>`;
}

export function noteField(value = '') {
  return `
    <label for="note">Notiz (optional)</label>
    <textarea id="note" name="note" rows="3" maxlength="1000"
              placeholder="z. B. Jogger am Weg, gut reagiert">${escapeHtml(value)}</textarea>`;
}

export function timeField(date = new Date()) {
  return `
    <label for="trained-at">Wann trainiert?</label>
    <input id="trained-at" name="trainedAt" type="datetime-local" value="${toLocalInputValue(date)}">`;
}

// Darstellung einer Bewertung als Punkte: ●●●●○
export function ratingDots(rating) {
  return `<span class="dots" aria-label="Bewertung ${rating} von 5">${'●'.repeat(rating)}${'○'.repeat(5 - rating)}</span>`;
}
