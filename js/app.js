// Einstiegspunkt der App.
// Aufgabe in Schritt 1: Navigation unten + Platzhalter-Seiten anzeigen
// und den Service Worker registrieren.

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

window.addEventListener('hashchange', render);
render();

// Service Worker anmelden (nötig, damit die App installierbar / offline-fähig wird)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((err) => {
    console.warn('Service Worker konnte nicht registriert werden:', err);
  });
}
