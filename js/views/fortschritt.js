// Seite "Fortschritt":
//   - Wie oft hat jede Person in den letzten 30 Tagen trainiert? (Balken)
//   - Pro aktiver Übung: "Stufe X von Y" und der Wochen-Durchschnitt der
//     Bewertungen der letzten 12 Wochen (Linie).
//
// Diagramme: Chart.js (js/vendor/chart.js). Keine Streaks, kein Druck –
// nur ein ruhiger Überblick.

import { Chart } from '../vendor/chart.js';
import { loadExercises, loadMembers, loadEntriesSince } from '../data.js';
import { escapeHtml } from '../utils.js';
import { stageLabel } from './uebungen.js';

const WEEKS = 12;
const DAYS_PER_PERSON = 30;

// Diagramme der vorigen Anzeige – werden beim nächsten Aufruf aufgeräumt
let charts = [];

export async function renderFortschritt(container) {
  charts.forEach((chart) => chart.destroy());
  charts = [];

  const firstWeek = startOfWeek(new Date());
  firstWeek.setDate(firstWeek.getDate() - 7 * (WEEKS - 1));
  const since30 = new Date();
  since30.setHours(0, 0, 0, 0);
  since30.setDate(since30.getDate() - (DAYS_PER_PERSON - 1));
  const since = firstWeek < since30 ? firstWeek : since30;

  const [exercises, members, { entries, offline }] = await Promise.all([
    loadExercises(),
    loadMembers(),
    loadEntriesSince(since.toISOString()),
  ]);

  // ----- Trainings pro Person (30 Tage) -----
  const recent = entries.filter((e) => new Date(e.trained_at) >= since30);
  const perPerson = members
    .map((m) => ({ name: m.display_name, count: recent.filter((e) => e.member_id === m.id).length }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  // ----- Pro Übung -----
  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const d = new Date(firstWeek);
    d.setDate(d.getDate() + 7 * i);
    return d;
  });
  const active = exercises.filter((e) => !e.archived).map((exercise) => {
    const own = entries.filter((e) => e.exercise_id === exercise.id);
    const averages = weeks.map((weekStart) => {
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 7);
      const inWeek = own.filter((e) => {
        const t = new Date(e.trained_at);
        return t >= weekStart && t < weekEnd;
      });
      if (inWeek.length === 0) return { avg: null, count: 0 };
      const avg = inWeek.reduce((sum, e) => sum + e.rating, 0) / inWeek.length;
      return { avg: Math.round(avg * 10) / 10, count: inWeek.length };
    });
    const inPeriod = own.filter((e) => new Date(e.trained_at) >= firstWeek);
    const last = own.reduce((max, e) => (!max || e.trained_at > max ? e.trained_at : max), null);
    return { exercise, averages, count: inPeriod.length, last };
  });
  // Zuletzt trainierte Übungen zuerst, nie trainierte ans Ende
  active.sort((a, b) => (b.last || '').localeCompare(a.last || '') || a.exercise.name.localeCompare(b.exercise.name));

  container.innerHTML = `
    ${offline ? '<p class="notice">📴 Offline – Stand vom letzten Laden.</p>' : ''}

    <section class="card progress-card">
      <h2>Trainings in den letzten ${DAYS_PER_PERSON} Tagen</h2>
      <p class="big-number">${recent.length}</p>
      ${perPerson.length > 0
        ? `<div class="chart-box" style="height:${40 + perPerson.length * 44}px">
             <canvas id="chart-people" role="img"
               aria-label="${escapeHtml(perPerson.map((p) => `${p.name}: ${p.count}`).join(', '))}"></canvas>
           </div>`
        : ''}
    </section>

    <h2 class="section-title">Übungen <small class="muted">· Ø Bewertung pro Woche</small></h2>
    ${active.length === 0 ? '<p class="empty">Noch keine aktiven Übungen.</p>' : ''}
    ${active.map((item, i) => exerciseCard(item, i)).join('')}
  `;

  // Diagramme erst zeichnen, wenn die Seite wirklich angezeigt wird
  // (Chart.js braucht die echte Größe auf dem Bildschirm).
  requestAnimationFrame(() => {
    if (!container.isConnected) return;
    const colors = themeColors();
    if (perPerson.length > 0) {
      charts.push(peopleChart(container.querySelector('#chart-people'), perPerson, colors));
    }
    active.forEach((item, i) => {
      const canvas = container.querySelector(`#chart-ex-${i}`);
      if (canvas) charts.push(weekChart(canvas, weeks, item.averages, colors));
    });
  });
}

