// Einstiegspunkt der App.
// - Ist das Gerät noch nicht angemeldet, kommt zuerst der Anmeldebildschirm.
// - Sonst: Navigation unten + die jeweilige Seite.

import { getMember, verifyMember, forgetMember } from './auth.js';
import { renderLogin } from './views/login.js';
import { escapeHtml } from './utils.js';

// Jede Seite hat einen Titel und eine Funktion, die ihren Inhalt (HTML) liefert.
// In den späteren Schritten ersetzen wir die Platzhalter durch echte Seiten,
// jeweils in einer eigenen Datei (z. B. js/views/eintragen.js).
const routes = {
  eintragen: {
    title: 'Eintragen',
    render: () => placeholder('Hier kommt der Schnell-Eintrag hin (Schritt 5).'),
  },
  tagebuch: {
    title: 'Tagebuch',
    render: () => placeholder('Hier erscheinen alle Trainingseinträge (Schritt 5).'),
  },
  uebungen: {
    title: 'Übungen',
    render: () => placeholder('Hier werden Übungen angelegt und verwaltet (Schritt 4).'),
  },
  fortschritt: {
    title: 'Fortschritt',
    render: () => placeholder('Hier erscheinen Diagramme und Zähler (Schritt 7).'),
  },
};

const DEFAULT_ROUTE = 'eintragen';

function placeholder(text) {
  return `
    <section class="card">
      <p>${text}</p>
    </section>
  `;
}

// Liest die aktuelle Seite aus der Adresse, z. B. "#/tagebuch" -> "tagebuch"
function currentRoute() {
  const name = location.hash.replace(/^#\//, '');
  return routes[name] ? name : DEFAULT_ROUTE;
}

// Zeigt die aktuelle Seite an und markiert den passenden Tab
function render() {
  if (!getMember()) return;   // nicht angemeldet -> Anmeldebildschirm bleibt

  const name = currentRoute();
  const route = routes[name];

  document.getElementById('page-title').textContent = route.title;
  document.title = `${route.title} · Kira Training`;

  const view = document.getElementById('view');
  view.innerHTML = route.render();
  view.scrollTop = 0;

  document.querySelectorAll('.tabbar a').forEach((link) => {
    const active = link.dataset.route === name;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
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
  const member = getMember();
  document.getElementById('user-button').innerHTML =
    `<span aria-hidden="true">👤</span> ${escapeHtml(member.display_name)}`;
  render();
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
      showApp();   // falls sich z. B. der Name geändert hat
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
