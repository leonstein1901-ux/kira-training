// Alle Zugriffe auf die Datenbank an einer Stelle – mit Offline-Unterstützung.
//
// Lesen:     erst online versuchen; klappt das nicht, den Zwischenspeicher
//            vom letzten Mal nehmen (Übungen, Mitglieder, letzte Einträge).
// Einträge:  werden IMMER zuerst lokal in die Warteschlange gelegt und dann
//            hochgeladen (syncNow). Ohne Netz bleiben sie dort, bis wieder
//            Internet da ist.
// Übungen anlegen und Abstimmen brauchen Internet.

import { supabase } from './supabase.js';
import { friendlyError } from './utils.js';
import { cacheGet, cacheSet, queueAll, queueAdd, queuePut, queueRemove } from './store.js';

const RECENT_LIMIT = 200;   // so viele Einträge werden für offline gemerkt

// Ist ein Fehler "kein Netz" (dann später nochmal versuchen)?
function isNetworkError(error) {
  const msg = error?.message || String(error);
  return !navigator.onLine || /fetch|network|load failed|timeout/i.test(msg);
}

// Online laden und merken – oder bei Netzproblemen das Gemerkte liefern
async function withCache(key, loader) {
  try {
    const data = await loader();
    await cacheSet(key, data);
    return data;
  } catch (err) {
    if (!isNetworkError(err)) throw err;
    const cached = await cacheGet(key);
    if (cached === undefined) {
      throw new Error('Keine Internetverbindung und noch nichts auf dem Gerät gespeichert.');
    }
    return cached;
  }
}

// ---------------------------------------------------------------------
// Übungen & Mitglieder
// ---------------------------------------------------------------------

// Alle Übungen der Familie inkl. Stufen (aktive und archivierte).
export function loadExercises() {
  return withCache('exercises', async () => {
    const { data, error } = await supabase
      .from('exercises')
      // "*" statt einzelner Spalten: So läuft die App auch, solange ein
      // Datenbank-Update (z. B. update_04) noch nicht ausgeführt wurde.
      .select('*, stages(number, title, description)')
      .order('name');
    if (error) throw error;
    for (const exercise of data) exercise.stages.sort((a, b) => a.number - b.number);
    return data;
  }).catch(rethrowFriendly);
}

export async function loadExercise(id) {
  const exercises = await loadExercises();
  return exercises.find((e) => e.id === id) || null;
}

// Neue Übung anlegen (braucht Internet). Gibt die ID zurück.
export async function createExercise({ name, description, stages }) {
  const { data, error } = await supabase.rpc('create_exercise', {
    p_name: name,
    p_description: description,
    p_stages: stages,
  });
  if (error) throw new Error(friendlyError(error));
  return data;
}

export function loadMembers() {
  return withCache('members', async () => {
    const { data, error } = await supabase.from('members').select('id, display_name').order('display_name');
    if (error) throw error;
    return data;
  }).catch(rethrowFriendly);
}

function rethrowFriendly(err) {
  throw new Error(friendlyError(err));
}

// ---------------------------------------------------------------------
// Einträge lesen
// ---------------------------------------------------------------------

// Einträge, neueste zuerst. Optional gefiltert nach Übung und/oder Person.
// Noch nicht hochgeladene Einträge sind mit "_pending: true" markiert.
// Ergebnis: { entries, offline }  (offline = Daten vom Gerät)
export async function loadEntries({ exerciseId, memberId, offset = 0, limit = 50 } = {}) {
  const ops = await queueAll();
  let entries;
  let offline = false;

  try {
    let query = supabase
      .from('entries')
      .select('*')
      .order('trained_at', { ascending: false })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    if (exerciseId) query = query.eq('exercise_id', exerciseId);
    if (memberId) query = query.eq('member_id', memberId);
    const { data, error } = await query;
    if (error) throw error;
    entries = data;

    // Die neuesten Einträge (ohne Filter) für offline merken
    if (!exerciseId && !memberId && offset === 0 && limit >= RECENT_LIMIT) {
      await cacheSet('entries', data);
    }
  } catch (err) {
    if (!isNetworkError(err)) throw new Error(friendlyError(err));
    offline = true;
    entries = ((await cacheGet('entries')) || [])
      .filter((e) => (!exerciseId || e.exercise_id === exerciseId) && (!memberId || e.member_id === memberId))
      .slice(offset, offset + limit);
  }

  // Ausstehende Änderungen (nur auf der ersten Seite) darüberlegen
  if (offset === 0) {
    entries = applyPending(entries, ops)
      .filter((e) => (!exerciseId || e.exercise_id === exerciseId) && (!memberId || e.member_id === memberId));
  }
  return { entries, offline };
}

