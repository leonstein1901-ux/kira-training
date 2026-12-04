// Alle Zugriffe auf die Datenbank an einer Stelle.
// (In Schritt 6 kommt hier das Zwischenspeichern für offline dazu.)

import { supabase } from './supabase.js';
import { friendlyError } from './utils.js';

// Alle Übungen der Familie inkl. Stufen (aktive und archivierte).
// Stufen sind nach Nummer sortiert.
export async function loadExercises() {
  const { data, error } = await supabase
    .from('exercises')
    .select('id, name, description, current_stage, archived, video_url, created_at, created_by, stages(number, title, description)')
    .order('name');
  if (error) throw new Error(friendlyError(error));

  for (const exercise of data) {
    exercise.stages.sort((a, b) => a.number - b.number);
  }
  return data;
}

export async function loadExercise(id) {
  const exercises = await loadExercises();
  return exercises.find((e) => e.id === id) || null;
}

// Neue Übung anlegen. stages: [{ title, description }, …]
// Gibt die ID der neuen Übung zurück.
export async function createExercise({ name, description, stages }) {
  const { data, error } = await supabase.rpc('create_exercise', {
    p_name: name,
    p_description: description,
    p_stages: stages,
  });
  if (error) throw new Error(friendlyError(error));
  return data;
}

// Die Mitglieder der Familie (für Namen "angelegt von …" usw.)
export async function loadMembers() {
  const { data, error } = await supabase
    .from('members')
    .select('id, display_name')
    .order('display_name');
  if (error) throw new Error(friendlyError(error));
  return data;
}

// ---------------------------------------------------------------------
// Einträge
// ---------------------------------------------------------------------

// Einträge, neueste zuerst. Optional gefiltert nach Übung und/oder Person.
// offset/limit für "Mehr laden".
export async function loadEntries({ exerciseId, memberId, offset = 0, limit = 50 } = {}) {
  let query = supabase
    .from('entries')
    .select('*')
    .order('trained_at', { ascending: false })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);
  if (exerciseId) query = query.eq('exercise_id', exerciseId);
  if (memberId) query = query.eq('member_id', memberId);

  const { data, error } = await query;
  if (error) throw new Error(friendlyError(error));
  return data;
}

export async function loadEntry(id) {
  const { data, error } = await supabase.from('entries').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(friendlyError(error));
  return data;
}

// entry: { id, exercise_id, stage_number, member_id, rating, distraction, note, trained_at }
// Die id wird auf dem Gerät erzeugt (wichtig für den Offline-Sync in Schritt 6).
export async function createEntry(entry) {
  const { error } = await supabase.from('entries').insert(entry);
  if (error) throw new Error(friendlyError(error));
}

// Nur eigene Einträge lassen sich ändern (regelt die Datenbank)
export async function updateEntry(id, fields) {
  const { data, error } = await supabase.from('entries').update(fields).eq('id', id).select('id');
  if (error) throw new Error(friendlyError(error));
  if (!data.length) throw new Error('Eintrag nicht gefunden oder nicht deiner.');
}

export async function deleteEntry(id) {
  const { data, error } = await supabase.from('entries').delete().eq('id', id).select('id');
  if (error) throw new Error(friendlyError(error));
  if (!data.length) throw new Error('Eintrag nicht gefunden oder nicht deiner.');
}
