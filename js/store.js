// Lokaler Speicher auf dem Gerät (IndexedDB) für den Offline-Betrieb.
//
// Zwei Bereiche:
//   "queue" – Warteschlange: Einträge, die noch hochgeladen werden müssen
//             (anlegen / ändern / löschen), in der richtigen Reihenfolge.
//   "kv"    – Zwischenspeicher für Übungen, Mitglieder und letzte Einträge,
//             damit die App auch ohne Netz etwas anzeigen kann.

const DB_NAME = 'kira';
const DB_VERSION = 1;
let dbPromise = null;

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('queue', { keyPath: 'opId', autoIncrement: true });
        db.createObjectStore('kv');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return dbPromise;
}

// Kleine Hilfe: eine Aktion in einer Transaktion ausführen
async function run(storeName, mode, action) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const result = action(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(result?.result ?? result);
    tx.onerror = () => reject(tx.error);
  });
}

// ----- Zwischenspeicher -----

export function cacheGet(key) {
  return run('kv', 'readonly', (store) => store.get(key));
}

export function cacheSet(key, value) {
  return run('kv', 'readwrite', (store) => store.put(value, key));
}

// ----- Warteschlange -----
// op: { type: 'create' | 'update' | 'delete', entryId, data }

export function queueAll() {
  return run('queue', 'readonly', (store) => store.getAll());
}

export async function queueAdd(op) {
  await run('queue', 'readwrite', (store) => store.add({ ...op, queuedAt: Date.now() }));
  notifyQueueChanged();
}

export async function queuePut(op) {
  await run('queue', 'readwrite', (store) => store.put(op));
  notifyQueueChanged();
}

export async function queueRemove(opId) {
  await run('queue', 'readwrite', (store) => store.delete(opId));
  notifyQueueChanged();
}

// Andere Teile der App (z. B. der Hinweis "wird später hochgeladen")
// hören auf dieses Ereignis.
function notifyQueueChanged() {
  window.dispatchEvent(new CustomEvent('kira:queue'));
}