function exerciseCard({ exercise, averages, count, last }, index) {
  const total = exercise.stages.length;
  const stage = exercise.stages.find((s) => s.number === exercise.current_stage);
  const steps = exercise.stages.map((s) => {
    const cls = s.number < exercise.current_stage ? 'done' : s.number === exercise.current_stage ? 'current' : '';
    return `<span class="stage-step ${cls}"></span>`;
  }).join('');
  const thisWeek = averages[averages.length - 1];

  return `
    <section class="card progress-card">
      <a class="progress-head" href="#/uebungen/${exercise.id}">
        <strong>${escapeHtml(exercise.name)}</strong>
        <span class="muted">›</span>
      </a>
      <p class="stage-line"><strong>${stageLabel(exercise)}</strong>${stage ? ` · ${escapeHtml(stage.title)}` : ''}</p>
      <div class="stage-steps" aria-hidden="true" style="--steps:${total}">${steps}</div>
      ${count === 0
        ? `<p class="muted">${last ? 'In den letzten 12 Wochen nicht trainiert.' : 'Noch nicht trainiert.'}</p>`
        : `<p class="muted">${count} ${count === 1 ? 'Training' : 'Trainings'} in ${WEEKS} Wochen${
            thisWeek.count ? ` · diese Woche Ø ${formatAvg(thisWeek.avg)}` : ''}</p>
           <div class="chart-box" style="height:170px">
             <canvas id="chart-ex-${index}" role="img"
               aria-label="Wochen-Durchschnitt ${escapeHtml(exercise.name)}"></canvas>
           </div>`}
    </section>`;
}

// ---------------------------------------------------------------------
// Diagramme
// ---------------------------------------------------------------------

function peopleChart(canvas, perPerson, c) {
  return new Chart(canvas, {
    type: 'bar',
    data: {
      labels: perPerson.map((p) => `${p.name} (${p.count})`),
      datasets: [{
        data: perPerson.map((p) => p.count),
        backgroundColor: c.accent,
        borderRadius: 6,
        maxBarThickness: 28,
      }],
    },
    options: {
      indexAxis: 'y',            // waagerechte Balken: Namen links
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (ctx) => `${ctx.raw} ${ctx.raw === 1 ? 'Training' : 'Trainings'}` } },
      },
      scales: {
        x: { beginAtZero: true, ticks: { precision: 0, color: c.muted }, grid: { color: c.grid } },
        y: { ticks: { color: c.text, font: { size: 15 } }, grid: { display: false } },
      },
    },
  });
}

function weekChart(canvas, weeks, averages, c) {
  return new Chart(canvas, {
    type: 'line',
    data: {
      labels: weeks.map((d) => `${d.getDate()}.${d.getMonth() + 1}.`),
      datasets: [{
        data: averages.map((a) => a.avg),
        borderColor: c.accent,
        backgroundColor: c.accent,
        pointRadius: 4,
        pointHoverRadius: 6,
        borderWidth: 3,
        cubicInterpolationMode: 'monotone',   // Linie schwingt nicht über 5 hinaus
        spanGaps: true,          // Wochen ohne Training überbrücken
      }],
    },
    options: {
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => `Woche ab ${items[0].label}`,
            label: (ctx) => {
              const n = averages[ctx.dataIndex].count;
              return `Ø ${formatAvg(ctx.raw)} (${n} ${n === 1 ? 'Training' : 'Trainings'})`;
            },
          },
        },
      },
      scales: {
        y: { min: 1, max: 5, ticks: { stepSize: 1, color: c.muted }, grid: { color: c.grid } },
        x: { ticks: { color: c.muted, maxRotation: 0, autoSkip: true, maxTicksLimit: 6 }, grid: { display: false } },
      },
    },
  });
}

// Farben aus dem CSS holen, damit Hell- und Dunkelmodus passen
function themeColors() {
  const css = getComputedStyle(document.documentElement);
  const get = (name) => css.getPropertyValue(name).trim();
  return { accent: get('--accent'), text: get('--text'), muted: get('--text-muted'), grid: get('--border') };
}

// ---------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------

// Montag 0:00 der Woche, in der "date" liegt
function startOfWeek(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const dayFromMonday = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dayFromMonday);
  return d;
}

function formatAvg(n) {
  return n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
