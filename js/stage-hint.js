// Wann schlägt die App "Stufe hoch?" vor?
//
// Regel (von der Familie so festgelegt):
//   Die letzten 3 Einträge auf der AKTUELLEN Stufe sind alle 4 oder 5
//   UND stammen von mindestens 2 verschiedenen Tagen.
//   (Ein einziger guter Nachmittag reicht also nicht.)
// Außerdem: Es gibt noch eine nächste Stufe, und es läuft nicht schon
// eine Abstimmung "Stufe hoch" für diese Übung.

export const HINT_COUNT = 3;
export const HINT_MIN_RATING = 4;
export const HINT_MIN_DAYS = 2;

// entries: Einträge (beliebige Übungen, beliebige Reihenfolge)
// proposals: Vorschläge (für "läuft schon?"), darf fehlen
export function stageUpReady(exercise, entries, proposals = []) {
  if (exercise.archived || exercise.current_stage >= exercise.stages.length) return false;
  const running = proposals.some((p) =>
    p.status === 'open' && p.type === 'stage_up' && p.exercise_id === exercise.id);
  if (running) return false;

  const last = entries
    .filter((e) => e.exercise_id === exercise.id && e.stage_number === exercise.current_stage)
    .sort((a, b) => b.trained_at.localeCompare(a.trained_at))
    .slice(0, HINT_COUNT);
  if (last.length < HINT_COUNT) return false;
  if (!last.every((e) => e.rating >= HINT_MIN_RATING)) return false;

  const days = new Set(last.map((e) => new Date(e.trained_at).toDateString()));
  return days.size >= HINT_MIN_DAYS;
}
