/* ===== GymTracker App ===== */

// ---- Storage helpers ----
const STORAGE_KEY = 'gymtracker_workouts';

function loadWorkouts() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}

function saveWorkouts(workouts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(workouts));
}

// ---- State ----
let workouts = loadWorkouts();
let pendingExercises = [];

// ---- Predefined exercise suggestions ----
const SUGGESTED_EXERCISES = [
  'Press banca', 'Press banca inclinado', 'Press banca declinado',
  'Aperturas', 'Fondos', 'Flexiones',
  'Press militar', 'Elevaciones laterales', 'Elevaciones frontales', 'Pájaros',
  'Curl bíceps barra', 'Curl martillo', 'Curl concentrado', 'Curl predicador',
  'Tríceps polea', 'Extensión tríceps', 'Patada de tríceps', 'Francés',
  'Sentadilla', 'Sentadilla búlgara', 'Prensa', 'Extensión cuádriceps',
  'Curl femoral', 'Peso muerto', 'Peso muerto rumano', 'Hip thrust',
  'Elevación de talones', 'Zancadas',
  'Dominadas', 'Jalón al pecho', 'Remo barra', 'Remo mancuerna', 'Remo en polea',
  'Encogimientos', 'Face pull', 'Pull over',
  'Plancha', 'Crunch', 'Crunch inverso', 'Elevación de piernas',
  'Cardio bici', 'Cinta', 'Remo máquina',
];

// ---- Utility: today's date ----
function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function startOfWeek() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return d;
}

// ---- Toast ----
let toastTimer;
function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = 'toast show' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = 'toast'; }, 2800);
}

// ---- Navigation ----
function setupNav() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.section).classList.add('active');
      // close mobile menu
      document.getElementById('navLinks').classList.remove('open');
      refreshCurrentSection(btn.dataset.section);
    });
  });

  document.getElementById('hamburger').addEventListener('click', () => {
    document.getElementById('navLinks').classList.toggle('open');
  });
}

function refreshCurrentSection(id) {
  if (id === 'dashboard') renderDashboard();
  if (id === 'history')   renderHistory();
  if (id === 'records')   renderRecords();
}

// ---- Exercise datalist ----
function populateDatalist() {
  const dl = document.getElementById('exerciseList');
  const names = [...new Set([
    ...SUGGESTED_EXERCISES,
    ...workouts.flatMap(w => w.exercises.map(e => e.name)),
  ])].sort();
  dl.innerHTML = names.map(n => `<option value="${n}">`).join('');
}

// ---- LOG section ----
function setupLog() {
  document.getElementById('workoutDate').value = todayISO();

  document.getElementById('addExerciseBtn').addEventListener('click', () => {
    const name   = document.getElementById('exName').value.trim();
    const sets   = parseInt(document.getElementById('exSets').value) || 1;
    const reps   = parseInt(document.getElementById('exReps').value) || 1;
    const weight = parseFloat(document.getElementById('exWeight').value) || 0;
    const rpe    = parseFloat(document.getElementById('exRpe').value) || null;

    if (!name) { showToast('Ingresá el nombre del ejercicio', 'error'); return; }

    pendingExercises.push({ name, sets, reps, weight, rpe });
    renderPendingExercises();
    document.getElementById('exName').value = '';
    document.getElementById('exName').focus();
  });

  document.getElementById('saveWorkoutBtn').addEventListener('click', saveWorkout);
  document.getElementById('clearLogBtn').addEventListener('click', clearLog);
}

function renderPendingExercises() {
  const container = document.getElementById('exerciseList-log');
  container.innerHTML = pendingExercises.map((ex, i) => `
    <div class="exercise-item">
      <div class="exercise-item__info">
        <div class="exercise-item__name">${escHtml(ex.name)}</div>
        <div class="exercise-item__detail">
          ${ex.sets} series &times; ${ex.reps} reps
          &nbsp;&bull;&nbsp; ${ex.weight} kg
          ${ex.rpe != null ? `&nbsp;&bull;&nbsp; RPE ${ex.rpe}` : ''}
        </div>
      </div>
      <button class="exercise-item__remove" data-idx="${i}" aria-label="Eliminar">&times;</button>
    </div>
  `).join('');

  container.querySelectorAll('.exercise-item__remove').forEach(btn => {
    btn.addEventListener('click', () => {
      pendingExercises.splice(parseInt(btn.dataset.idx), 1);
      renderPendingExercises();
    });
  });
}

function saveWorkout() {
  if (pendingExercises.length === 0) {
    showToast('Agregá al menos un ejercicio', 'error');
    return;
  }

  const workout = {
    id:        Date.now(),
    date:      document.getElementById('workoutDate').value || todayISO(),
    name:      document.getElementById('workoutName').value.trim() || 'Entrenamiento',
    notes:     document.getElementById('workoutNotes').value.trim(),
    exercises: pendingExercises.map(e => ({ ...e })),
  };

  workouts.unshift(workout);
  saveWorkouts(workouts);
  showToast('Entrenamiento guardado!');
  clearLog();
  populateDatalist();
}

