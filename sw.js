// Service Worker für Kira Training.
// Schritt 1: noch leer – er wird nur registriert, damit die App als PWA gilt.
// Das Zwischenspeichern für den Offline-Betrieb kommt in Schritt 6.

const VERSION = 'v1';

self.addEventListener('install', () => {
  // Neue Version sofort aktivieren, statt auf das Schließen aller Tabs zu warten
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Sofort die Kontrolle über offene Seiten übernehmen
  event.waitUntil(self.clients.claim());
});