// Alle Einträge seit einem Datum (für die Fortschritts-Seite).
// Offline: das zuletzt Geladene vom Gerät. Ergebnis: { entries, offline }
export async function loadEntriesSince(sinceIso) {
  const ops = await queueAll();
  let entries;
  let offline = false;
  try {
    const { data, error } = await supabase
      .from('entries')
      .select('id, exercise_id, stage_number, member_id, rating, distraction, trained_at, created_at')
      .gte('trained_at', sinceIso)
      .order('trained_at', { ascending: false })
      .limit(5000);
    if (error) throw error;
    entries = data;
    await cacheSet('progress-entries', data);
  } catch (err) {
    if (!isNetworkError(err)) throw new Error(friendlyError(err));
    offline = true;
    entries = ((await cacheGet('progress-entries')) || (await cacheGet('entries')) || []);
  }
  entries = applyPending(entries, ops).filter((e) => e.trained_at >= sinceIso);
  return { entries, offline };
}

// Ausstehende Warteschlange auf eine Liste von Einträgen anwenden
function applyPending(entries, ops) {
  const byId = new Map(entries.map((e) => [e.id, e]));
  for (const op of ops) {
    if (op.type === 'create') byId.set(op.entryId, { ...op.data, _pending: true });
    if (op.type === 'update' && byId.has(op.entryId)) {
      byId.set(op.entryId, { ...byId.get(op.entryId), ...op.data, _pending: true });
    }
    if (op.type === 'delete') byId.delete(op.entryId);
  }
  return [...byId.values()].sort((a, b) =>
    b.trained_at.localeCompare(a.trained_at) || (b.created_at || '').localeCompare(a.created_at || ''));
}

export async function loadEntry(id) {
  const ops = await queueAll();
  let entry = null;
  try {
    const { data, error } = await supabase.from('entries').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    entry = data;
  } catch (err) {
    if (!isNetworkError(err)) throw new Error(friendlyError(err));
    entry = ((await cacheGet('entries')) || []).find((e) => e.id === id) || null;
  }
  const list = applyPending(entry ? [entry] : [], ops.filter((op) => op.entryId === id));
  return list[0] || null;
}

// ---------------------------------------------------------------------
// Einträge schreiben (immer über die Warteschlange)
// ---------------------------------------------------------------------

// entry: { id, exercise_id, stage_number, member_id, rating, distraction, note, trained_at }
// Gibt true zurück, wenn der Eintrag schon hochgeladen ist, sonst false.
export async function createEntry(entry) {
  const now = new Date().toISOString();
  await queueAdd({ type: 'create', entryId: entry.id, data: { ...entry, created_at: now, updated_at: now } });
  await syncNow();
  return !(await isPending(entry.id));
}

// Nur eigene Einträge lassen sich ändern (regelt die Datenbank).
export async function updateEntry(id, fields) {
  const ops = await queueAll();
  const pendingCreate = ops.find((op) => op.type === 'create' && op.entryId === id);
  if (pendingCreate) {
    // Noch nicht hochgeladen -> einfach den wartenden Eintrag anpassen
    pendingCreate.data = { ...pendingCreate.data, ...fields };
    await queuePut(pendingCreate);
  } else {
    await queueAdd({ type: 'update', entryId: id, data: fields });
  }
  await syncNow();
}

export async function deleteEntry(id) {
  const ops = await queueAll();
  const related = ops.filter((op) => op.entryId === id);
  if (related.some((op) => op.type === 'create')) {
    // Nie hochgeladen -> einfach aus der Warteschlange entfernen
    for (const op of related) await queueRemove(op.opId);
    return;
  }
  await queueAdd({ type: 'delete', entryId: id });
  await syncNow();
}

