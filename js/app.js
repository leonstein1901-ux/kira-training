// Einstiegspunkt der App.
// - Ist das Gerät noch nicht angemeldet, kommt zuerst der Anmeldebildschirm.
// - Sonst: Navigation unten + die jeweilige Seite.
//
// Adressen (Hash-Routing), z. B.:
//   #/eintragen            -> Seite "eintragen"
//   #/uebungen/neu         -> Seite "uebungen", Parameter ["neu"]
//   #/uebungen/<id>        -> Seite "uebungen", Parameter ["<id>"]

import { getMember, verifyMember, forgetMember } from './auth.js';
import { renderLogin } from './views/login.js';
import { renderUebungen } from './views/uebungen.js';
import { renderEintragen } from './views/eintragen.js';
import { renderTagebuch } from './views/tagebuch.js';
import { renderFortschritt } from './views/fortschritt.js';
import { escapeHtml } from './utils.js';
import { syncNow, pendingCount, loadProposals, resolveProposals } from './data.js';
import { waitingForMe } from './views/abstimmungen.js';
import { queueAll } from './store.js';

// Jede Seite: Titel (für Tab und Kopfzeile) + Funktion, die sie zeichnet.
// render(container, params) darf async sein und gibt optional einen
// eigenen Titel zurück (z. B. den Namen einer Übung).
const routes = {
  eintragen: {
    title: 'Eintragen',
    render: renderEintragen,
  },
  tagebuch: {
    title: 'Tagebuch',
    render: renderTagebuch,
  },
  uebungen: {
    title: 'Übungen',
    render: renderUebungen,
  },
  fortschritt: {
    title: 'Fortschritt',
    render: renderFortschritt,
  },
};

const DEFAULT_ROUTE = 'eintragen';

