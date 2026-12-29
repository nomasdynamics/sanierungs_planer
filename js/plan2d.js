// ==================== LAYERS, CATALOG & INSPECTOR (TAB 1) ====================
function renderLayerToggles() {
  const wrap = document.getElementById('layer-toggles');
  if (!wrap) return;
  wrap.innerHTML = LAYERS.map(l => `
    <label class="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-zinc-50 cursor-pointer">
      <span class="flex items-center gap-2 text-xs font-medium text-zinc-700">
        <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${l.color}"></span>
        ${escHTML(l.name)}
      </span>
      <input type="checkbox" ${state.layers[l.id] ? 'checked' : ''} onchange="toggleLayer('${l.id}', this.checked)" class="w-4 h-4 accent-zinc-900 rounded">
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
  v.breakthrough = !!checked;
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
      <button onclick="addObjectFromCatalog('${c.type}')" class="w-full text-left px-2.5 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 hover:border-zinc-300 transition-all flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="text-xs font-semibold text-zinc-800 truncate">${escHTML(c.name)}</div>
          <div class="text-[10px] text-zinc-500 font-mono-num">${c.w}×${c.d} cm • ${isNonReno ? 'Einrichtung (o. Kalk.)' : fmtEUR(c.cost)}</div>
        </div>
        <span class="w-6 h-6 rounded-lg bg-zinc-100 text-zinc-700 font-bold text-xs flex items-center justify-center shrink-0">+</span>
      </button>
    `;
  }).join('');
}

function addObjectFromCatalog(type) {
  const room = ROOMS[state.activeRoom];
  const v = getActiveVariant();
  const def = getCatDef(type);
  const cx = Math.max(5, Math.round((room.w - def.w) / 20) * 10);
  const cy = Math.max(5, Math.round((room.d - def.d) / 20) * 10);
  const obj = mkObj(type, cx, cy);
  v.objects.push(obj);
  selectedObjId = obj.id;
  // Passende Ebene automatisch einschalten
  if (obj.cat === 'moebel') state.layers.moebel = true;
  if (obj.cat === 'sanitaer') state.layers.sanitaer = true;
  if (obj.cat === 'elektro') state.layers.elektro = true;
  renderLayerToggles();
  renderInspector();
  updateLiveCostDisplays();
  draw2D();
  saveState();
  showToast(`${obj.name} hinzugefügt`);
}

function getSelectedObject() {
  const v = getActiveVariant();
  if (!v || !selectedObjId) return null;
  return (v.objects || []).find(o => o.id === selectedObjId) || null;
}

function renderInspector() {
  const empty = document.getElementById('inspector-empty');
  const form = document.getElementById('inspector-form');
  if (!empty || !form) return;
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
  const o = getSelectedObject();
  if (!o) { showToast('Kein Objekt ausgewählt.'); return; }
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

  window.addEventListener('keydown', (e) => {
    if (state.activeTab !== '2d') return;
    const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.key === 'r' || e.key === 'R') {
      if (selectedObjId) { e.preventDefault(); rotateSelected(); }
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (selectedObjId) { e.preventDefault(); deleteSelected(); }
    }
  });

  resize2DCanvas();
}

