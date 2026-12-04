// Alle Zugriffe auf die Datenbank an einer Stelle.
// (In Schritt 6 kommt hier das Zwischenspeichern für offline dazu.)

import { supabase } from './supabase.js';
import { friendlyError } from './utils.js';

// Alle Übungen der Familie inkl. Stufen (aktive und archivierte).
// Stufen sind nach Nummer sortiert.
export async function loadExercises() {
  const { data, error } = await supabase
    .from('exercises')
    .select('id, name, description, current_stage, archived, created_at, created_by, stages(number, title, description)')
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