function clearLog() {
  pendingExercises = [];
  renderPendingExercises();
  document.getElementById('workoutName').value = '';
  document.getElementById('workoutNotes').value = '';
  document.getElementById('workoutDate').value = todayISO();
}

// ---- Personal Records ----
function computeRecords() {
  const records = {};
  [...workouts].reverse().forEach(w => {
    w.exercises.forEach(ex => {
      const key = ex.name.toLowerCase();
      if (!records[key] || ex.weight > records[key].weight) {
        records[key] = { name: ex.name, weight: ex.weight, sets: ex.sets, reps: ex.reps, date: w.date };
      }
    });
  });
  return records;
}

function isPR(workoutId, exerciseName, weight) {
  const records = computeRecords();
  const key = exerciseName.toLowerCase();
  const rec = records[key];
  if (!rec) return false;
  // Find which workout holds the record
  const recWorkout = workouts.find(w =>
    w.exercises.some(e => e.name.toLowerCase() === key && e.weight === rec.weight)
  );
  return recWorkout && recWorkout.id === workoutId && weight === rec.weight;
}

// ---- DASHBOARD ----
function renderDashboard() {
  const total  = workouts.length;
  const weekStart = startOfWeek();
  const thisWeek  = workouts.filter(w => new Date(w.date) >= weekStart).length;

  // streak
  let streak = 0;
  const today = new Date(); today.setHours(0,0,0,0);
  const workoutDates = [...new Set(workouts.map(w => w.date))].sort().reverse();
  let cursor = new Date(today);
  for (const d of workoutDates) {
    const wd = new Date(d); wd.setHours(0,0,0,0);
    const diff = Math.round((cursor - wd) / 86400000);
    if (diff <= 1) { streak++; cursor = wd; }
    else break;
  }

  const prs = Object.keys(computeRecords()).length;

  document.getElementById('stat-total').textContent  = total;
  document.getElementById('stat-week').textContent   = thisWeek;
  document.getElementById('stat-streak').textContent = streak;
  document.getElementById('stat-prs').textContent    = prs;

  renderWeekChart();
  renderLastWorkout();
}

function renderWeekChart() {
  const canvas = document.getElementById('weekChart');
  const ctx    = canvas.getContext('2d');
  const labels = document.getElementById('weekLabels');

  // Build last 7 days
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }

  const dayNames = ['Lu','Ma','Mi','Ju','Vi','Sa','Do'];
  const data = days.map(iso => {
    const ws = workouts.filter(w => w.date === iso);
    return ws.reduce((sum, w) =>
      sum + w.exercises.reduce((s, e) => s + e.sets * e.reps * e.weight, 0), 0
    );
  });

  const max = Math.max(...data, 1);
  const W = canvas.width  = canvas.offsetWidth  || 600;
  const H = canvas.height = 140;
  const pad = 20;
  const barW = Math.floor((W - pad * 2) / 7) - 4;

  ctx.clearRect(0, 0, W, H);

  data.forEach((val, i) => {
    const x = pad + i * ((W - pad * 2) / 7);
    const barH = Math.max(4, (val / max) * (H - 30));
    const y = H - barH - 10;

    const grad = ctx.createLinearGradient(0, y, 0, H);
    grad.addColorStop(0, val > 0 ? '#4ade80' : '#2e3248');
    grad.addColorStop(1, val > 0 ? '#22d3ee' : '#2e3248');

    ctx.beginPath();
    ctx.roundRect(x + 2, y, barW, barH, [4, 4, 0, 0]);
    ctx.fillStyle = grad;
    ctx.fill();
  });

  const today = new Date();
  const todayIdx = 6;
  labels.innerHTML = days.map((iso, i) => {
    const d = new Date(iso);
    const name = dayNames[(d.getDay() + 6) % 7];
    const isToday = i === todayIdx;
    return `<span style="color:${isToday ? 'var(--accent)' : 'var(--text-muted)'};font-weight:${isToday ? 700 : 400}">${name}</span>`;
  }).join('');
}

function renderLastWorkout() {
  const container = document.getElementById('lastWorkout');
  if (workouts.length === 0) {
    container.className = 'card empty-state';
    container.textContent = 'No hay entrenamientos registrados aún.';
    return;
  }
  const w = workouts[0];
  container.className = 'card last-workout-card';
  container.innerHTML = `
    <div class="lw-name">${escHtml(w.name)}</div>
    <div class="lw-date">${formatDate(w.date)}</div>
    ${w.exercises.map(e => `
      <div class="lw-ex">
        <span>${escHtml(e.name)}</span>
        <span style="color:var(--text-muted)">${e.sets}×${e.reps} — ${e.weight} kg</span>
      </div>
    `).join('')}
    ${w.notes ? `<div style="margin-top:.75rem;font-size:.82rem;color:var(--text-muted);font-style:italic">${escHtml(w.notes)}</div>` : ''}
  `;
}

