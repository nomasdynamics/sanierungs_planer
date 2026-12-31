// ==================== LAYERS, CATALOG & INSPECTOR (TAB 1) ====================
function renderLayerToggles() {
  const wrap = document.getElementById('layer-toggles');
  if (!wrap) return;
  wrap.innerHTML = LAYERS.map(l => `
    <label class="flex items-center justify-between px-1.5 py-1 rounded-lg hover:bg-zinc-50 cursor-pointer">
      <span class="flex items-center gap-1.5 text-[11px] font-medium text-zinc-700">
        <span class="w-2 h-2 rounded-full shrink-0" style="background:${l.color}"></span>
        ${escHTML(l.name)}
      </span>
      <input type="checkbox" ${state.layers[l.id] ? 'checked' : ''} onchange="toggleLayer('${l.id}', this.checked)" class="w-3.5 h-3.5 accent-zinc-900 rounded">
    </label>
  `).join('');
}

function toggleLayer(layerId, checked) {
  state.layers[layerId] = !!checked;
  draw2D();
  saveState();
}

function toggleBreakthrough(checked) {
  const v = getActiveVariant();
  if (!v) return;
  pushUndo2D();
  v.breakthrough = !!checked;
  if (v.breakthrough && selectedOpening && selectedOpening.kind === 'split_door') {
    selectedOpening = null;
  }
  renderInspector();
  renderRoomGeometryEditor();
  draw2D();
  updateLiveCostDisplays();
  saveState();
}

function setCatalogCat(cat) {
  activeCatalogCat = cat;
  ['moebel', 'sanitaer', 'elektro'].forEach(c => {
    const btn = document.getElementById('catbtn-' + c);
    if (!btn) return;
    btn.className = c === cat
      ? 'flex-1 py-1 rounded-lg text-[11px] font-semibold bg-white text-zinc-900 shadow-sm'
      : 'flex-1 py-1 rounded-lg text-[11px] font-semibold text-zinc-600';
  });
  renderCatalog();
}

function renderCatalog() {
  const list = document.getElementById('catalog-list');
  if (!list) return;
  const items = CATALOG.filter(c => c.cat === activeCatalogCat);
  list.innerHTML = items.map(c => {
    const isNonReno = NON_RENOVATION_TYPES.has(c.type);
    return `
      <button onclick="addObjectFromCatalog('${c.type}')" class="w-full text-left px-2 py-1.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 hover:border-zinc-300 transition-all flex items-center justify-between gap-1.5">
        <div class="min-w-0">
          <div class="text-[11px] font-semibold text-zinc-800 truncate">${escHTML(c.name)}</div>
          <div class="text-[10px] text-zinc-500 font-mono-num">${c.w}×${c.d} cm • ${isNonReno ? 'Einrichtung (o. Kalk.)' : fmtEUR(c.cost)}</div>
        </div>
        <span class="w-5 h-5 rounded-lg bg-zinc-100 text-zinc-700 font-bold text-xs flex items-center justify-center shrink-0">+</span>
      </button>
    `;
  }).join('');
}

let undoStack2D = [];

function updateUndo2DBtn() {
  const btn = document.getElementById('btn-undo-2d');
  if (btn) btn.disabled = undoStack2D.length === 0;
}

function pushUndo2D() {
  const rid = state.activeRoom;
  const v = getActiveVariant(rid);
  if (!v) return;
  undoStack2D.push(JSON.stringify({
    rid,
    varId: v.id,
    room: ROOMS[rid],
    objects: v.objects,
    breakthrough: v.breakthrough
  }));
  if (undoStack2D.length > 25) undoStack2D.shift();
  updateUndo2DBtn();
}

function undo2D() {
  if (!undoStack2D.length) return;
  const snap = JSON.parse(undoStack2D.pop());
  const rid = snap.rid;
  state.rooms[rid] = snap.room;
  ROOMS[rid] = snap.room;
  const targetVar = (state.variants[rid] || []).find(v => v.id === snap.varId);
  if (targetVar) {
    targetVar.objects = snap.objects;
    targetVar.breakthrough = snap.breakthrough;
  }
  selectedObjId = null;
  selectedOpening = null;
  updateUndo2DBtn();
  if (typeof updateRoomUI === 'function') updateRoomUI();
  draw2D();
  saveState();
  showToast('Rückgängig gemacht');
}

function setPlanDragHud(text) {
  const el = document.getElementById('plan-drag-hud');
  if (!el) return;
  if (!text) {
    el.classList.add('hidden');
  } else {
    el.textContent = text;
    el.classList.remove('hidden');
  }
}

function addObjectFromCatalog(type) {
  pushUndo2D();
  const room = ROOMS[state.activeRoom];
  const v = getActiveVariant();
  const def = getCatDef(type);
  const cx = Math.max(5, Math.round((room.w - def.w) / 20) * 10);
  const cy = Math.max(5, Math.round((room.d - def.d) / 20) * 10);
  const obj = mkObj(type, cx, cy);
  v.objects.push(obj);
  selectedObjId = obj.id;
  selectedOpening = null;
  setRightPanelTab('insp');
  // Passende Ebene automatisch einschalten
  if (obj.cat === 'moebel') state.layers.moebel = true;
  if (obj.cat === 'sanitaer') state.layers.sanitaer = true;
  if (obj.cat === 'elektro') state.layers.elektro = true;
  renderLayerToggles();
  renderInspector();
  renderRoomGeometryEditor();
  updateLiveCostDisplays();
  draw2D();
  saveState();
  showToast(`${obj.name} hinzugefügt`);
}

function getWallLength(room, wall) {
  return (wall === 'top' || wall === 'bottom' || wall === 'split') ? room.w : room.d;
}

function getOpeningList(room, kind) {
  if (!room) return [];
  if (kind === 'split_door') {
    const sd = getSplitDoor(room);
    return sd ? [sd] : [];
  }
  if (kind === 'window') {
    room.windows = room.windows || [];
    return room.windows;
  }
  room.doors = room.doors || [];
  return room.doors;
}

function getSelectedOpening() {
  if (!selectedOpening) return null;
  const room = ROOMS[state.activeRoom];
  if (selectedOpening.kind === 'split_door') {
    const v = getActiveVariant();
    if (!room || typeof room.splitY !== 'number' || (v && v.breakthrough)) {
      selectedOpening = null;
      return null;
    }
    const sd = getSplitDoor(room);
    if (!sd) {
      selectedOpening = null;
      return null;
    }
    return { kind: 'split_door', index: 0, op: sd, room };
  }
  const list = getOpeningList(room, selectedOpening.kind);
  const op = list[selectedOpening.index];
  if (!op) {
    selectedOpening = null;
    return null;
  }
  return { ...selectedOpening, op, room };
}

function clampOpeningToRoom(room, op) {
  const maxWall = getWallLength(room, op.wall);
  const minLen = op.wall === 'split' ? 40 : 30;
  op.len = Math.max(minLen, Math.min(maxWall, Math.round(Number(op.len) || 80)));
  op.pos = Math.max(0, Math.min(maxWall - op.len, Math.round(Number(op.pos) || 0)));
}

function setRightPanelTab(tab) {
  const pInsp = document.getElementById('rpanel-insp');
  const pRoom = document.getElementById('rpanel-room');
  const bInsp = document.getElementById('rpanelbtn-insp');
  const bRoom = document.getElementById('rpanelbtn-room');
  if (!pInsp || !pRoom) return;
  const isRoom = tab === 'room';
  pInsp.classList.toggle('hidden', isRoom);
  pRoom.classList.toggle('hidden', !isRoom);
  if (bInsp) {
    bInsp.className = !isRoom
      ? 'flex-1 py-1 rounded-lg text-[11px] font-semibold bg-white text-zinc-900 shadow-sm'
      : 'flex-1 py-1 rounded-lg text-[11px] font-semibold text-zinc-600';
  }
  if (bRoom) {
    bRoom.className = isRoom
      ? 'flex-1 py-1 rounded-lg text-[11px] font-semibold bg-white text-zinc-900 shadow-sm'
      : 'flex-1 py-1 rounded-lg text-[11px] font-semibold text-zinc-600';
  }
}

function getSelectedObject() {
  const v = getActiveVariant();
  if (!v || !selectedObjId) return null;
  return (v.objects || []).find(o => o.id === selectedObjId) || null;
}

