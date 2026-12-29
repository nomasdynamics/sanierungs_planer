// ==================== TAB 7: ABLAUFPLAN & INTERAKTIVES GANTT-CHART ====================
function parseISO(s) {
  const [y, m, d] = (s || '2027-03-01').split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function fmtISO(dt) {
  return dt.toISOString().slice(0, 10);
}
function addDaysISO(iso, days) {
  const d = parseISO(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return fmtISO(d);
}
function diffDaysISO(a, b) {
  return Math.round((parseISO(b) - parseISO(a)) / 86400000);
}
function fmtDE(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}
function getISOWeek(dt) {
  const d = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

let ganttMeta = { minStart: '2027-03-01', totalDays: 120 };
let ganttDrag = null;

function renderScheduleTab() {
  const tasks = state.schedule || [];
  if (!tasks.length) return;

  let minStart = tasks[0].start;
  let maxEnd = addDaysISO(tasks[0].start, tasks[0].duration);
  tasks.forEach(t => {
    if (t.start < minStart) minStart = t.start;
    const e = addDaysISO(t.start, Math.max(1, Number(t.duration) || 1));
    if (e > maxEnd) maxEnd = e;
  });

  const totalDays = Math.max(28, diffDaysISO(minStart, maxEnd) + 7);
  ganttMeta = { minStart, totalDays };

  const doneCount = tasks.filter(t => t.status === 'fertig').length;
  const weeks = Math.ceil(diffDaysISO(minStart, maxEnd) / 7);

  document.getElementById('sched-project-start').value = minStart;
  document.getElementById('sched-range-label').textContent = `${fmtDE(minStart)} – ${fmtDE(maxEnd)} (${weeks} Wochen)`;

  document.getElementById('schedule-kpis').innerHTML = `
    <div class="bg-zinc-900 text-white rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">Gesamtdauer</div>
      <div class="text-2xl font-bold font-mono-num mt-1">${weeks} Wochen</div>
      <div class="text-[11px] text-zinc-400 mt-0.5">${diffDaysISO(minStart, maxEnd)} Kalendertage</div>
    </div>
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">Baubeginn</div>
      <div class="text-2xl font-bold font-mono-num text-zinc-900 mt-1">${fmtDE(minStart)}</div>
    </div>
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">Geplante Fertigstellung</div>
      <div class="text-2xl font-bold font-mono-num text-emerald-700 mt-1">${fmtDE(maxEnd)}</div>
    </div>
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">Fortschritt</div>
      <div class="text-2xl font-bold font-mono-num text-zinc-900 mt-1">${doneCount} / ${tasks.length}</div>
      <div class="text-[11px] text-zinc-500 mt-0.5">Phasen abgeschlossen</div>
    </div>
  `;

  document.getElementById('schedule-legend').innerHTML = TRADE_DEFINITIONS.map(td => `
    <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:${td.color}"></span>${escHTML(td.shortName)}</span>
  `).join('');

  // Build Gantt header weeks
  const weekCols = [];
  for (let d = 0; d < totalDays; d += 7) {
    const dt = parseISO(addDaysISO(minStart, d));
    const leftPct = (d / totalDays) * 100;
    const widthPct = (Math.min(7, totalDays - d) / totalDays) * 100;
    weekCols.push({ kw: getISOWeek(dt), leftPct, widthPct });
  }

  const ganttEl = document.getElementById('gantt-chart');
  ganttEl.innerHTML = `
    <div class="flex border-b border-zinc-200 bg-zinc-50 text-[10px] font-bold text-zinc-500 uppercase">
      <div class="w-64 shrink-0 px-3 py-2 border-r border-zinc-200">Bauphase (⠿ zum Sortieren)</div>
      <div class="flex-1 relative h-8">
        ${weekCols.map(w => `
          <div class="absolute top-0 bottom-0 border-r border-zinc-200/80 flex items-center justify-center font-mono-num" style="left:${w.leftPct}%;width:${w.widthPct}%;">KW ${w.kw}</div>
        `).join('')}
      </div>
    </div>
    <div id="gantt-rows" class="divide-y divide-zinc-100">
      ${tasks.map((t, idx) => {
        const td = getTradeDef(t.trade);
        const startOff = diffDaysISO(minStart, t.start);
        const dur = Math.max(1, Number(t.duration) || 1);
        const leftPct = (startOff / totalDays) * 100;
        const widthPct = Math.max(1.5, (dur / totalDays) * 100);
        const opacity = t.status === 'fertig' ? 'opacity-65' : '';
        return `
          <div class="gantt-row flex items-center hover:bg-zinc-50/80 transition-colors relative" data-idx="${idx}" data-id="${t.id}">
            <div class="w-64 shrink-0 px-2 py-2.5 border-r border-zinc-200 flex items-center gap-1.5 min-w-0">
              <span onpointerdown="startGanttReorder(event, ${idx})" class="gantt-reorder-handle cursor-grab active:cursor-grabbing text-zinc-400 hover:text-zinc-900 px-1 select-none touch-none text-sm" title="Ziehen zum Umsortieren">⠿</span>
              <div class="truncate text-xs font-medium text-zinc-800" title="${escHTML(t.name)}">${escHTML(t.name)}</div>
            </div>
            <div class="gantt-track flex-1 relative h-10 select-none">
              ${weekCols.map(w => `<div class="absolute top-0 bottom-0 border-r border-zinc-100 pointer-events-none" style="left:${w.leftPct}%;width:${w.widthPct}%;"></div>`).join('')}
              <div class="gantt-bar absolute top-1.5 bottom-1.5 rounded-lg text-white text-[10px] font-semibold flex items-center justify-between shadow-sm cursor-grab active:cursor-grabbing touch-none ${opacity}"
                   data-id="${t.id}"
                   style="left:${leftPct}%;width:${widthPct}%;background:${td.color};"
                   onpointerdown="startGanttBarDrag(event, '${t.id}', 'move')">
                <div class="gantt-handle w-3 h-full cursor-ew-resize flex items-center justify-center hover:bg-black/20 rounded-l-lg shrink-0"
                     onpointerdown="event.stopPropagation(); startGanttBarDrag(event, '${t.id}', 'resize-left')">|</div>
                <span class="truncate px-1 pointer-events-none">${dur}d ${t.diy ? '• EL' : ''}</span>
                <div class="gantt-handle w-3 h-full cursor-ew-resize flex items-center justify-center hover:bg-black/20 rounded-r-lg shrink-0"
                     onpointerdown="event.stopPropagation(); startGanttBarDrag(event, '${t.id}', 'resize-right')">|</div>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  // Editable table below
  const tbody = document.getElementById('schedule-table-body');
  tbody.innerHTML = tasks.map((t, idx) => `
    <tr>
      <td class="py-2 px-3 font-mono-num text-zinc-400">${idx + 1}</td>
      <td class="py-2 px-3">
        <input type="text" value="${escHTML(t.name)}" onchange="updateScheduleTask('${t.id}', 'name', this.value)" class="w-full px-2 py-1 rounded-lg border border-zinc-200 text-xs font-medium">
      </td>
      <td class="py-2 px-3">
        <select onchange="updateScheduleTask('${t.id}', 'trade', this.value)" class="w-full px-2 py-1 rounded-lg border border-zinc-200 bg-white text-xs">
          ${TRADE_DEFINITIONS.map(td => `<option value="${td.id}" ${td.id === t.trade ? 'selected' : ''}>${escHTML(td.shortName)}</option>`).join('')}
        </select>
      </td>
      <td class="py-2 px-3">
        <div class="flex items-center gap-1">
          <button onclick="shiftTaskDays('${t.id}', -7)" class="px-1.5 py-1 rounded bg-zinc-100 hover:bg-zinc-200 text-[10px]" title="-1 Woche">◀</button>
          <input type="date" value="${t.start}" onchange="updateScheduleTask('${t.id}', 'start', this.value)" class="px-2 py-1 rounded-lg border border-zinc-200 text-xs font-mono-num">
          <button onclick="shiftTaskDays('${t.id}', 7)" class="px-1.5 py-1 rounded bg-zinc-100 hover:bg-zinc-200 text-[10px]" title="+1 Woche">▶</button>
        </div>
      </td>
      <td class="py-2 px-3">
        <input type="number" min="1" max="120" value="${t.duration}" onchange="updateScheduleTask('${t.id}', 'duration', Math.max(1, Number(this.value) || 1))" class="w-16 px-2 py-1 rounded-lg border border-zinc-200 text-xs font-mono-num text-right">
      </td>
      <td class="py-2 px-3">
        <select onchange="updateScheduleTask('${t.id}', 'status', this.value)" class="px-2 py-1 rounded-lg border border-zinc-200 bg-white text-xs">
          <option value="geplant" ${t.status === 'geplant' ? 'selected' : ''}>Geplant</option>
          <option value="laeuft" ${t.status === 'laeuft' ? 'selected' : ''}>Läuft</option>
          <option value="fertig" ${t.status === 'fertig' ? 'selected' : ''}>Fertig</option>
          <option value="verzoegert" ${t.status === 'verzoegert' ? 'selected' : ''}>Verzögert</option>
        </select>
      </td>
      <td class="py-2 px-3 text-center">
        <input type="checkbox" ${t.diy ? 'checked' : ''} onchange="updateScheduleTask('${t.id}', 'diy', this.checked)" class="w-4 h-4 accent-emerald-700 rounded">
      </td>
      <td class="py-2 px-3 text-right whitespace-nowrap">
        <button onclick="moveScheduleTask(${idx}, -1)" class="px-1.5 py-1 rounded bg-zinc-100 hover:bg-zinc-200 text-[10px]" title="Nach oben">↑</button>
        <button onclick="moveScheduleTask(${idx}, 1)" class="px-1.5 py-1 rounded bg-zinc-100 hover:bg-zinc-200 text-[10px]" title="Nach unten">↓</button>
        <button onclick="deleteScheduleTask('${t.id}')" class="px-1.5 py-1 rounded bg-red-50 hover:bg-red-100 text-red-600 text-[10px] font-bold" title="Löschen">✕</button>
      </td>
    </tr>
  `).join('');
}

// Mouse / Touch Drag & Drop in Gantt
function startGanttBarDrag(e, taskId, mode) {
  e.preventDefault();
  const task = state.schedule.find(t => t.id === taskId);
  if (!task) return;
  const bar = e.currentTarget.closest('.gantt-bar');
  const track = bar.closest('.gantt-track');
  ganttDrag = {
    type: 'bar',
    mode,
    task,
    bar,
    trackWidth: track.getBoundingClientRect().width || 600,
    startX: e.clientX,
    origStart: task.start,
    origDur: Number(task.duration) || 1
  };
  const hint = document.getElementById('gantt-live-hint');
  if (hint) {
    hint.textContent = `${fmtDE(task.start)} • ${task.duration} Tage`;
    hint.classList.remove('hidden');
  }
}

function startGanttReorder(e, idx) {
  e.preventDefault();
  ganttDrag = { type: 'reorder', fromIdx: idx, toIdx: idx };
}

window.addEventListener('pointermove', (e) => {
  if (!ganttDrag) return;
  if (ganttDrag.type === 'bar') {
    const dx = e.clientX - ganttDrag.startX;
    const daysDelta = Math.round((dx / ganttDrag.trackWidth) * ganttMeta.totalDays);
    const t = ganttDrag.task;
    if (ganttDrag.mode === 'move') {
      t.start = addDaysISO(ganttDrag.origStart, daysDelta);
    } else if (ganttDrag.mode === 'resize-right') {
      t.duration = Math.max(1, ganttDrag.origDur + daysDelta);
    } else if (ganttDrag.mode === 'resize-left') {
      const clamped = Math.min(ganttDrag.origDur - 1, daysDelta);
      t.start = addDaysISO(ganttDrag.origStart, clamped);
      t.duration = Math.max(1, ganttDrag.origDur - clamped);
    }
    const leftPct = (diffDaysISO(ganttMeta.minStart, t.start) / ganttMeta.totalDays) * 100;
    const widthPct = Math.max(1.5, (t.duration / ganttMeta.totalDays) * 100);
    ganttDrag.bar.style.left = leftPct + '%';
    ganttDrag.bar.style.width = widthPct + '%';
    const hint = document.getElementById('gantt-live-hint');
    if (hint) hint.textContent = `${fmtDE(t.start)} – ${fmtDE(addDaysISO(t.start, t.duration))} (${t.duration} Tage)`;
  } else if (ganttDrag.type === 'reorder') {
    const rows = Array.from(document.querySelectorAll('#gantt-rows .gantt-row'));
    rows.forEach(r => r.classList.remove('border-t-2', 'border-zinc-900'));
    let targetIdx = ganttDrag.fromIdx;
    rows.forEach((r, i) => {
      const rect = r.getBoundingClientRect();
      if (e.clientY >= rect.top && e.clientY <= rect.bottom) targetIdx = i;
    });
    ganttDrag.toIdx = targetIdx;
    if (rows[targetIdx]) rows[targetIdx].classList.add('border-t-2', 'border-zinc-900');
  }
});

const finishGanttDrag = () => {
  if (!ganttDrag) return;
  const hint = document.getElementById('gantt-live-hint');
  if (hint) hint.classList.add('hidden');
  if (ganttDrag.type === 'reorder' && ganttDrag.fromIdx !== ganttDrag.toIdx) {
    const [moved] = state.schedule.splice(ganttDrag.fromIdx, 1);
    state.schedule.splice(ganttDrag.toIdx, 0, moved);
  }
  ganttDrag = null;
  renderScheduleTab();
  saveState();
};
window.addEventListener('pointerup', finishGanttDrag);
window.addEventListener('pointercancel', finishGanttDrag);

function updateScheduleTask(id, prop, val) {
  const t = state.schedule.find(x => x.id === id);
  if (t) t[prop] = val;
  renderScheduleTab(); saveState();
}

function shiftTaskDays(id, days) {
  const t = state.schedule.find(x => x.id === id);
  if (t) t.start = addDaysISO(t.start, days);
  renderScheduleTab(); saveState();
}

function shiftEntireSchedule(newStartISO) {
  if (!newStartISO || !state.schedule.length) return;
  let minStart = state.schedule[0].start;
  state.schedule.forEach(t => { if (t.start < minStart) minStart = t.start; });
  const delta = diffDaysISO(minStart, newStartISO);
  state.schedule.forEach(t => { t.start = addDaysISO(t.start, delta); });
  renderScheduleTab(); saveState();
  showToast('Gesamter Zeitplan verschoben');
}

function addScheduleTask() {
  const last = state.schedule[state.schedule.length - 1];
  const start = last ? addDaysISO(last.start, last.duration) : '2027-03-01';
  state.schedule.push({ id: 't_' + Date.now(), name: 'Neue Bauphase', trade: 'rohbau', start, duration: 5, status: 'geplant', diy: false });
  renderScheduleTab(); saveState();
}

function moveScheduleTask(idx, dir) {
  const ni = idx + dir;
  if (ni < 0 || ni >= state.schedule.length) return;
  const tmp = state.schedule[idx];
  state.schedule[idx] = state.schedule[ni];
  state.schedule[ni] = tmp;
  renderScheduleTab(); saveState();
}

function deleteScheduleTask(id) {
  state.schedule = state.schedule.filter(x => x.id !== id);
  renderScheduleTab(); saveState();
}

function confirmResetSchedule() {
  openModal({
    title: 'Standard-Ablaufplan laden?',
    body: 'Dein aktueller Bauzeitenplan wird durch den Standard-Vorschlag ab Frühjahr 2027 ersetzt.',
    okText: 'Standard laden',
    onConfirm: () => {
      state.schedule = getDefaultSchedule();
      renderScheduleTab(); saveState();
      showToast('Standard-Ablauf geladen');
    }
  });
}