// ---- HISTORY ----
function renderHistory(filter = '') {
  const container = document.getElementById('historyList');
  const fl = filter.toLowerCase();

  const filtered = workouts.filter(w =>
    !fl ||
    w.name.toLowerCase().includes(fl) ||
    w.exercises.some(e => e.name.toLowerCase().includes(fl))
  );

  if (filtered.length === 0) {
    container.innerHTML = '<div class="card empty-state">No hay entrenamientos que coincidan.</div>';
    return;
  }

  container.innerHTML = filtered.map(w => `
    <div class="history-card" id="hcard-${w.id}">
      <div class="history-card__header" data-id="${w.id}">
        <div>
          <div class="history-card__title">${escHtml(w.name)}</div>
          <div class="history-card__meta">${formatDate(w.date)} &bull; ${w.exercises.length} ejercicio${w.exercises.length !== 1 ? 's' : ''}</div>
        </div>
        <div class="history-card__right">
          <button class="history-card__delete" data-id="${w.id}">Eliminar</button>
          <span class="history-card__chevron">&#9660;</span>
        </div>
      </div>
      <div class="history-card__body">
        <table class="history-ex-table">
          <thead><tr>
            <th>Ejercicio</th><th>Series</th><th>Reps</th><th>Peso</th><th>RPE</th>
          </tr></thead>
          <tbody>
            ${w.exercises.map(e => `
              <tr>
                <td>
                  ${escHtml(e.name)}
                  ${isPR(w.id, e.name, e.weight) ? '<span class="pr-badge">PR</span>' : ''}
                </td>
                <td>${e.sets}</td>
                <td>${e.reps}</td>
                <td>${e.weight} kg</td>
                <td>${e.rpe != null ? e.rpe : '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        ${w.notes ? `<div class="history-card__notes">${escHtml(w.notes)}</div>` : ''}
      </div>
    </div>
  `).join('');

  // toggle expand
  container.querySelectorAll('.history-card__header').forEach(h => {
    h.addEventListener('click', (e) => {
      if (e.target.classList.contains('history-card__delete')) return;
      document.getElementById('hcard-' + h.dataset.id).classList.toggle('open');
    });
  });

  // delete
  container.querySelectorAll('.history-card__delete').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm('¿Eliminar este entrenamiento?')) return;
      workouts = workouts.filter(w => w.id !== parseInt(btn.dataset.id));
      saveWorkouts(workouts);
      renderHistory(document.getElementById('historySearch').value);
      renderDashboard();
      showToast('Entrenamiento eliminado');
    });
  });
}

function setupHistory() {
  document.getElementById('historySearch').addEventListener('input', e => {
    renderHistory(e.target.value);
  });

  document.getElementById('clearHistoryBtn').addEventListener('click', () => {
    if (workouts.length === 0) return;
    if (!confirm('¿Borrar TODO el historial? Esta acción no se puede deshacer.')) return;
    workouts = [];
    saveWorkouts(workouts);
    renderHistory();
    renderDashboard();
    showToast('Historial borrado');
  });
}

// ---- RECORDS ----
function renderRecords(filter = '') {
  const container = document.getElementById('recordsList');
  const records   = computeRecords();
  const fl = filter.toLowerCase();

  const entries = Object.values(records).filter(r =>
    !fl || r.name.toLowerCase().includes(fl)
  ).sort((a, b) => a.name.localeCompare(b.name));

  if (entries.length === 0) {
    container.innerHTML = '<div class="card empty-state" style="grid-column:1/-1">No hay records aún. Registrá un entrenamiento!</div>';
    return;
  }

  container.innerHTML = entries.map(r => `
    <div class="record-card">
      <div class="record-card__exercise">${escHtml(r.name)}</div>
      <div class="record-card__weight">${r.weight} <span style="font-size:1rem;font-weight:400">kg</span></div>
      <div class="record-card__detail">${r.sets}&times;${r.reps} reps &bull; ${formatDate(r.date)}</div>
    </div>
  `).join('');
}

function setupRecords() {
  document.getElementById('recordSearch').addEventListener('input', e => {
    renderRecords(e.target.value);
  });
}

// ---- XSS helper ----
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---- Assign navbar links id ----
document.querySelector('.navbar__links').id = 'navLinks';

// ---- Init ----
setupNav();
setupLog();
setupHistory();
setupRecords();
populateDatalist();
renderDashboard();