function renderInspector() {
  const heading = document.getElementById('inspector-heading');
  const empty = document.getElementById('inspector-empty');
  const form = document.getElementById('inspector-form');
  const openForm = document.getElementById('opening-inspector-form');
  if (!empty || !form) return;

  const selOpen = getSelectedOpening();
  if (selOpen && openForm) {
    empty.classList.add('hidden');
    form.classList.add('hidden');
    openForm.classList.remove('hidden');
    const { kind, index, op, room } = selOpen;
    const isWin = kind === 'window';
    const isSplitDoor = kind === 'split_door';
    if (heading) {
      heading.textContent = isWin ? 'Ausgewähltes Fenster' : (isSplitDoor ? 'Innentür (Trennwand)' : 'Ausgewählte Tür');
    }
    const badge = document.getElementById('open-insp-badge');
    if (badge) {
      badge.textContent = isWin ? ('Fenster #' + (index + 1)) : (isSplitDoor ? 'Innentür' : ('Tür #' + (index + 1)));
      badge.className = isWin
        ? 'text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200'
        : (isSplitDoor
          ? 'text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200'
          : 'text-[11px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-800 border border-zinc-300');
    }
    const wallWrap = document.getElementById('open-insp-wall-wrap');
    const splitNote = document.getElementById('open-insp-split-note');
    const delBtn = document.getElementById('open-insp-delete-btn');
    if (wallWrap) wallWrap.classList.toggle('hidden', isSplitDoor);
    if (delBtn) delBtn.classList.toggle('hidden', isSplitDoor);
    if (splitNote) {
      splitNote.classList.toggle('hidden', !isSplitDoor);
      if (isSplitDoor) {
        splitNote.textContent = `Trennwand bei Y = ${Math.round(room.splitY)} cm – direkt im 2D-Plan horizontal verschieb- & skalierbar.`;
      }
    }
    const wallLen = getWallLength(room, op.wall);
    const rest = Math.max(0, Math.round(wallLen - op.pos - op.len));
    const isHoriz = op.wall === 'top' || op.wall === 'bottom' || op.wall === 'split';
    const startRef = isHoriz ? 'ab West-Ecke (cm)' : 'ab Nord-Ecke (cm)';
    const endRef = isHoriz ? 'bis Ost' : 'bis Süd';
    const lbl = document.getElementById('open-insp-pos-lbl');
    if (lbl) lbl.textContent = startRef;
    const restEl = document.getElementById('open-insp-rest');
    if (restEl) restEl.textContent = `${endRef}: ${rest} cm`;
    if (!isSplitDoor) document.getElementById('open-insp-wall').value = op.wall;
    document.getElementById('open-insp-pos').value = Math.round(op.pos);
    document.getElementById('open-insp-len').value = Math.round(op.len);
    return;
  }

  if (openForm) openForm.classList.add('hidden');
  if (heading) heading.textContent = 'Ausgewähltes Objekt';

  const o = getSelectedObject();
  if (!o) {
    empty.classList.remove('hidden');
    form.classList.add('hidden');
    return;
  }
  empty.classList.add('hidden');
  form.classList.remove('hidden');
  document.getElementById('insp-name').value = o.name || '';
  document.getElementById('insp-x').value = Math.round(o.x);
  document.getElementById('insp-y').value = Math.round(o.y);
  document.getElementById('insp-w').value = Math.round(o.w);
  document.getElementById('insp-d').value = Math.round(o.d);
  const isNonReno = NON_RENOVATION_TYPES.has(o.type);
  const costInp = document.getElementById('insp-cost');
  const costNote = document.getElementById('insp-cost-note');
  if (costInp) {
    costInp.value = isNonReno ? 0 : Math.round(Number(o.cost) || 0);
    costInp.disabled = isNonReno;
    costInp.classList.toggle('opacity-50', isNonReno);
  }
  if (costNote) costNote.classList.toggle('hidden', !isNonReno);
}

function renderRoomGeometryEditor() {
  const room = ROOMS[state.activeRoom];
  if (!room) return;
  const wInp = document.getElementById('room-dim-w');
  const dInp = document.getElementById('room-dim-d');
  const areaEl = document.getElementById('room-area-display');
  const splitWrap = document.getElementById('room-dim-split-wrap');
  const splitInp = document.getElementById('room-dim-split');
  if (wInp) wInp.value = Math.round(room.w);
  if (dInp) dInp.value = Math.round(room.d);
  if (areaEl) {
    const areaStr = Number(room.area || (room.w * room.d / 10000)).toFixed(1).replace('.', ',');
    areaEl.textContent = `Fläche: ${areaStr} m²`;
  }
  if (splitWrap && splitInp) {
    const hasSplit = typeof room.splitY === 'number';
    splitWrap.classList.toggle('hidden', !hasSplit);
    if (hasSplit) splitInp.value = Math.round(room.splitY);
  }

  const listEl = document.getElementById('room-openings-list');
  if (!listEl) return;
  const wallNames = { top: 'Nord', bottom: 'Süd', left: 'West', right: 'Ost', split: 'Trennwand' };
  const rows = [];
  const v = getActiveVariant();
  if (typeof room.splitY === 'number' && v && !v.breakthrough) {
    const sd = getSplitDoor(room);
    if (sd) rows.push({ kind: 'split_door', idx: 0, op: sd });
  }
  (room.windows || []).forEach((w, idx) => rows.push({ kind: 'window', idx, op: w }));
  (room.doors || []).forEach((d, idx) => rows.push({ kind: 'door', idx, op: d }));

  if (!rows.length) {
    listEl.innerHTML = '<div class="text-[11px] text-zinc-400 text-center py-2">Keine Fenster oder Türen angelegt.</div>';
    return;
  }

  listEl.innerHTML = rows.map(r => {
    const isSel = selectedOpening && selectedOpening.kind === r.kind && selectedOpening.index === r.idx;
    const isWin = r.kind === 'window';
    const isSplitDoor = r.kind === 'split_door';
    const badgeCls = isWin ? 'bg-sky-100 text-sky-800'
      : (isSplitDoor ? 'bg-amber-100 text-amber-800' : 'bg-zinc-200 text-zinc-800');
    const badgeLbl = isWin ? `F${r.idx + 1} • ${wallNames[r.op.wall] || r.op.wall}`
      : (isSplitDoor ? 'IT • Trennwand' : `T${r.idx + 1} • ${wallNames[r.op.wall] || r.op.wall}`);
    return `
      <div onclick="selectOpening('${r.kind}', ${r.idx})" class="p-1.5 rounded-xl border ${isSel ? 'border-sky-500 bg-sky-50/50' : 'border-zinc-200 bg-zinc-50/60 hover:bg-zinc-100/70'} cursor-pointer space-y-1">
        <div class="flex items-center justify-between gap-1">
          <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${badgeCls}">${badgeLbl}</span>
          <span class="text-[10px] font-mono-num text-zinc-500">Pos ${Math.round(r.op.pos)} • B ${Math.round(r.op.len)} cm</span>
          ${isSplitDoor ? '<span class="text-[9px] text-amber-700 font-semibold px-1">verschiebbar</span>' : `<button onclick="event.stopPropagation(); deleteOpening('${r.kind}', ${r.idx})" class="px-1 text-red-600 hover:bg-red-50 rounded text-[10px] font-bold" title="Löschen">✕</button>`}
        </div>
        <div class="grid ${isSplitDoor ? 'grid-cols-2' : 'grid-cols-3'} gap-1" onclick="event.stopPropagation()">
          ${isSplitDoor ? '' : `
          <select onchange="updateOpeningProp('${r.kind}', ${r.idx}, 'wall', this.value)" class="px-1.5 py-1 rounded-lg border border-zinc-200 bg-white text-[10px] font-medium">
            <option value="top" ${r.op.wall === 'top' ? 'selected' : ''}>Nord</option>
            <option value="bottom" ${r.op.wall === 'bottom' ? 'selected' : ''}>Süd</option>
            <option value="left" ${r.op.wall === 'left' ? 'selected' : ''}>West</option>
            <option value="right" ${r.op.wall === 'right' ? 'selected' : ''}>Ost</option>
          </select>`}
          <input type="number" inputmode="numeric" step="1" min="0" value="${Math.round(r.op.pos)}" title="Abstand ab Ecke (cm)" onchange="updateOpeningProp('${r.kind}', ${r.idx}, 'pos', Number(this.value))" class="px-1.5 py-1 rounded-lg border border-zinc-200 bg-white text-[10px] font-mono-num" placeholder="Pos">
          <input type="number" inputmode="numeric" step="1" min="${isSplitDoor ? 40 : 30}" value="${Math.round(r.op.len)}" title="Breite (cm)" onchange="updateOpeningProp('${r.kind}', ${r.idx}, 'len', Number(this.value))" class="px-1.5 py-1 rounded-lg border border-zinc-200 bg-white text-[10px] font-mono-num" placeholder="Breite">
        </div>
      </div>
    `;
  }).join('');
}

