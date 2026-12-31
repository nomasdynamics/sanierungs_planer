// ==================== NAVIGATION & ROOMS ====================
function switchTab(tabId) {
  state.activeTab = tabId;
  ['2d', '3d', 'kosten', 'handwerker', 'risiken', 'tracking', 'ablauf'].forEach(t => {
    const sec = document.getElementById('tab-' + t);
    const btn = document.getElementById('tabbtn-' + t);
    if (sec) sec.classList.toggle('hidden', t !== tabId);
    if (btn) {
      btn.className = t === tabId
        ? 'px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all bg-white text-zinc-900 shadow-sm'
        : 'px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all text-zinc-600 hover:text-zinc-900';
    }
  });
  const rvBar = document.getElementById('room-variant-bar');
  if (rvBar) rvBar.classList.toggle('hidden', tabId !== '2d' && tabId !== '3d');

  if (tabId === '2d') {
    resize2DCanvas();
    draw2D();
  } else if (tabId === '3d') {
    initOrUpdate3D();
  } else if (tabId === 'kosten') {
    renderCostTab();
  } else if (tabId === 'handwerker') {
    renderTradesTab();
  } else if (tabId === 'risiken') {
    renderRisksTab();
  } else if (tabId === 'tracking') {
    renderTrackingTab();
  } else if (tabId === 'ablauf') {
    renderScheduleTab();
  }
  saveState();
}

function selectRoom(roomId) {
  state.activeRoom = roomId;
  selectedObjId = null;
  selectedOpening = null;
  ['kueche', 'bad_eg', 'bad_og'].forEach(r => {
    const btn = document.getElementById('roombtn-' + r);
    if (!btn) return;
    if (r === roomId) {
      btn.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 text-white whitespace-nowrap';
    } else {
      btn.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100 whitespace-nowrap';
    }
  });
  renderVariantSelect();
  updateRoomUI();
  if (state.activeTab === '2d') {
    resize2DCanvas();
    draw2D();
  } else if (state.activeTab === '3d') {
    initOrUpdate3D();
  }
  saveState();
}

function renderVariantSelect() {
  const sel = document.getElementById('variant-select');
  if (!sel) return;
  const list = state.variants[state.activeRoom] || [];
  const activeId = state.activeVariantId[state.activeRoom];
  sel.innerHTML = list.map(v => `<option value="${escHTML(v.id)}" ${v.id === activeId ? 'selected' : ''}>${escHTML(v.name)}</option>`).join('');
}

function selectVariant(varId) {
  state.activeVariantId[state.activeRoom] = varId;
  selectedObjId = null;
  selectedOpening = null;
  updateRoomUI();
  updateLiveCostDisplays();
  if (state.activeTab === '2d') draw2D();
  if (state.activeTab === '3d') initOrUpdate3D();
  saveState();
}

function duplicateActiveVariant() {
  const v = getActiveVariant();
  const copy = JSON.parse(JSON.stringify(v));
  copy.id = state.activeRoom + '_custom_' + Date.now();
  copy.name = v.name + ' (Kopie)';
  copy.objects.forEach(o => { o.id = 'obj_' + (++uidCounter); });
  state.variants[state.activeRoom].push(copy);
  state.activeVariantId[state.activeRoom] = copy.id;
  renderVariantSelect();
  updateRoomUI();
  updateLiveCostDisplays();
  if (state.activeTab === '2d') draw2D();
  if (state.activeTab === '3d') initOrUpdate3D();
  saveState();
  showToast('Variante dupliziert');
}

function promptRenameVariant() {
  const v = getActiveVariant();
  openModal({
    title: 'Variante umbenennen',
    body: 'Gib einen neuen Namen für diese Raumvariante ein:',
    inputVal: v.name,
    okText: 'Speichern',
    onConfirm: (val) => {
      if (val && val.trim()) {
        v.name = val.trim();
        renderVariantSelect();
        saveState();
        showToast('Variante umbenannt');
      }
    }
  });
}

