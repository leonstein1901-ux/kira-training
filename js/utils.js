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

// Kurze Meldung unten am Bildschirm, verschwindet von selbst
export function showToast(text) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);
  }
  toast.textContent = text;
  toast.classList.add('visible');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('visible'), 2500);
}

// Datum -> Wert für <input type="datetime-local"> (Ortszeit, "2026-12-04T18:30")
export function toLocalInputValue(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// "Heute", "Gestern" oder "Mi., 2. Dez."
export function dayLabel(date) {
  const d = new Date(date);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Heute';
  if (d.toDateString() === yesterday.toDateString()) return 'Gestern';
  return d.toLocaleDateString('de-DE', {
    weekday: 'short', day: 'numeric', month: 'short',
    year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  });
}

export function timeLabel(date) {
  return new Date(date).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

// Montag 0:00 der Woche, in der "date" liegt
export function startOfWeek(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const dayFromMonday = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dayFromMonday);
  return d;
}

// 3,5 statt 3.5
export function formatAvg(n) {
  return n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