function updateRoomDim(prop, val) {
  pushUndo2D();
  const room = ROOMS[state.activeRoom];
  if (!room) return;
  const num = Math.round(Number(val) || 0);
  if (prop === 'w') {
    room.w = Math.max(100, Math.min(1500, num));
  } else if (prop === 'd') {
    room.d = Math.max(100, Math.min(1500, num));
  } else if (prop === 'splitY' && typeof room.splitY === 'number') {
    room.splitY = Math.max(80, Math.min(room.d - 80, num));
  }
  room.area = Math.round((room.w * room.d) / 1000) / 10;
  if (typeof room.splitY === 'number') {
    room.splitY = Math.max(80, Math.min(room.d - 80, room.splitY));
  }
  if (room.chimney) {
    room.chimney.x = Math.max(0, room.w - room.chimney.w);
    room.chimney.y = Math.max(0, room.d - room.chimney.d);
  }
  // Öffnungen und Objekte im Raum sauber innerhalb der neuen Außenmaße halten
  (room.windows || []).forEach(w => clampOpeningToRoom(room, w));
  (room.doors || []).forEach(d => clampOpeningToRoom(room, d));
  if (typeof room.splitY === 'number') {
    const sd = getSplitDoor(room);
    if (sd) clampOpeningToRoom(room, sd);
  }
  (state.variants[state.activeRoom] || []).forEach(v => {
    (v.objects || []).forEach(o => {
      o.w = Math.min(o.w, room.w);
      o.d = Math.min(o.d, room.d);
      o.x = Math.max(0, Math.min(room.w - o.w, o.x));
      o.y = Math.max(0, Math.min(room.d - o.d, o.y));
    });
  });

  if (typeof updateRoomButtonLabels === 'function') updateRoomButtonLabels();
  renderRoomGeometryEditor();
  renderInspector();
  draw2D();
  saveState();
}

function selectOpening(kind, index) {
  selectedObjId = null;
  selectedOpening = { kind, index };
  renderInspector();
  renderRoomGeometryEditor();
  draw2D();
}

function addRoomOpening(kind) {
  pushUndo2D();
  const room = ROOMS[state.activeRoom];
  if (!room) return;
  const list = getOpeningList(room, kind);
  const len = kind === 'window' ? Math.min(100, room.w - 20) : Math.min(85, room.w - 20);
  const wall = kind === 'window' ? 'top' : 'bottom';
  const wallLen = getWallLength(room, wall);
  const pos = Math.max(0, Math.round((wallLen - len) / 2 / 5) * 5);
  list.push({ wall, pos, len });
  state.layers.architektur = true;
  renderLayerToggles();
  selectOpening(kind, list.length - 1);
  saveState();
  showToast(kind === 'window' ? 'Fenster hinzugefügt' : 'Tür hinzugefügt');
}

function updateOpeningProp(kind, index, prop, val) {
  const room = ROOMS[state.activeRoom];
  if (!room) return;
  const list = getOpeningList(room, kind);
  const op = list[index];
  if (!op) return;
  if (prop === 'wall' && kind !== 'split_door') {
    op.wall = val;
  } else if (prop === 'pos') {
    op.pos = Math.max(0, Math.round(Number(val) || 0));
  } else if (prop === 'len') {
    const minLen = kind === 'split_door' ? 40 : 30;
    op.len = Math.max(minLen, Math.round(Number(val) || minLen));
  }
  clampOpeningToRoom(room, op);
  selectedObjId = null;
  selectedOpening = { kind, index };
  renderInspector();
  renderRoomGeometryEditor();
  draw2D();
  saveState();
}

function updateSelectedOpeningProp(prop, val) {
  if (!selectedOpening) return;
  updateOpeningProp(selectedOpening.kind, selectedOpening.index, prop, val);
}

function deleteOpening(kind, index) {
  if (kind === 'split_door') {
    showToast('Trennwand-Tür ist verschiebbar – für offenen Durchgang „Wanddurchbruch“ aktivieren.');
    return;
  }
  pushUndo2D();
  const room = ROOMS[state.activeRoom];
  if (!room) return;
  const list = getOpeningList(room, kind);
  if (index < 0 || index >= list.length) return;
  list.splice(index, 1);
  if (selectedOpening && selectedOpening.kind === kind) {
    if (selectedOpening.index === index) selectedOpening = null;
    else if (selectedOpening.index > index) selectedOpening.index--;
  }
  renderInspector();
  renderRoomGeometryEditor();
  draw2D();
  saveState();
  showToast(kind === 'window' ? 'Fenster gelöscht' : 'Tür gelöscht');
}

function deleteSelectedOpening() {
  if (!selectedOpening) return;
  deleteOpening(selectedOpening.kind, selectedOpening.index);
}

function resetActiveRoomDimensions() {
  const rid = state.activeRoom;
  openModal({
    title: 'Standard-Raummaße wiederherstellen?',
    body: `Außenmaße, Fenster und Türen für "${ROOMS[rid].name}" werden auf die Standardwerte zurückgesetzt.`,
    okText: 'Zurücksetzen',
    onConfirm: () => {
      const defRoom = getDefaultRooms()[rid];
      state.rooms[rid] = defRoom;
      ROOMS[rid] = defRoom;
      selectedOpening = null;
      if (typeof updateRoomButtonLabels === 'function') updateRoomButtonLabels();
      renderRoomGeometryEditor();
      renderInspector();
      draw2D();
      saveState();
      showToast('Standard-Raummaße wiederhergestellt');
    }
  });
}

function updateSelectedProp(prop, val) {
  const o = getSelectedObject();
  if (!o) return;
  const room = ROOMS[state.activeRoom];
  if (prop === 'name') {
    o.name = val;
  } else if (prop === 'x') {
    o.x = Math.max(0, Math.min(room.w - o.w, Number(val) || 0));
  } else if (prop === 'y') {
    o.y = Math.max(0, Math.min(room.d - o.d, Number(val) || 0));
  } else if (prop === 'w') {
    o.w = Math.max(10, Math.min(room.w, Number(val) || 10));
    o.x = Math.min(o.x, room.w - o.w);
  } else if (prop === 'd') {
    o.d = Math.max(10, Math.min(room.d, Number(val) || 10));
    o.y = Math.min(o.y, room.d - o.d);
  } else if (prop === 'cost' && !NON_RENOVATION_TYPES.has(o.type)) {
    o.cost = Math.max(0, Number(val) || 0);
    const ovKey = 'obj_' + o.id;
    if (state.costOverrides[ovKey]) state.costOverrides[ovKey].cost = o.cost;
  }
  draw2D();
  updateLiveCostDisplays();
  saveState();
}

function rotateSelected() {
  const o = getSelectedObject();
  if (!o) { showToast('Bitte zuerst ein Objekt antippen.'); return; }
  pushUndo2D();
  const room = ROOMS[state.activeRoom];
  const oldW = o.w;
  o.w = o.d;
  o.d = oldW;
  o.rot = ((o.rot || 0) + 90) % 360;
  o.x = Math.max(0, Math.min(room.w - o.w, o.x));
  o.y = Math.max(0, Math.min(room.d - o.d, o.y));
  renderInspector();
  draw2D();
  saveState();
}

