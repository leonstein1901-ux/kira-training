// Kleine Helfer, die überall gebraucht werden.

// Text sicher in HTML einsetzen (verhindert, dass z. B. ein Name mit "<"
// die Seite kaputt macht).
export function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Macht aus technischen Fehlern verständliche deutsche Meldungen.
export function friendlyError(error) {
  const msg = error?.message || String(error);
  if (!navigator.onLine || /Failed to fetch|NetworkError|Load failed/i.test(msg)) {
    return 'Keine Internetverbindung. Bitte später nochmal versuchen.';
  }
  if (/anonymous sign-ins are disabled/i.test(msg)) {
    return 'Anmeldung ist in Supabase noch nicht freigeschaltet (Authentication → Sign In / Providers → „Allow anonymous sign-ins“).';
  }
  if (/rate limit/i.test(msg)) {
    return 'Zu viele Anmeldeversuche. Bitte in ein paar Minuten nochmal versuchen.';
  }
  // Meldungen aus unseren Datenbankfunktionen sind schon auf Deutsch
  return msg;
}