function deleteActiveVariant() {
  const list = state.variants[state.activeRoom];
  if (list.length <= 1) {
    showToast('Mindestens eine Variante pro Raum erforderlich.');
    return;
  }
  const v = getActiveVariant();
  openModal({
    title: 'Variante löschen?',
    body: `Möchtest du "${v.name}" wirklich löschen?`,
    okText: 'Löschen',
    onConfirm: () => {
      state.variants[state.activeRoom] = list.filter(x => x.id !== v.id);
      state.activeVariantId[state.activeRoom] = state.variants[state.activeRoom][0].id;
      selectedObjId = null;
      renderVariantSelect();
      updateRoomUI();
      updateLiveCostDisplays();
      if (state.activeTab === '2d') draw2D();
      if (state.activeTab === '3d') initOrUpdate3D();
      saveState();
      showToast('Variante gelöscht');
    }
  });
}

function updateRoomButtonLabels() {
  const fmtArea = a => String(Number(a || 0).toFixed(1)).replace('.', ',').replace(',0', '');
  const rk = document.getElementById('roombtn-kueche');
  if (rk && ROOMS.kueche) rk.textContent = `Wohnküche & Nebenraum EG (${fmtArea(ROOMS.kueche.area)} m²)`;
  const rbeg = document.getElementById('roombtn-bad_eg');
  if (rbeg && ROOMS.bad_eg) rbeg.textContent = `Bad EG (${fmtArea(ROOMS.bad_eg.area)} m²)`;
  const rbog = document.getElementById('roombtn-bad_og');
  if (rbog && ROOMS.bad_og) rbog.textContent = `Bad OG (${fmtArea(ROOMS.bad_og.area)} m²)`;
}

function updateRoomUI() {
  const room = ROOMS[state.activeRoom];
  const v = getActiveVariant();
  updateRoomButtonLabels();
  const titleEl = document.getElementById('canvas-room-title');
  if (titleEl) titleEl.textContent = `${room.name} • ${v.name}`;
  const badgeEl = document.getElementById('room-floor-badge');
  if (badgeEl) badgeEl.textContent = room.floorLabel;
  const btWrap = document.getElementById('breakthrough-toggle-wrap');
  const btChk = document.getElementById('toggle-breakthrough');
  if (btWrap && btChk) {
    btWrap.classList.toggle('hidden', state.activeRoom !== 'kueche');
    btChk.checked = !!v.breakthrough;
  }
  renderVariantBullets();
  renderInspector();
  if (typeof renderRoomGeometryEditor === 'function') renderRoomGeometryEditor();
  updateLiveCostDisplays();
}

function renderVariantBullets() {
  const v = getActiveVariant();
  const bullets = (v && Array.isArray(v.bullets) && v.bullets.length)
    ? v.bullets
    : ['Individuell angepasste Raumvariante – Maße, Durchgänge und Anschlüsse können frei im 2D-Grundriss bearbeitet werden.'];

  const t2 = document.getElementById('variant-bullets-title-2d');
  const l2 = document.getElementById('variant-bullets-list-2d');
  if (t2 && l2) {
    t2.textContent = v.name;
    l2.innerHTML = bullets.map(b => `<li class="flex items-start gap-1.5"><span class="text-emerald-700 font-bold shrink-0">✓</span><span>${escHTML(b)}</span></li>`).join('');
  }

  if (typeof sync3DPhaseUI === 'function' && state.phase3d && state.phase3d !== 'fertig') {
    sync3DPhaseUI();
  } else {
    const eb3 = document.getElementById('variant-bullets-eyebrow-3d');
    if (eb3) {
      eb3.textContent = 'Planungs-Steckbrief';
      eb3.className = 'text-[10px] font-bold uppercase tracking-wider text-emerald-800';
    }
    const t3 = document.getElementById('variant-bullets-title-3d');
    const l3 = document.getElementById('variant-bullets-list-3d');
    if (t3 && l3) {
      t3.textContent = v.name;
      l3.innerHTML = bullets.map(b => `<li class="flex items-start gap-1.5 bg-zinc-50 border border-zinc-100 rounded-xl p-2"><span class="text-emerald-700 font-bold shrink-0">✓</span><span>${escHTML(b)}</span></li>`).join('');
    }
  }
}


// ==================== IMPORT / EXPORT / RESET ====================
function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function exportProjectJSON() {
  downloadFile(JSON.stringify(state, null, 2), 'bauplaner_sanierung_backup.json', 'application/json');
  showToast('Backup (.json) gespeichert');
}

