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
import { escapeHtml } from './utils.js';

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
    render: placeholder('Hier erscheinen Diagramme und Zähler (Schritt 7).'),
  },
};

const DEFAULT_ROUTE = 'eintragen';

function placeholder(text) {
  return (container) => {
    container.innerHTML = `<section class="card"><p>${text}</p></section>`;
  };
}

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
}

function updateUserButton() {
  const member = getMember();
  document.getElementById('user-button').innerHTML =
    `<span aria-hidden="true">👤</span> ${escapeHtml(member.display_name)}`;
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
