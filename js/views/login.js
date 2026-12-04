// Anmeldebildschirm: 1. Familien-Code eingeben, 2. eigenen Namen wählen.

import { lookupFamily, joinFamily } from '../auth.js';
import { escapeHtml } from '../utils.js';

// Pfote fürs Logo (gleiche Form wie das App-Icon)
const PAW = `<svg viewBox="0 0 512 512" width="56" height="56" fill="#0b0c0e">
  <ellipse cx="256" cy="320" rx="92" ry="78"/>
  <ellipse cx="158" cy="218" rx="37" ry="48" transform="rotate(-20 158 218)"/>
  <ellipse cx="218" cy="153" rx="37" ry="51" transform="rotate(-8 218 153)"/>
  <ellipse cx="294" cy="153" rx="37" ry="51" transform="rotate(8 294 153)"/>
  <ellipse cx="354" cy="218" rx="37" ry="48" transform="rotate(20 354 218)"/>
</svg>`;

// container: das Element, in das gezeichnet wird
// onDone:    wird aufgerufen, sobald die Anmeldung geklappt hat
export function renderLogin(container, onDone) {
  showCodeStep();

  // ----- Schritt 1: Familien-Code -----
  function showCodeStep(errorText = '', previousCode = '') {
    container.innerHTML = `
      <section class="login">
        <div class="login-logo" aria-hidden="true">${PAW}</div>
        <h2>Willkommen bei Kira Training</h2>
        ${installHint()}
        <form id="code-form" class="stack">
          <label for="code">Familien-Code</label>
          <input id="code" name="code" type="text" required value="${escapeHtml(previousCode)}"
                 autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">
          <p class="error" role="alert">${escapeHtml(errorText)}</p>
          <button type="submit" class="btn btn-primary">Weiter</button>
        </form>
      </section>
    `;
    const form = container.querySelector('#code-form');
    form.code.focus();

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const code = form.code.value.trim();
      setBusy(form, true);
      try {
        const names = await lookupFamily(code);
        showNameStep(code, names);
      } catch (err) {
        showCodeStep(err.message, code);
      }
    });
  }

  // ----- Schritt 2: Wer bist du? -----
  function showNameStep(code, names, errorText = '') {
    const nameButtons = names
      .map((name) => `<button type="button" class="btn btn-choice" data-name="${escapeHtml(name)}">${escapeHtml(name)}</button>`)
      .join('');

    container.innerHTML = `
      <section class="login">
        <h2>Wer bist du?</h2>
        ${names.length ? `<div class="stack">${nameButtons}</div>` : ''}

        <form id="new-name-form" class="stack">
          <label for="new-name">${names.length ? 'Neu hier? Namen eingeben' : 'Du bist die erste Person – dein Name:'}</label>
          <input id="new-name" name="newName" type="text" maxlength="40" required autocomplete="given-name">
          <button type="submit" class="btn btn-primary">Mit diesem Namen starten</button>
        </form>

        <p class="error" role="alert">${escapeHtml(errorText)}</p>
        <button type="button" class="btn btn-link" id="back">Anderen Code eingeben</button>
      </section>
    `;

    async function join(name) {
      setBusy(container, true);
      try {
        await joinFamily(code, name);
        onDone();
      } catch (err) {
        showNameStep(code, names, err.message);
      }
    }

    container.querySelectorAll('[data-name]').forEach((button) => {
      button.addEventListener('click', () => join(button.dataset.name));
    });

    container.querySelector('#new-name-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const name = event.target.newName.value.trim();
      if (name) join(name);
    });

    container.querySelector('#back').addEventListener('click', () => showCodeStep());
  }
}

// Alle Knöpfe/Felder sperren, während wir auf den Server warten
function setBusy(element, busy) {
  element.querySelectorAll('button, input').forEach((el) => { el.disabled = busy; });
}

// Auf dem iPhone in Safari (noch nicht als App vom Home-Bildschirm geöffnet):
// erst installieren, dann anmelden – Safari und die App haben getrennte Speicher.
function installHint() {
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (!isIos || isApp) return '';
  return `
    <div class="stage-hint">
      <p><strong>📲 Erst aufs iPhone holen, dann anmelden</strong><br>
      Unten auf ⋯ → Teilen → „Zum Home-Bildschirm“. Danach die App über das Pfoten-Symbol öffnen und dort anmelden.</p>
      <a href="anleitung.html" class="btn btn-secondary">Anleitung ansehen</a>
    </div>`;
}