// Liest die Adresse, z. B. "#/uebungen/neu" -> { name: "uebungen", params: ["neu"] }
function currentRoute() {
  const [name, ...params] = location.hash.replace(/^#\/?/, '').split('/');
  return routes[name] ? { name, params } : { name: DEFAULT_ROUTE, params: [] };
}

// Zählt mit, damit eine langsame alte Seite keine neuere überschreibt
let renderCounter = 0;

// Zeigt die aktuelle Seite an und markiert den passenden Tab
async function render() {
  if (!getMember()) return;   // nicht angemeldet -> Anmeldebildschirm bleibt

  const { name, params } = currentRoute();
  const route = routes[name];
  const myRender = ++renderCounter;

  document.querySelectorAll('.tabbar a').forEach((link) => {
    const active = link.dataset.route === name;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  setTitle(route.title);
  const view = document.getElementById('view');
  view.innerHTML = '<p class="muted">Lädt …</p>';
  window.scrollTo(0, 0);

  // Jede Seite zeichnet in einen eigenen, neuen Container. Erst wenn sie
  // fertig ist (und noch aktuell), wird er angezeigt.
  const container = document.createElement('div');
  try {
    const customTitle = await route.render(container, params);
    if (myRender !== renderCounter) return;   // inzwischen woanders hin navigiert
    if (customTitle) setTitle(customTitle);
  } catch (err) {
    console.error(err);
    if (myRender !== renderCounter) return;
    container.innerHTML = `<p class="error">Fehler beim Laden: ${escapeHtml(err.message)}</p>`;
  }
  view.replaceChildren(container);
}

function setTitle(title) {
  document.getElementById('page-title').textContent = title;
  document.title = `${title} · Kira Training`;
}

// Anmeldebildschirm zeigen (ohne Navigation unten)
function showLogin() {
  document.body.classList.add('logged-out');
  document.getElementById('page-title').textContent = 'Kira Training';
  document.title = 'Kira Training';
  renderLogin(document.getElementById('view'), showApp);
}

// Die eigentliche App zeigen
function showApp() {
  document.body.classList.remove('logged-out');
  updateUserButton();
  render();
  syncAndRefresh();
  updateVoteBadge();
}

function updateUserButton() {
  const member = getMember();
  document.getElementById('user-button').innerHTML =
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>${escapeHtml(member.display_name)}`;
}

// Tipp auf den eigenen Namen oben rechts: Person wechseln
document.getElementById('user-button').addEventListener('click', () => {
  const member = getMember();
  if (confirm(`Angemeldet als ${member.display_name}.\n\nAuf diesem Gerät eine andere Person auswählen?`)) {
    forgetMember();
    showLogin();
  }
});

window.addEventListener('hashchange', render);

// ---------------------------------------------------------------------
// Offline-Hinweis und automatisches Hochladen
// ---------------------------------------------------------------------

async function updateSyncBanner() {
  const banner = document.getElementById('sync-banner');
  const count = await pendingCount();
  const failed = (await queueAll()).find((op) => op.error);
  const n = count === 1 ? '1 Eintrag wartet' : `${count} Einträge warten`;

  let text = '';
  if (failed) text = `⚠️ Ein Eintrag konnte nicht hochgeladen werden: ${failed.error}`;
  else if (!navigator.onLine) text = count ? `📴 Offline · ${n} auf Upload` : '📴 Offline';
  else if (count) text = `⏳ ${n} auf Upload …`;

  banner.textContent = text;
  banner.hidden = !text || !getMember();
  banner.classList.toggle('sync-error', Boolean(failed));
}

async function syncAndRefresh() {
  if (!getMember()) return;
  const before = await pendingCount();
  await syncNow();
  const after = await pendingCount();
  updateSyncBanner();
  // Wurde etwas hochgeladen, aktuelle Seite neu zeichnen (z. B. Tagebuch)
  if (after < before && !location.hash.match(/^#\/(tagebuch|uebungen)\/./)) render();
}

// ---------------------------------------------------------------------
// Badge "Abstimmungen, die auf meine Stimme warten" am Tab Übungen
// ---------------------------------------------------------------------

let badgeCounter = 0;   // nur die neueste Abfrage darf das Badge setzen

async function updateVoteBadge() {
  const myCall = ++badgeCounter;
  const member = getMember();
  const badge = document.getElementById('vote-badge');
  if (!member) { badge.hidden = true; return; }
  try {
    await resolveProposals();   // abgelaufene Fristen auswerten
    const count = waitingForMe(await loadProposals(), member.id);
    if (myCall !== badgeCounter) return;
    badge.textContent = count;
    badge.hidden = count === 0;
    badge.setAttribute('aria-label', `${count} Abstimmung${count === 1 ? '' : 'en'} warten auf dich`);
  } catch {
    // offline ohne gespeicherte Daten – Badge so lassen
  }
}

window.addEventListener('kira:proposals', updateVoteBadge);
window.addEventListener('hashchange', () => {
  if (location.hash.startsWith('#/uebungen')) updateVoteBadge();
});
window.addEventListener('kira:queue', updateSyncBanner);
window.addEventListener('offline', updateSyncBanner);
window.addEventListener('online', syncAndRefresh);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    syncAndRefresh();
    updateVoteBadge();
  }
});
// Neue Abstimmungen der anderen alle 5 Minuten nachsehen (solange die App offen ist)
setInterval(updateVoteBadge, 5 * 60000);
// Sicherheitsnetz: jede Minute nachsehen, falls noch etwas wartet
setInterval(async () => { if (await pendingCount()) syncAndRefresh(); }, 60000);

// Start
if (getMember()) {
  showApp();
  // Im Hintergrund prüfen, ob das Gerät noch verknüpft ist (nur online möglich)
  verifyMember().then((status) => {
    if (status === 'unlinked') {
      forgetMember();
      showLogin();
    } else if (status === 'ok') {
      updateUserButton();   // falls sich z. B. der Name geändert hat
    }
  });
} else {
  showLogin();
}

// Service Worker anmelden (nötig, damit die App installierbar / offline-fähig wird)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((err) => {
    console.warn('Service Worker konnte nicht registriert werden:', err);
  });
}