function importProjectJSON(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      state = loadState();
      syncRoomsFromState(state);
      selectedObjId = null;
      selectedOpening = null;
      bootUI();
      showToast('Projekt erfolgreich geladen');
    } catch (err) {
      showToast('Ungültige Backup-Datei');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

function exportCostCSV() {
  const c = calculateCosts();
  const rows = [['Gewerk', 'Position', 'Betrag_Brutto_EUR']];
  c.trades.forEach(tr => {
    tr.items.filter(i => i.enabled).forEach(i => {
      rows.push([tr.name, i.desc.replace(/;/g, ','), Math.round(i.costBrutto)]);
    });
  });
  rows.push(['Puffer', state.useRiskBuffer ? 'Risikopuffer' : `Altbau-Puffer ${state.puffer}%`, Math.round(c.bufferAmount)]);
  rows.push(['GESAMT', state.brutto ? 'Brutto' : 'Netto', Math.round(c.grandTotal)]);
  const csv = '\uFEFF' + rows.map(r => r.join(';')).join('\n');
  downloadFile(csv, 'kostenschaetzung_pfarrkirchen.csv', 'text/csv;charset=utf-8');
  showToast('Kostenschätzung als CSV exportiert');
}

function exportTrackingCSV() {
  const rows = [['Datum', 'Gewerk', 'Firma', 'Beschreibung', 'Status', 'Betrag_EUR']];
  state.expenses.forEach(e => rows.push([e.date, getTradeDef(e.trade).shortName, e.vendor, e.desc, e.status, e.amount]));
  downloadFile('\uFEFF' + rows.map(r => r.join(';')).join('\n'), 'kostennachverfolgung.csv', 'text/csv;charset=utf-8');
  showToast('Ausgaben als CSV exportiert');
}

function exportScheduleCSV() {
  const rows = [['Phase', 'Gewerk', 'Start', 'Dauer_Tage', 'Ende', 'Status', 'Eigenleistung']];
  state.schedule.forEach(t => rows.push([t.name, getTradeDef(t.trade).shortName, t.start, t.duration, addDaysISO(t.start, t.duration), t.status, t.diy ? 'Ja' : 'Nein']));
  downloadFile('\uFEFF' + rows.map(r => r.join(';')).join('\n'), 'bauablaufplan_2027.csv', 'text/csv;charset=utf-8');
  showToast('Ablaufplan als CSV exportiert');
}

function confirmResetAll() {
  openModal({
    title: 'Alles zurücksetzen?',
    body: 'Möchtest du alle Änderungen, Varianten, Preise und den Ablaufplan auf die Werkseinstellungen zurücksetzen?',
    okText: 'Zurücksetzen',
    onConfirm: () => {
      localStorage.removeItem(STORAGE_KEY);
      state = getDefaultState();
      syncRoomsFromState(state);
      selectedObjId = null;
      selectedOpening = null;
      bootUI();
      showToast('Werkseinstellungen wiederhergestellt');
    }
  });
}

// ==================== RECHTLICHE HINWEISE MODAL ====================
function openLegalModal(tab = 'impressum') {
  const modal = document.getElementById('legal-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  switchLegalTab(tab);
}

function closeLegalModal() {
  const modal = document.getElementById('legal-modal');
  if (modal) modal.classList.add('hidden');
}

function switchLegalTab(tab) {
  ['impressum', 'datenschutz', 'haftung'].forEach(t => {
    const panel = document.getElementById('legal-tab-' + t);
    const btn = document.getElementById('legal-tabbtn-' + t);
    const active = t === tab;
    if (panel) panel.classList.toggle('hidden', !active);
    if (btn) {
      btn.className = active
        ? 'px-3 py-1 rounded-lg text-xs font-semibold bg-white text-zinc-900 shadow-sm'
        : 'px-3 py-1 rounded-lg text-xs font-semibold text-zinc-600 hover:text-zinc-900';
    }
  });
}

function clearLocalStoragePrivacy() {
  closeLegalModal();
  confirmResetAll();
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const lm = document.getElementById('legal-modal');
    if (lm && !lm.classList.contains('hidden')) closeLegalModal();
  }
});

// ==================== BOOT ====================
function bootUI() {
  renderLayerToggles();
  renderCatalog();
  selectRoom(state.activeRoom);
  switchTab(state.activeTab || '2d');
  updateLiveCostDisplays();
}

window.addEventListener('load', () => {
  init2DCanvas();
  bootUI();
});
