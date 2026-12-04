// Service Worker für Kira Training – macht die App offline startfähig.
//
// Strategie für die App-Dateien: "Netz zuerst, Speicher als Ersatz".
//   Online  -> immer die neueste Version laden (und für offline merken).
//   Offline -> die gemerkte Version aus dem Speicher nehmen.
// Daten von Supabase laufen NICHT hier durch – die speichert die App selbst
// (IndexedDB, siehe js/store.js). Videos werden nicht gespeichert (zu groß).

const CACHE = 'kira-app-v6';
const NETWORK_TIMEOUT_MS = 4000;

// Diese Dateien werden bei der Installation sofort gespeichert.
// Neue Dateien hier eintragen (und CACHE-Version erhöhen).
const APP_FILES = [
  './',
  'index.html',
  'anleitung.html',
  'manifest.webmanifest',
  'css/style.css',
  'fonts/barlow-condensed-latin-700-normal.woff2',
  'fonts/barlow-condensed-latin-800-normal.woff2',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'js/app.js',
  'js/auth.js',
  'js/config.js',
  'js/data.js',
  'js/stage-hint.js',
  'js/store.js',
  'js/supabase.js',
  'js/utils.js',
  'js/vendor/chart.js',
  'js/vendor/supabase.js',
  'js/views/abstimmungen.js',
  'js/views/eintragen.js',
  'js/views/fortschritt.js',
  'js/views/entry-fields.js',
  'js/views/login.js',
  'js/views/tagebuch.js',
  'js/views/uebungen.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  // Alte Speicher-Versionen aufräumen
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Nur eigene Dateien, nur GET, keine Videos
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/videos/') || request.headers.has('range')) return;

  event.respondWith(networkFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    // Offline oder zu langsam: gespeicherte Version
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    // Seitenaufruf ohne Treffer -> Startseite der App
    if (request.mode === 'navigate') {
      const shell = await cache.match('index.html');
      if (shell) return shell;
    }
    return Response.error();
  }
}

function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(request).then(
      (response) => { clearTimeout(timer); resolve(response); },
      (err) => { clearTimeout(timer); reject(err); },
    );
  });
}