async function isPending(entryId) {
  return (await queueAll()).some((op) => op.entryId === entryId);
}

export async function pendingCount() {
  const ops = await queueAll();
  return new Set(ops.map((op) => op.entryId)).size;
}

// ---------------------------------------------------------------------
// Synchronisieren: Warteschlange der Reihe nach hochladen
// ---------------------------------------------------------------------

let syncRunning = null;

export function syncNow() {
  // Läuft schon ein Sync, auf diesen warten statt einen zweiten zu starten
  if (!syncRunning) {
    syncRunning = doSync().finally(() => { syncRunning = null; });
  }
  return syncRunning;
}

async function doSync() {
  if (!navigator.onLine) return;
  const ops = await queueAll();
  for (const op of ops) {
    try {
      let result;
      if (op.type === 'create') {
        // upsert: falls der Eintrag schon oben ist (z. B. Verbindung brach
        // nach dem Speichern ab), wird er nicht doppelt angelegt
        result = await supabase.from('entries').upsert(op.data, { onConflict: 'id' });
      } else if (op.type === 'update') {
        result = await supabase.from('entries').update(op.data).eq('id', op.entryId);
      } else if (op.type === 'delete') {
        result = await supabase.from('entries').delete().eq('id', op.entryId);
      }
      if (result.error) throw result.error;
      await queueRemove(op.opId);
    } catch (err) {
      if (isNetworkError(err)) return;   // später nochmal
      // Dauerhafter Fehler (z. B. keine Berechtigung): merken und anhalten,
      // damit nichts verloren geht und die Reihenfolge stimmt
      op.error = friendlyError(err);
      await queuePut(op);
      console.warn('Eintrag konnte nicht hochgeladen werden:', op, err);
      return;
    }
  }
}

// ---------------------------------------------------------------------
// Abstimmungen (brauchen Internet; Lesen geht offline aus dem Speicher)
// ---------------------------------------------------------------------

// Abgelaufene Vorschläge auswerten lassen (die Datenbank entscheidet).
// Ohne Netz einfach nichts tun.
export async function resolveProposals() {
  try {
    await supabase.rpc('resolve_proposals');
  } catch { /* offline – beim nächsten Mal */ }
}

// Alle offenen und die in den letzten 14 Tagen entschiedenen Vorschläge,
// jeweils mit Stimmen. Neueste zuerst.
export function loadProposals() {
  return withCache('proposals', async () => {
    const since = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString();
    const { data, error } = await supabase
      .from('proposals')
      .select('id, type, exercise_id, payload, created_by, created_at, deadline, status, resolved_at, votes(member_id, vote)')
      .or(`status.eq.open,resolved_at.gte.${since}`)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  }).catch(rethrowFriendly);
}

// type: 'stage_up' | 'archive_exercise' | 'edit_exercise'
// changes (nur bei edit_exercise): { name, description, stages: [{title, description}] }
// Ergebnis: Status direkt danach ('open', oder 'accepted' wenn z. B. nur ein Mitglied)
export async function createProposal(type, exerciseId, changes = {}) {
  const { data: id, error } = await supabase.rpc('create_proposal', {
    p_type: type,
    p_exercise_id: exerciseId,
    p_changes: changes,
  });
  if (error) throw new Error(friendlyError(error));
  const { data } = await supabase.from('proposals').select('status').eq('id', id).single();
  notifyProposalsChanged();
  return data?.status || 'open';
}

// vote: 'yes' | 'no'. Ergebnis: Status des Vorschlags danach.
export async function castVote(proposalId, vote) {
  const { data, error } = await supabase.rpc('cast_vote', { p_proposal_id: proposalId, p_vote: vote });
  if (error) throw new Error(friendlyError(error));
  notifyProposalsChanged();
  return data;
}

// z. B. für das Badge unten in der Navigation
function notifyProposalsChanged() {
  window.dispatchEvent(new CustomEvent('kira:proposals'));
}