function duplicateSelected() {
  const o = getSelectedObject();
  if (!o) return;
  pushUndo2D();
  const room = ROOMS[state.activeRoom];
  const v = getActiveVariant();
  const copy = JSON.parse(JSON.stringify(o));
  copy.id = 'obj_' + (++uidCounter);
  copy.x = Math.min(room.w - copy.w, copy.x + 20);
  copy.y = Math.min(room.d - copy.d, copy.y + 20);
  v.objects.push(copy);
  selectedObjId = copy.id;
  renderInspector();
  updateLiveCostDisplays();
  draw2D();
  saveState();
  showToast('Objekt dupliziert');
}

function deleteSelected() {
  if (selectedOpening) {
    deleteSelectedOpening();
    return;
  }
  const o = getSelectedObject();
  if (!o) { showToast('Kein Objekt ausgewählt.'); return; }
  pushUndo2D();
  const v = getActiveVariant();
  v.objects = v.objects.filter(x => x.id !== o.id);
  selectedObjId = null;
  renderInspector();
  updateLiveCostDisplays();
  draw2D();
  saveState();
  showToast('Objekt gelöscht');
}

// ==================== 2D PLAN CANVAS EDITOR ====================
let planCanvas = null;
let planCtx = null;
let planTransform = { scale: 1, ox: 40, oy: 40 };
let drag2D = null;

function init2DCanvas() {
  planCanvas = document.getElementById('plan-canvas');
  if (!planCanvas) return;
  planCtx = planCanvas.getContext('2d');

  planCanvas.addEventListener('pointerdown', onPlanPointerDown);
  planCanvas.addEventListener('pointermove', onPlanPointerMove);
  planCanvas.addEventListener('pointerup', onPlanPointerUp);
  planCanvas.addEventListener('pointercancel', onPlanPointerUp);

  window.addEventListener('resize', () => {
    if (state.activeTab === '2d') {
      resize2DCanvas();
      draw2D();
    } else if (state.activeTab === '3d') {
      resize3D();
    }
  });

  window.addEventListener('orientationchange', () => {
    setTimeout(() => {
      if (state.activeTab === '2d') {
        resize2DCanvas();
        draw2D();
      } else if (state.activeTab === '3d') {
        resize3D();
      }
    }, 150);
  });

  window.addEventListener('keydown', (e) => {
    if (state.activeTab !== '2d') return;
    const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.key === 'r' || e.key === 'R') {
      if (selectedObjId) { e.preventDefault(); rotateSelected(); }
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (selectedObjId || selectedOpening) { e.preventDefault(); deleteSelected(); }
    }
  });

  resize2DCanvas();
}