function resize2DCanvas() {
  const wrap = document.getElementById('canvas-wrap');
  if (!wrap || !planCanvas) return;
  const rect = wrap.getBoundingClientRect();
  const w = Math.max(300, rect.width || 600);
  const h = Math.max(400, rect.height || 540);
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

function onPlanPointerDown(e) {
  if (!planCanvas) return;
  const pt = getPlanCoords(e);
  const v = getActiveVariant();
  const objects = (v && v.objects) ? v.objects : [];

  // 1. Prüfen ob Resize-Handle des ausgewählten Objekts getroffen wurde
  const sel = getSelectedObject();
  if (sel && isObjectVisible2D(sel)) {
    const hx = planTransform.ox + (sel.x + sel.w) * planTransform.scale;
    const hy = planTransform.oy + (sel.y + sel.d) * planTransform.scale;
    if (Math.hypot(pt.px - hx, pt.py - hy) <= 14) {
      drag2D = {
        mode: 'resize',
        obj: sel,
        startCmX: pt.cmX,
        startCmY: pt.cmY,
        origW: sel.w,
        origD: sel.d
      };
      planCanvas.setPointerCapture(e.pointerId);
      return;
    }
  }

  // 2. Objekt-Trefferprüfung (oberste zuerst: Elektro > Sanitär > Möbel)
  const hitOrder = [...objects].reverse().sort((a, b) => {
    const rank = c => c === 'elektro' ? 3 : (c === 'sanitaer' ? 2 : 1);
    return rank(b.cat) - rank(a.cat);
  });

  let hit = null;
  for (const o of hitOrder) {
    if (!isObjectVisible2D(o)) continue;
    const pad = o.cat === 'elektro' ? 8 : 2;
    if (pt.cmX >= o.x - pad && pt.cmX <= o.x + o.w + pad && pt.cmY >= o.y - pad && pt.cmY <= o.y + o.d + pad) {
      hit = o;
      break;
    }
  }

  if (hit) {
    selectedObjId = hit.id;
    drag2D = {
      mode: 'move',
      obj: hit,
      offsetX: pt.cmX - hit.x,
      offsetY: pt.cmY - hit.y
    };
    planCanvas.setPointerCapture(e.pointerId);
  } else {
    selectedObjId = null;
    drag2D = null;
  }

  renderInspector();
  draw2D();
}

function onPlanPointerMove(e) {
  if (!drag2D || !planCanvas) return;
  const pt = getPlanCoords(e);
  const room = ROOMS[state.activeRoom];
  const o = drag2D.obj;
  const snap = o.cat === 'elektro' ? 5 : 5;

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

  renderInspector();
  draw2D();
}

function onPlanPointerUp() {
  if (!drag2D) return;
  drag2D = null;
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
        // Geschlossene Wand mit 90 cm Türdurchgang
        ctx.fillStyle = '#27272a';
        ctx.fillRect(ox, sy - wallH / 2, ts(155), wallH);
        ctx.fillRect(tx(245), sy - wallH / 2, ts(room.w - 245), wallH);
        ctx.strokeStyle = '#71717a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(tx(155), sy, ts(90), 0, Math.PI / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx(155), sy);
        ctx.lineTo(tx(155), sy + ts(90));
        ctx.stroke();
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

    // Fenster
    (room.windows || []).forEach(win => {
      ctx.save();
      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.5;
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
      ctx.restore();
    });

    // Türen mit Öffnungsbogen
    (room.doors || []).forEach(dr => {
      ctx.save();
      const t = Math.max(7, ts(14));
      ctx.fillStyle = '#fafafa';
      ctx.strokeStyle = '#71717a';
      ctx.lineWidth = 1.3;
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
      }
      ctx.restore();
    });

    // Außen-Bemaßung (Breite oben, Tiefe links)
    ctx.save();
    ctx.strokeStyle = '#a1a1aa';
    ctx.fillStyle = '#52525b';
    ctx.lineWidth = 1;
    ctx.font = '600 10px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    // Top dimension
    ctx.beginPath();
    ctx.moveTo(ox, oy - 22);
    ctx.lineTo(tx(room.w), oy - 22);
    ctx.moveTo(ox, oy - 27); ctx.lineTo(ox, oy - 17);
    ctx.moveTo(tx(room.w), oy - 27); ctx.lineTo(tx(room.w), oy - 17);
    ctx.stroke();
    ctx.fillText((room.w / 100).toFixed(2) + ' m', ox + ts(room.w) / 2, oy - 27);
    // Left dimension
    ctx.beginPath();
    ctx.moveTo(ox - 22, oy);
    ctx.lineTo(ox - 22, ty(room.d));
    ctx.moveTo(ox - 27, oy); ctx.lineTo(ox - 17, oy);
    ctx.moveTo(ox - 27, ty(room.d)); ctx.lineTo(ox - 17, ty(room.d));
    ctx.stroke();
    ctx.save();
    ctx.translate(ox - 28, oy + ts(room.d) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText((room.d / 100).toFixed(2) + ' m', 0, 0);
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
    // Resize-Griff unten rechts
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(sx + sw, sy + sd, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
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
    else if (o.type === 'lan_dose') { color = '#7c3aed'; lbl = 'LAN'; }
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
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + d / 2, w * 0.36, d * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (o.type === 'zeile_top') {
    // Spülbecken andeuten
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.fillRect(x + w * 0.2, y + d * 0.2, Math.min(w * 0.25, ts(55)), d * 0.6);
    ctx.strokeRect(x + w * 0.2, y + d * 0.2, Math.min(w * 0.25, ts(55)), d * 0.6);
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
    } else if (o.type === 'lan_dose') {
      ctx.strokeStyle = '#7c3aed'; ctx.setLineDash([2, 3]);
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