function resize2DCanvas() {
  const wrap = document.getElementById('canvas-wrap');
  if (!wrap || !planCanvas) return;
  const rect = wrap.getBoundingClientRect();
  const w = Math.max(280, rect.width || 600);
  const h = Math.max(260, rect.height || 440);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  planCanvas.width = Math.round(w * dpr);
  planCanvas.height = Math.round(h * dpr);
  planCanvas.style.width = w + 'px';
  planCanvas.style.height = h + 'px';
  planCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function getPlanCoords(e) {
  const rect = planCanvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  return {
    px, py,
    cmX: (px - planTransform.ox) / planTransform.scale,
    cmY: (py - planTransform.oy) / planTransform.scale
  };
}

function isObjectVisible2D(o) {
  if (o.cat === 'moebel') return !!state.layers.moebel;
  if (o.cat === 'sanitaer') return !!state.layers.sanitaer;
  if (o.cat === 'elektro') return !!state.layers.elektro;
  return true;
}

function getOpeningGeometryPx(room, op) {
  const { scale, ox, oy } = planTransform;
  const tx = cm => ox + cm * scale;
  const ty = cm => oy + cm * scale;
  if (op.wall === 'split') {
    const sy = ty(room.splitY || 0);
    return { x1: tx(op.pos), y1: sy, x2: tx(op.pos + op.len), y2: sy, horiz: true };
  }
  if (op.wall === 'top') {
    return { x1: tx(op.pos), y1: oy, x2: tx(op.pos + op.len), y2: oy, horiz: true };
  }
  if (op.wall === 'bottom') {
    return { x1: tx(op.pos), y1: ty(room.d), x2: tx(op.pos + op.len), y2: ty(room.d), horiz: true };
  }
  if (op.wall === 'left') {
    return { x1: ox, y1: ty(op.pos), x2: ox, y2: ty(op.pos + op.len), horiz: false };
  }
  return { x1: tx(room.w), y1: ty(op.pos), x2: tx(room.w), y2: ty(op.pos + op.len), horiz: false };
}

function hitTestOpening2D(pt, room, isTouch = false) {
  if (!state.layers.architektur) return null;
  const handleR = isTouch ? 24 : 14;
  // 1. Prüfen ob Start- oder End-Griff einer ausgewählten Öffnung getroffen wurde
  const selOpen = getSelectedOpening();
  if (selOpen) {
    const g = getOpeningGeometryPx(room, selOpen.op);
    if (Math.hypot(pt.px - g.x1, pt.py - g.y1) <= handleR) {
      return { mode: 'opening-resize-start', kind: selOpen.kind, index: selOpen.index, op: selOpen.op };
    }
    if (Math.hypot(pt.px - g.x2, pt.py - g.y2) <= handleR) {
      return { mode: 'opening-resize-end', kind: selOpen.kind, index: selOpen.index, op: selOpen.op };
    }
  }
  // 2. Prüfen ob Trennwand-Tür (ohne Durchbruch) oder Außenwand-Fenster/-Tür getroffen wurde
  const candidates = [];
  const v = getActiveVariant();
  if (typeof room.splitY === 'number' && v && !v.breakthrough) {
    const sd = getSplitDoor(room);
    if (sd) candidates.push({ kind: 'split_door', index: 0, op: sd });
  }
  (room.doors || []).forEach((op, index) => candidates.push({ kind: 'door', index, op }));
  (room.windows || []).forEach((op, index) => candidates.push({ kind: 'window', index, op }));
  const hitPad = isTouch ? 22 : 14;
  for (const c of candidates) {
    const g = getOpeningGeometryPx(room, c.op);
    if (g.horiz) {
      if (pt.px >= g.x1 - 8 && pt.px <= g.x2 + 8 && Math.abs(pt.py - g.y1) <= hitPad) {
        return { mode: 'opening-move', kind: c.kind, index: c.index, op: c.op };
      }
    } else {
      if (pt.py >= g.y1 - 8 && pt.py <= g.y2 + 8 && Math.abs(pt.px - g.x1) <= hitPad) {
        return { mode: 'opening-move', kind: c.kind, index: c.index, op: c.op };
      }
    }
  }
  return null;
}

function onPlanPointerDown(e) {
  if (!planCanvas) return;
  const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
  const pt = getPlanCoords(e);
  const room = ROOMS[state.activeRoom];
  const v = getActiveVariant();
  const objects = (v && v.objects) ? v.objects : [];

  // 1. Prüfen ob Fenster/Tür (oder deren Resize-Griff) an der Wand getroffen wurde
  const openHit = hitTestOpening2D(pt, room, isTouch);
  if (openHit) {
    selectedObjId = null;
    selectedOpening = { kind: openHit.kind, index: openHit.index };
    const isHoriz = openHit.op.wall === 'top' || openHit.op.wall === 'bottom' || openHit.op.wall === 'split';
    const startCm = isHoriz ? pt.cmX : pt.cmY;
    drag2D = {
      mode: openHit.mode,
      kind: openHit.kind,
      index: openHit.index,
      op: openHit.op,
      isHoriz,
      startCm,
      origPos: openHit.op.pos,
      origLen: openHit.op.len,
      pushedUndo: false
    };
    planCanvas.setPointerCapture(e.pointerId);
    setRightPanelTab('insp');
    renderInspector();
    renderRoomGeometryEditor();
    draw2D();
    return;
  }

  // 2. Prüfen ob Resize-Handle des ausgewählten Objekts getroffen wurde
  const sel = getSelectedObject();
  if (sel && isObjectVisible2D(sel)) {
    const hx = planTransform.ox + (sel.x + sel.w) * planTransform.scale;
    const hy = planTransform.oy + (sel.y + sel.d) * planTransform.scale;
    if (Math.hypot(pt.px - hx, pt.py - hy) <= (isTouch ? 26 : 14)) {
      drag2D = {
        mode: 'resize',
        obj: sel,
        startCmX: pt.cmX,
        startCmY: pt.cmY,
        origW: sel.w,
        origD: sel.d,
        pushedUndo: false
      };
      planCanvas.setPointerCapture(e.pointerId);
      return;
    }
  }

  // 3. Objekt-Trefferprüfung (oberste zuerst: Elektro > Sanitär > Möbel)
  const hitOrder = [...objects].reverse().sort((a, b) => {
    const rank = c => c === 'elektro' ? 3 : (c === 'sanitaer' ? 2 : 1);
    return rank(b.cat) - rank(a.cat);
  });

  let hit = null;
  for (const o of hitOrder) {
    if (!isObjectVisible2D(o)) continue;
    const pad = o.cat === 'elektro' ? (isTouch ? 14 : 8) : (isTouch ? 6 : 2);
    if (pt.cmX >= o.x - pad && pt.cmX <= o.x + o.w + pad && pt.cmY >= o.y - pad && pt.cmY <= o.y + o.d + pad) {
      hit = o;
      break;
    }
  }

  if (hit) {
    selectedObjId = hit.id;
    selectedOpening = null;
    setRightPanelTab('insp');
    drag2D = {
      mode: 'move',
      obj: hit,
      offsetX: pt.cmX - hit.x,
      offsetY: pt.cmY - hit.y,
      pushedUndo: false
    };
    planCanvas.setPointerCapture(e.pointerId);
  } else {
    selectedObjId = null;
    selectedOpening = null;
    drag2D = null;
  }

  renderInspector();
  renderRoomGeometryEditor();
  draw2D();
}

function onPlanPointerMove(e) {
  if (!drag2D || !planCanvas) return;
  if (!drag2D.pushedUndo) {
    pushUndo2D();
    drag2D.pushedUndo = true;
  }
  const pt = getPlanCoords(e);
  const room = ROOMS[state.activeRoom];

  if (drag2D.mode && drag2D.mode.startsWith('opening-')) {
    const op = drag2D.op;
    const curCm = drag2D.isHoriz ? pt.cmX : pt.cmY;
    const delta = Math.round((curCm - drag2D.startCm) / 5) * 5;
    const wallLen = getWallLength(room, op.wall);
    const minLen = op.wall === 'split' ? 40 : 30;
    if (drag2D.mode === 'opening-move') {
      op.pos = Math.max(0, Math.min(wallLen - op.len, drag2D.origPos + delta));
    } else if (drag2D.mode === 'opening-resize-end') {
      op.len = Math.max(minLen, Math.min(wallLen - op.pos, drag2D.origLen + delta));
    } else if (drag2D.mode === 'opening-resize-start') {
      const endPos = drag2D.origPos + drag2D.origLen;
      const newPos = Math.max(0, Math.min(endPos - minLen, drag2D.origPos + delta));
      op.pos = newPos;
      op.len = endPos - newPos;
    }
    const rest = Math.max(0, Math.round(wallLen - op.pos - op.len));
    const kindLbl = drag2D.kind === 'window' ? 'Fenster' : (drag2D.kind === 'split_door' ? 'Innentür (Trennwand)' : 'Tür');
    setPlanDragHud(`${kindLbl} • Pos ${Math.round(op.pos)} cm • B ${Math.round(op.len)} cm • Rest ${rest} cm`);
    renderInspector();
    renderRoomGeometryEditor();
    draw2D();
    return;
  }

  const o = drag2D.obj;
  const snap = 5;

  if (drag2D.mode === 'move') {
    let nx = Math.round((pt.cmX - drag2D.offsetX) / snap) * snap;
    let ny = Math.round((pt.cmY - drag2D.offsetY) / snap) * snap;
    o.x = Math.max(0, Math.min(room.w - o.w, nx));
    o.y = Math.max(0, Math.min(room.d - o.d, ny));
  } else if (drag2D.mode === 'resize') {
    let nw = Math.round((drag2D.origW + (pt.cmX - drag2D.startCmX)) / 5) * 5;
    let nd = Math.round((drag2D.origD + (pt.cmY - drag2D.startCmY)) / 5) * 5;
    o.w = Math.max(10, Math.min(room.w - o.x, nw));
    o.d = Math.max(10, Math.min(room.d - o.y, nd));
  }

  setPlanDragHud(`${o.name} • X ${Math.round(o.x)} × Y ${Math.round(o.y)} cm • ${Math.round(o.w)}×${Math.round(o.d)} cm`);
  renderInspector();
  draw2D();
}

function onPlanPointerUp() {
  if (!drag2D) return;
  drag2D = null;
  setPlanDragHud('');
  saveState();
}

function draw2D() {
  if (!planCanvas || !planCtx) return;
  const ctx = planCtx;
  const wrap = document.getElementById('canvas-wrap');
  const cw = wrap ? wrap.clientWidth : 600;
  const ch = wrap ? wrap.clientHeight : 540;
  const room = ROOMS[state.activeRoom];
  const v = getActiveVariant();

  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = '#fafafa';
  ctx.fillRect(0, 0, cw, ch);

  const pad = 48;
  const scale = Math.min((cw - pad * 2) / room.w, (ch - pad * 2) / room.d);
  const ox = Math.round((cw - room.w * scale) / 2);
  const oy = Math.round((ch - room.d * scale) / 2);
  planTransform = { scale, ox, oy };

  const tx = cm => ox + cm * scale;
  const ty = cm => oy + cm * scale;
  const ts = cm => cm * scale;

  // Room floor fill
  ctx.fillStyle = state.activeRoom === 'kueche' ? '#fdfaf5' : '#f8fafc';
  ctx.fillRect(ox, oy, ts(room.w), ts(room.d));

  // 10 cm / 50 cm Grid
  ctx.save();
  for (let x = 10; x < room.w; x += 10) {
    ctx.beginPath();
    ctx.strokeStyle = x % 50 === 0 ? 'rgba(24,24,27,0.09)' : 'rgba(24,24,27,0.035)';
    ctx.lineWidth = x % 50 === 0 ? 1 : 0.7;
    ctx.moveTo(tx(x), oy);
    ctx.lineTo(tx(x), ty(room.d));
    ctx.stroke();
  }
  for (let y = 10; y < room.d; y += 10) {
    ctx.beginPath();
    ctx.strokeStyle = y % 50 === 0 ? 'rgba(24,24,27,0.09)' : 'rgba(24,24,27,0.035)';
    ctx.lineWidth = y % 50 === 0 ? 1 : 0.7;
    ctx.moveTo(ox, ty(y));
    ctx.lineTo(tx(room.w), ty(y));
    ctx.stroke();
  }
  ctx.restore();

  // Layer: Fußbodenheizung (Heizkreise)
  if (state.layers.fbh) {
    ctx.save();
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.55)';
    ctx.lineWidth = Math.max(1.5, scale * 2.2);
    ctx.lineJoin = 'round';
    const margin = 22;
    const step = 20;
    const zones = room.splitY
      ? [{ y0: margin, y1: room.splitY - margin }, { y0: room.splitY + margin, y1: room.d - margin }]
      : [{ y0: margin, y1: room.d - margin }];
    zones.forEach(z => {
      ctx.beginPath();
      let dirRight = true;
      for (let y = z.y0; y <= z.y1; y += step) {
        const xStart = dirRight ? margin : room.w - margin;
        const xEnd = dirRight ? room.w - margin : margin;
        if (y === z.y0) ctx.moveTo(tx(xStart), ty(y));
        else ctx.lineTo(tx(xStart), ty(y));
        ctx.lineTo(tx(xEnd), ty(y));
        dirRight = !dirRight;
      }
      ctx.stroke();
    });
    ctx.restore();
  }

  // Layer: VDE 0100-701 Schutzbereiche (Bad EG & OG)
  if (state.layers.schutz && state.activeRoom !== 'kueche') {
    ctx.save();
    (v.objects || []).forEach(o => {
      if (o.type === 'dusche' || o.type === 'dusche_eck' || o.type === 'wanne') {
        // Schutzbereich 2 (60 cm um Dusche/Wanne)
        ctx.fillStyle = 'rgba(59, 130, 246, 0.14)';
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.55)';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.2;
        const sx = Math.max(0, o.x - 60);
        const sy = Math.max(0, o.y - 60);
        const sw = Math.min(room.w - sx, (o.x + o.w + 60) - sx);
        const sd = Math.min(room.d - sy, (o.y + o.d + 60) - sy);
        ctx.fillRect(tx(sx), ty(sy), ts(sw), ts(sd));
        ctx.strokeRect(tx(sx), ty(sy), ts(sw), ts(sd));
        // Schutzbereich 1 (Dusch-/Wannenfläche)
        ctx.fillStyle = 'rgba(29, 78, 216, 0.22)';
        ctx.setLineDash([]);
        ctx.fillRect(tx(o.x), ty(o.y), ts(o.w), ts(o.d));
        ctx.fillStyle = '#1d4ed8';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.fillText('VDE Zone 1/2', tx(o.x) + 4, ty(o.y) + 12);
      }
    });
    ctx.restore();
  }

  // Layer: Architektur (Wände, Durchbruch, Kamin, Fenster, Türen, Bemaßung)
  if (state.layers.architektur) {
    // Trennwand / Durchbruch in Wohnküche
    if (room.splitY) {
      const sy = ty(room.splitY);
      const wallH = Math.max(6, ts(16));
      if (v.breakthrough) {
        // Wandpfeiler links & rechts (60 cm)
        ctx.fillStyle = '#27272a';
        ctx.fillRect(ox, sy - wallH / 2, ts(60), wallH);
        ctx.fillRect(tx(room.w - 60), sy - wallH / 2, ts(60), wallH);
        // HEB-Stahlträger gestrichelt
        ctx.save();
        ctx.strokeStyle = '#52525b';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(tx(60), sy - wallH / 2 + 1, ts(room.w - 120), wallH - 2);
        ctx.restore();
        ctx.fillStyle = '#52525b';
        ctx.font = '600 9px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HEB-Stahlträger (Durchbruch 2,80 m)', tx(room.w / 2), sy - wallH / 2 - 4);
      } else {
        // Geschlossene Trennwand mit verschiebbarer Innentür
        const sd = getSplitDoor(room) || { pos: 155, len: 90 };
        const isSelSplit = selectedOpening && selectedOpening.kind === 'split_door';
        ctx.fillStyle = '#27272a';
        if (sd.pos > 0) {
          ctx.fillRect(ox, sy - wallH / 2, ts(sd.pos), wallH);
        }
        const rightStart = sd.pos + sd.len;
        if (room.w - rightStart > 0) {
          ctx.fillRect(tx(rightStart), sy - wallH / 2, ts(room.w - rightStart), wallH);
        }
        // Türöffnung markieren (anklick- & verschiebbar)
        ctx.save();
        ctx.fillStyle = isSelSplit ? '#fef3c7' : '#fafafa';
        ctx.strokeStyle = isSelSplit ? '#d97706' : '#71717a';
        ctx.lineWidth = isSelSplit ? 2.2 : 1.3;
        ctx.fillRect(tx(sd.pos), sy - wallH / 2, ts(sd.len), wallH);
        ctx.strokeRect(tx(sd.pos), sy - wallH / 2, ts(sd.len), wallH);
        // Türblatt + 90°-Öffnungsbogen
        ctx.beginPath();
        ctx.moveTo(tx(sd.pos), sy);
        ctx.lineTo(tx(sd.pos), sy + ts(sd.len));
        ctx.stroke();
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(tx(sd.pos), sy, ts(sd.len), 0, Math.PI / 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Maßlabel direkt an der Innentür
        ctx.fillStyle = isSelSplit ? '#b45309' : '#3f3f46';
        ctx.font = '600 9px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`IT ${Math.round(sd.len)}`, tx(sd.pos + sd.len / 2), sy - wallH / 2 - 7);
        ctx.restore();
      }
    }

    // Kamin (Bad EG)
    if (room.chimney) {
      const ch = room.chimney;
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(tx(ch.x), ty(ch.y), ts(ch.w), ts(ch.d));
      ctx.strokeStyle = '#a1a1aa';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tx(ch.x), ty(ch.y));
      ctx.lineTo(tx(ch.x + ch.w), ty(ch.y + ch.d));
      ctx.moveTo(tx(ch.x + ch.w), ty(ch.y));
      ctx.lineTo(tx(ch.x), ty(ch.y + ch.d));
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Kamin', tx(ch.x + ch.w / 2), ty(ch.y + ch.d / 2) + 3);
    }

    // Außenwände
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = Math.max(5, ts(12));
    ctx.strokeRect(ox, oy, ts(room.w), ts(room.d));

    // Fenster inkl. Maß-Beschriftung
    (room.windows || []).forEach((win, idx) => {
      ctx.save();
      const isSel = selectedOpening && selectedOpening.kind === 'window' && selectedOpening.index === idx;
      ctx.fillStyle = isSel ? '#38bdf8' : '#bae6fd';
      ctx.strokeStyle = isSel ? '#0369a1' : '#0284c7';
      ctx.lineWidth = isSel ? 2.4 : 1.5;
      const t = Math.max(6, ts(12));
      if (win.wall === 'top') {
        ctx.fillRect(tx(win.pos), oy - t / 2, ts(win.len), t);
        ctx.strokeRect(tx(win.pos), oy - t / 2, ts(win.len), t);
      } else if (win.wall === 'bottom') {
        ctx.fillRect(tx(win.pos), ty(room.d) - t / 2, ts(win.len), t);
        ctx.strokeRect(tx(win.pos), ty(room.d) - t / 2, ts(win.len), t);
      } else if (win.wall === 'left') {
        ctx.fillRect(ox - t / 2, ty(win.pos), t, ts(win.len));
        ctx.strokeRect(ox - t / 2, ty(win.pos), t, ts(win.len));
      } else if (win.wall === 'right') {
        ctx.fillRect(tx(room.w) - t / 2, ty(win.pos), t, ts(win.len));
        ctx.strokeRect(tx(room.w) - t / 2, ty(win.pos), t, ts(win.len));
      }
      // Maßlabel direkt am Fenster
      ctx.fillStyle = '#0369a1';
      ctx.font = '600 9px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lbl = `F ${Math.round(win.len)}`;
      if (win.wall === 'top') ctx.fillText(lbl, tx(win.pos + win.len / 2), oy - t / 2 - 7);
      else if (win.wall === 'bottom') ctx.fillText(lbl, tx(win.pos + win.len / 2), ty(room.d) + t / 2 + 9);
      else if (win.wall === 'left') {
        ctx.save();
        ctx.translate(ox - t / 2 - 9, ty(win.pos + win.len / 2));
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(lbl, 0, 0);
        ctx.restore();
      } else if (win.wall === 'right') {
        ctx.save();
        ctx.translate(tx(room.w) + t / 2 + 10, ty(win.pos + win.len / 2));
        ctx.rotate(Math.PI / 2);
        ctx.fillText(lbl, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    });

    // Türen mit Öffnungsbogen (alle 4 Wände) inkl. Maß-Beschriftung
    (room.doors || []).forEach((dr, idx) => {
      ctx.save();
      const isSel = selectedOpening && selectedOpening.kind === 'door' && selectedOpening.index === idx;
      const t = Math.max(7, ts(14));
      ctx.fillStyle = isSel ? '#e4e4e7' : '#fafafa';
      ctx.strokeStyle = isSel ? '#18181b' : '#71717a';
      ctx.lineWidth = isSel ? 2.2 : 1.3;
      if (dr.wall === 'left') {
        ctx.fillRect(ox - t / 2, ty(dr.pos), t, ts(dr.len));
        ctx.beginPath();
        ctx.moveTo(ox, ty(dr.pos));
        ctx.lineTo(ox + ts(dr.len), ty(dr.pos));
        ctx.stroke();
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(ox, ty(dr.pos), ts(dr.len), 0, Math.PI / 2);
        ctx.stroke();
      } else if (dr.wall === 'right') {
        ctx.fillRect(tx(room.w) - t / 2, ty(dr.pos), t, ts(dr.len));
        ctx.beginPath();
        ctx.moveTo(tx(room.w), ty(dr.pos));
        ctx.lineTo(tx(room.w) - ts(dr.len), ty(dr.pos));
        ctx.stroke();
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(tx(room.w), ty(dr.pos), ts(dr.len), Math.PI / 2, Math.PI);
        ctx.stroke();
      } else if (dr.wall === 'bottom') {
        ctx.fillRect(tx(dr.pos), ty(room.d) - t / 2, ts(dr.len), t);
        ctx.beginPath();
        ctx.moveTo(tx(dr.pos), ty(room.d));
        ctx.lineTo(tx(dr.pos), ty(room.d) - ts(dr.len));
        ctx.stroke();
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(tx(dr.pos), ty(room.d), ts(dr.len), -Math.PI / 2, 0);
        ctx.stroke();
      } else if (dr.wall === 'top') {
        ctx.fillRect(tx(dr.pos), oy - t / 2, ts(dr.len), t);
        ctx.beginPath();
        ctx.moveTo(tx(dr.pos), oy);
        ctx.lineTo(tx(dr.pos), oy + ts(dr.len));
        ctx.stroke();
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(tx(dr.pos), oy, ts(dr.len), 0, Math.PI / 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = '#3f3f46';
      ctx.font = '600 9px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lbl = `T ${Math.round(dr.len)}`;
      if (dr.wall === 'top') ctx.fillText(lbl, tx(dr.pos + dr.len / 2), oy - t / 2 - 7);
      else if (dr.wall === 'bottom') ctx.fillText(lbl, tx(dr.pos + dr.len / 2), ty(room.d) + t / 2 + 9);
      else if (dr.wall === 'left') {
        ctx.save();
        ctx.translate(ox - t / 2 - 9, ty(dr.pos + dr.len / 2));
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(lbl, 0, 0);
        ctx.restore();
      } else if (dr.wall === 'right') {
        ctx.save();
        ctx.translate(tx(room.w) + t / 2 + 10, ty(dr.pos + dr.len / 2));
        ctx.rotate(Math.PI / 2);
        ctx.fillText(lbl, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    });

    // Detail-Maßkette & Griffe für aktuell ausgewähltes Fenster / ausgewählte Tür
    const selOpen = getSelectedOpening();
    if (selOpen) {
      const { kind, op } = selOpen;
      const g = getOpeningGeometryPx(room, op);
      const wallLen = getWallLength(room, op.wall);
      const endGap = Math.max(0, Math.round(wallLen - op.pos - op.len));
      const accent = kind === 'window' ? '#0284c7' : (kind === 'split_door' ? '#d97706' : '#18181b');
      ctx.save();
      // Start- & End-Griffe zum Skalieren
      [[g.x1, g.y1], [g.x2, g.y2]].forEach(([hx, hy]) => {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(hx, hy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      });
      // Maßkette (Abstand Start | Breite | Abstand Ende)
      ctx.fillStyle = accent;
      ctx.font = 'bold 9px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (op.wall === 'split') {
        const yLbl = ty(room.splitY) - Math.max(6, ts(16)) / 2 - 7;
        if (op.pos >= 20) ctx.fillText(`${Math.round(op.pos)}`, tx(op.pos / 2), yLbl);
        if (endGap >= 20) ctx.fillText(`${endGap}`, tx(op.pos + op.len + endGap / 2), yLbl);
      } else if (op.wall === 'top' || op.wall === 'bottom') {
        const yLbl = op.wall === 'top' ? oy + 14 : ty(room.d) - 14;
        if (op.pos >= 20) ctx.fillText(`${Math.round(op.pos)}`, tx(op.pos / 2), yLbl);
        if (endGap >= 20) ctx.fillText(`${endGap}`, tx(op.pos + op.len + endGap / 2), yLbl);
      } else {
        const xLbl = op.wall === 'left' ? ox + 16 : tx(room.w) - 16;
        if (op.pos >= 20) {
          ctx.save(); ctx.translate(xLbl, ty(op.pos / 2)); ctx.rotate(-Math.PI / 2); ctx.fillText(`${Math.round(op.pos)}`, 0, 0); ctx.restore();
        }
        if (endGap >= 20) {
          ctx.save(); ctx.translate(xLbl, ty(op.pos + op.len + endGap / 2)); ctx.rotate(-Math.PI / 2); ctx.fillText(`${endGap}`, 0, 0); ctx.restore();
        }
      }
      ctx.restore();
    }

    // Außen-Bemaßung (Breite oben, Tiefe links)
    ctx.save();
    ctx.strokeStyle = '#a1a1aa';
    ctx.fillStyle = '#52525b';
    ctx.lineWidth = 1;
    ctx.font = '600 10px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    // Top dimension
    ctx.beginPath();
    ctx.moveTo(ox, oy - 26);
    ctx.lineTo(tx(room.w), oy - 26);
    ctx.moveTo(ox, oy - 31); ctx.lineTo(ox, oy - 21);
    ctx.moveTo(tx(room.w), oy - 31); ctx.lineTo(tx(room.w), oy - 21);
    ctx.stroke();
    ctx.fillText(`${(room.w / 100).toFixed(2)} m (${Math.round(room.w)} cm)`, ox + ts(room.w) / 2, oy - 33);
    // Left dimension
    ctx.beginPath();
    ctx.moveTo(ox - 26, oy);
    ctx.lineTo(ox - 26, ty(room.d));
    ctx.moveTo(ox - 31, oy); ctx.lineTo(ox - 21, oy);
    ctx.moveTo(ox - 31, ty(room.d)); ctx.lineTo(ox - 21, ty(room.d));
    ctx.stroke();
    ctx.save();
    ctx.translate(ox - 34, oy + ts(room.d) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(`${(room.d / 100).toFixed(2)} m (${Math.round(room.d)} cm)`, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  // Objekte zeichnen (Reihenfolge: Möbel -> Sanitär -> Leitungen im Vordergrund -> Elektro)
  const objs = v.objects || [];
  if (state.layers.moebel) {
    objs.filter(o => o.cat === 'moebel').forEach(o => draw2DObject(ctx, o, tx, ty, ts));
  }
  if (state.layers.sanitaer) {
    objs.filter(o => o.cat === 'sanitaer').forEach(o => draw2DObject(ctx, o, tx, ty, ts));
  }
  if (state.layers.sanitaer) {
    draw2DSanitaryPipes(ctx, room, objs, tx, ty, ts);
  }
  if (state.layers.elektro) {
    draw2DElectricalRoutes(ctx, room, objs, tx, ty, ts);
    objs.filter(o => o.cat === 'elektro').forEach(o => draw2DObject(ctx, o, tx, ty, ts));
  }

  // Auswahl-Rahmen & Resize-Handle
  const sel = getSelectedObject();
  if (sel && isObjectVisible2D(sel)) {
    const sx = tx(sel.x), sy = ty(sel.y), sw = ts(sel.w), sd = ts(sel.d);
    ctx.save();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(sx - 2, sy - 2, sw + 4, sd + 4);
    ctx.setLineDash([]);
    // Resize-Griff unten rechts (mit Touch-Halo für iPad)
    ctx.fillStyle = 'rgba(24, 24, 27, 0.16)';
    ctx.beginPath();
    ctx.arc(sx + sw, sy + sd, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(sx + sw, sy + sd, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

function draw2DObject(ctx, o, tx, ty, ts) {
  const x = tx(o.x), y = ty(o.y), w = ts(o.w), d = ts(o.d);
  ctx.save();

  if (o.cat === 'elektro') {
    const cx = x + w / 2, cy = y + d / 2;
    const r = Math.max(7, Math.min(12, Math.min(w, d) * 0.45));
    let color = '#ea580c', lbl = '16A';
    if (o.type === 'induktion') { color = '#a21caf'; lbl = '400V'; }
    else if (o.type === 'schalter') { color = '#d97706'; lbl = 'S'; }
    else if (o.type === 'led_spot') { color = '#eab308'; lbl = 'LED'; }
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 8px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, cx, cy);
    ctx.restore();
    return;
  }

  // Farben nach Typ
  let fill = '#fef3c7', stroke = '#b45309';
  if (o.cat === 'sanitaer') {
    fill = '#e0f2fe'; stroke = '#0284c7';
    if (o.type === 'halbhohe_mauer') { fill = '#ffffff'; stroke = '#334155'; }
    else if (o.type === 'hthk') { fill = '#3f3f46'; stroke = '#18181b'; }
  } else if (o.type === 'sofa' || o.type === 'eckbank') {
    fill = '#f3e8ff'; stroke = '#7e22ce';
  } else if (o.type === 'esstisch' || o.type === 'couchtisch' || o.type === 'sitzbank') {
    fill = '#fde68a'; stroke = '#92400e';
  } else if (o.type === 'kaminofen') {
    fill = '#27272a'; stroke = '#ea580c';
  } else if (o.type === 'lowboard' || o.type === 'einbauschrank' || o.type === 'hauswirtschaft' || o.type === 'waschturm') {
    fill = '#f4f4f5'; stroke = '#52525b';
  }

  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;

  if (o.type === 'couchtisch') {
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + d / 2, w / 2, d / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillRect(x, y, w, d);
    ctx.strokeRect(x, y, w, d);
  }

  // Detail-Symbole in 2D
  if (o.type === 'dusche' || o.type === 'dusche_eck') {
    ctx.strokeStyle = 'rgba(2, 132, 199, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + w, y + d);
    ctx.moveTo(x + w, y); ctx.lineTo(x, y + d);
    ctx.stroke();
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(x + w * 0.2, y + 4, w * 0.6, 4);
  } else if (o.type === 'wanne') {
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 5, y + 5, w - 10, d - 10);
  } else if (o.type === 'wand_wc' || o.type === 'dusch_wc') {
    // Realistisches Geberit Wand-WC-Symbol (Vorwand-Streifen + D-Form-Keramik)
    const room = ROOMS[state.activeRoom];
    const againstTop = o.y <= 25 && o.d >= o.w;
    const againstBottom = (o.y + o.d) >= (room.d - 25) && o.d >= o.w;
    const againstRight = !againstTop && !againstBottom && (o.x + o.w) >= (room.w - 25);
    const againstLeft = !againstTop && !againstBottom && o.x <= 25;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.3;
    const vw = Math.min(w, d) * 0.30;
    if (againstRight) {
      ctx.fillRect(x + w - vw, y, vw, d);
      ctx.strokeRect(x + w - vw, y, vw, d);
      ctx.beginPath();
      ctx.ellipse(x + (w - vw) * 0.55, y + d / 2, (w - vw) * 0.48, d * 0.38, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    } else if (againstLeft) {
      ctx.fillRect(x, y, vw, d);
      ctx.strokeRect(x, y, vw, d);
      ctx.beginPath();
      ctx.ellipse(x + vw + (w - vw) * 0.45, y + d / 2, (w - vw) * 0.48, d * 0.38, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    } else if (againstBottom) {
      ctx.fillRect(x, y + d - vw, w, vw);
      ctx.strokeRect(x, y + d - vw, w, vw);
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + (d - vw) * 0.55, w * 0.38, (d - vw) * 0.48, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    } else {
      ctx.fillRect(x, y, w, vw);
      ctx.strokeRect(x, y, w, vw);
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + vw + (d - vw) * 0.45, w * 0.38, (d - vw) * 0.48, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
  } else if (o.type === 'zeile_top') {
    if (/kochfeld/i.test(o.name || '')) {
      // Induktionskochfeld auf L-Schenkel andeuten
      ctx.fillStyle = '#27272a';
      const alongX = w >= d;
      const kw = alongX ? Math.min(w * 0.34, ts(76)) : d * 0.62;
      const kd = alongX ? d * 0.62 : Math.min(d * 0.34, ts(76));
      const rw2 = alongX ? kw : Math.min(w * 0.68, ts(48));
      const rd2 = alongX ? Math.min(d * 0.68, ts(48)) : Math.min(d * 0.34, ts(76));
      ctx.fillRect(x + (w - rw2) / 2, y + (d - rd2) / 2, rw2, rd2);
    } else {
      // Spülbecken andeuten
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      const sw = Math.min(w * 0.22, ts(55));
      const sd = Math.min(d * 0.65, ts(42));
      ctx.fillRect(x + w * 0.38, y + (d - sd) / 2, sw, sd);
      ctx.strokeRect(x + w * 0.38, y + (d - sd) / 2, sw, sd);
    }
  } else if (o.type === 'insel') {
    // Kochfeld andeuten
    ctx.fillStyle = '#27272a';
    const kw = Math.min(w * 0.42, ts(75)), kd = Math.min(d * 0.55, ts(50));
    ctx.fillRect(x + (w - kw) / 2, y + (d - kd) / 2, kw, kd);
  } else if (o.type === 'waschturm' || o.type === 'hauswirtschaft') {
    // Trommel-Symbol für Waschmaschine / Trockner
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.2;
    const r = Math.min(w, d) * 0.30;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + d / 2, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + d / 2, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Beschriftung (wenn genügend Platz)
  if (w > 28 && d > 16) {
    ctx.fillStyle = o.type === 'kaminofen' || o.type === 'hthk' ? '#ffffff' : '#18181b';
    ctx.font = '600 9px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shortLbl = (o.name || '').length > 20 ? (o.name || '').slice(0, 18) + '…' : (o.name || '');
    ctx.fillText(shortLbl, x + w / 2, y + d / 2);
  }
  ctx.restore();
}

function draw2DSanitaryPipes(ctx, room, objs, tx, ty, ts) {
  // Steigstrang / Schacht-Bezugspunkt pro Raum
  const riser = state.activeRoom === 'kueche'
    ? { x: 180, y: 6 }
    : (state.activeRoom === 'bad_eg' ? { x: 255, y: 195 } : { x: 32, y: 8 });

  const targets = objs.filter(o =>
    ['dusche', 'dusche_eck', 'wanne', 'waschtisch', 'doppelwaschtisch', 'wand_wc', 'dusch_wc', 'zeile_top', 'hauswirtschaft', 'waschturm'].includes(o.type)
  );
  if (!targets.length) return;

  ctx.save();
  // Steigstrang-Punkt
  ctx.fillStyle = '#059669';
  ctx.beginPath();
  ctx.arc(tx(riser.x), ty(riser.y), 5, 0, Math.PI * 2);
  ctx.fill();

  targets.forEach(o => {
    const px = o.x + o.w / 2;
    const py = o.y + o.d / 2;
    const isWC = o.type === 'wand_wc' || o.type === 'dusch_wc';
    // KW (blau)
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(tx(riser.x) - 3, ty(riser.y));
    ctx.lineTo(tx(riser.x) - 3, ty(py) - 3);
    ctx.lineTo(tx(px) - 3, ty(py) - 3);
    ctx.stroke();

    // WW (rot, nicht bei reinem WC)
    if (!isWC) {
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tx(riser.x) + 3, ty(riser.y));
      ctx.lineTo(tx(riser.x) + 3, ty(py) + 3);
      ctx.lineTo(tx(px) + 3, ty(py) + 3);
      ctx.stroke();
    }

    // Abwasser DN 50/100 (grün gestrichelt)
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = isWC ? 2.4 : 1.7;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(tx(riser.x), ty(riser.y));
    ctx.lineTo(tx(px), ty(riser.y));
    ctx.lineTo(tx(px), ty(py));
    ctx.stroke();
  });
  ctx.restore();
}

function draw2DElectricalRoutes(ctx, room, objs, tx, ty, ts) {
  const uv = state.activeRoom === 'kueche'
    ? { x: 8, y: 440 }
    : (state.activeRoom === 'bad_eg' ? { x: 120, y: 300 } : { x: 172, y: 145 });

  const eObjs = objs.filter(o => o.cat === 'elektro');
  if (!eObjs.length) return;

  ctx.save();
  eObjs.forEach(o => {
    const px = o.x + o.w / 2;
    const py = o.y + o.d / 2;
    ctx.lineWidth = 1.4;
    if (o.type === 'induktion') {
      ctx.strokeStyle = '#a21caf'; ctx.setLineDash([]);
    } else if (o.type === 'schalter' || o.type === 'led_spot') {
      ctx.strokeStyle = '#f59e0b'; ctx.setLineDash([5, 3]);
    } else {
      ctx.strokeStyle = '#f97316'; ctx.setLineDash([]);
    }
    ctx.beginPath();
    ctx.moveTo(tx(uv.x), ty(uv.y));
    ctx.lineTo(tx(uv.x), ty(py));
    ctx.lineTo(tx(px), ty(py));
    ctx.stroke();
  });
  ctx.restore();
}

