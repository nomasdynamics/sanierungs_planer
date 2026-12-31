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
      localStorage.removeItem(IPAD_GUIDE_SEEN_KEY);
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

// ==================== INTERAKTIVE IPAD AIR 13" INSTALLATIONSANLEITUNG ====================
const IPAD_GUIDE_SEEN_KEY = 'bauplaner_ipad_guide_seen_v1';
let ipadGuideStep = 0;

const IPAD_INSTALL_STEPS = [
  {
    heading: 'Diese Seite in Safari öffnen',
    desc: 'Öffne den BauPlaner-Link auf deinem iPad Air 13" in Safari (das blaue Kompass-Symbol). Am besten hältst du das iPad dabei im Querformat – so passt der gesamte 2D-Grundriss und die 3D-Ansicht ohne Scrollen auf den Bildschirm.',
    tip: 'Tipp: Falls du die Seite gerade auf dem Computer oder Handy öffnest, tippe oben auf „Link kopieren“ und schicke ihn einfach per AirDrop, WhatsApp oder E-Mail ans iPad.',
    svg: `
      <svg viewBox="0 0 560 220" class="w-full max-w-[520px] h-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="iPad Air 13 Zoll mit Safari im Querformat">
        <rect x="20" y="10" width="520" height="200" rx="22" fill="#18181b" stroke="#3f3f46" stroke-width="3"/>
        <rect x="34" y="22" width="492" height="176" rx="12" fill="#f8fafc"/>
        <!-- Safari Top Bar -->
        <rect x="34" y="22" width="492" height="32" rx="10" fill="#e2e8f0"/>
        <rect x="130" y="28" width="300" height="20" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>
        <text x="280" y="42" text-anchor="middle" font-size="11" font-family="-apple-system, sans-serif" fill="#334155" font-weight="600">🔒 bauplaner • Safari (iPad Air 13")</text>
        <!-- Highlighted Safari Compass Icon -->
        <g transform="translate(88, 122)">
          <circle cx="0" cy="0" r="36" fill="none" stroke="#0284c7" stroke-width="3" stroke-dasharray="5 4" class="ipad-pulse-ring"/>
          <circle cx="0" cy="0" r="28" fill="#0284c7"/>
          <circle cx="0" cy="0" r="23" fill="#ffffff"/>
          <circle cx="0" cy="0" r="20" fill="#0ea5e9"/>
          <polygon points="0,-16 5,0 0,16 -5,0" fill="#ffffff" transform="rotate(38)"/>
          <polygon points="0,-16 5,0 0,0 -5,0" fill="#ef4444" transform="rotate(38)"/>
          <text x="0" y="45" text-anchor="middle" font-size="11" font-family="-apple-system, sans-serif" fill="#0f172a" font-weight="700">Safari</text>
        </g>
        <!-- Mini App Preview inside screen -->
        <rect x="155" y="72" width="345" height="108" rx="10" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
        <rect x="167" y="84" width="120" height="84" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="1"/>
        <rect x="299" y="84" width="188" height="84" rx="6" fill="#dbeafe" stroke="#38bdf8" stroke-width="1"/>
        <text x="227" y="130" text-anchor="middle" font-size="11" font-family="-apple-system, sans-serif" fill="#92400e" font-weight="700">2D-Grundriss</text>
        <text x="393" y="130" text-anchor="middle" font-size="11" font-family="-apple-system, sans-serif" fill="#0369a1" font-weight="700">3D-Ansicht • Querformat</text>
      </svg>`
  },
  {
    heading: 'Oben rechts auf das Teilen-Symbol tippen',
    desc: 'Schau in der Safari-Leiste ganz oben rechts neben der Adresszeile. Tippe dort auf das Teilen-Symbol – es sieht aus wie ein kleines Quadrat mit einem Pfeil nach oben.',
    tip: 'Gut zu wissen: Auf dem iPad ist die Teilen-Taste immer ganz oben rechts (nicht unten wie beim iPhone).',
    svg: `
      <svg viewBox="0 0 560 220" class="w-full max-w-[520px] h-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Safari Teilen-Symbol oben rechts auf dem iPad">
        <rect x="20" y="10" width="520" height="200" rx="22" fill="#18181b" stroke="#3f3f46" stroke-width="3"/>
        <rect x="34" y="22" width="492" height="176" rx="12" fill="#f8fafc"/>
        <!-- Zoomed iPadOS Safari Top Toolbar -->
        <rect x="34" y="22" width="492" height="44" rx="10" fill="#e2e8f0"/>
        <text x="58" y="49" font-size="16" fill="#64748b" font-family="-apple-system, sans-serif">‹   ›</text>
        <rect x="120" y="30" width="275" height="28" rx="9" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>
        <text x="257" y="48" text-anchor="middle" font-size="12" font-family="-apple-system, sans-serif" fill="#475569" font-weight="600">BauPlaner</text>
        <!-- Highlighted Share Icon top-right -->
        <g transform="translate(432, 44)">
          <circle cx="0" cy="0" r="24" fill="#0284c7" opacity="0.18" class="ipad-pulse-ring"/>
          <circle cx="0" cy="0" r="18" fill="#0284c7"/>
          <!-- Share symbol (box + up arrow) -->
          <rect x="-8" y="-3" width="16" height="13" rx="2" fill="none" stroke="#ffffff" stroke-width="2.2"/>
          <line x1="0" y1="3" x2="0" y2="-11" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
          <polyline points="-5,-7 0,-12 5,-7" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
        <!-- Plus & Tabs icons next to Share -->
        <text x="472" y="50" font-size="20" fill="#64748b" font-family="-apple-system, sans-serif">+</text>
        <rect x="494" y="36" width="14" height="14" rx="3" fill="none" stroke="#64748b" stroke-width="1.8"/>
        <!-- Explanatory arrow pointing to Share -->
        <path d="M 355 128 Q 410 120 426 74" fill="none" stroke="#0284c7" stroke-width="3" stroke-linecap="round"/>
        <polygon points="426,69 418,79 431,82" fill="#0284c7"/>
        <rect x="135" y="108" width="225" height="54" rx="14" fill="#0284c7"/>
        <text x="247" y="131" text-anchor="middle" font-size="13" font-family="-apple-system, sans-serif" fill="#ffffff" font-weight="700">Hier oben rechts tippen!</text>
        <text x="247" y="149" text-anchor="middle" font-size="11" font-family="-apple-system, sans-serif" fill="#e0f2fe">Quadrat mit Pfeil nach oben</text>
      </svg>`
  },
  {
    heading: '„Zum Home-Bildschirm“ auswählen',
    desc: 'Es öffnet sich das Teilen-Menü. Scrolle darin ein kleines Stück nach unten und tippe auf die Zeile „Zum Home-Bildschirm“ (mit dem Plus-Symbol im Quadrat).',
    tip: 'Falls der Eintrag nicht sofort sichtbar ist, streiche einfach im weißen Menü-Fenster mit einem Finger kurz nach oben.',
    svg: `
      <svg viewBox="0 0 560 220" class="w-full max-w-[520px] h-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="iPadOS Teilen-Menü mit Eintrag Zum Home-Bildschirm">
        <rect x="20" y="10" width="520" height="200" rx="22" fill="#18181b" stroke="#3f3f46" stroke-width="3"/>
        <rect x="34" y="22" width="492" height="176" rx="12" fill="#e2e8f0"/>
        <!-- Share Popover anchored top-right -->
        <rect x="225" y="34" width="275" height="154" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
        <rect x="239" y="46" width="247" height="28" rx="8" fill="#f1f5f9"/>
        <text x="253" y="64" font-size="11" font-family="-apple-system, sans-serif" fill="#64748b">Kopieren  •  Drucken  •  Sichern …</text>
        <!-- Highlighted Menu Row: Zum Home-Bildschirm -->
        <rect x="237" y="84" width="251" height="44" rx="10" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.5"/>
        <text x="252" y="111" font-size="13.5" font-family="-apple-system, sans-serif" fill="#0369a1" font-weight="700">Zum Home-Bildschirm</text>
        <!-- Plus in rounded square icon -->
        <g transform="translate(464, 106)">
          <rect x="-11" y="-11" width="22" height="22" rx="5" fill="#0284c7"/>
          <line x1="-5" y1="0" x2="5" y2="0" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
          <line x1="0" y1="-5" x2="0" y2="5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
        </g>
        <!-- Lower dimmed row -->
        <rect x="239" y="138" width="247" height="36" rx="8" fill="#f8fafc"/>
        <text x="253" y="160" font-size="11" font-family="-apple-system, sans-serif" fill="#94a3b8">Zu Lesezeichen hinzufügen</text>
        <!-- Left callout -->
        <rect x="52" y="86" width="145" height="42" rx="12" fill="#18181b"/>
        <text x="124" y="111" text-anchor="middle" font-size="12" font-family="-apple-system, sans-serif" fill="#ffffff" font-weight="700">Diese Zeile tippen →</text>
      </svg>`
  },
  {
    heading: 'Oben rechts „Hinzufügen“ tippen – fertig!',
    desc: 'Es erscheint das BauPlaner-Symbol mit dem Namen „BauPlaner“. Tippe oben rechts auf das blaue „Hinzufügen“ – schon liegt BauPlaner wie eine normale App auf deinem iPad-Home-Bildschirm!',
    tip: 'Vorteil auf dem iPad Air 13": Vom Home-Bildschirm geöffnet läuft BauPlaner im Vollbild ohne Safari-Adressleiste und funktioniert sogar offline im Haus oder auf der Baustelle.',
    svg: `
      <svg viewBox="0 0 560 220" class="w-full max-w-[520px] h-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="iPadOS Dialog Zum Home-Bildschirm mit Hinzufügen-Button">
        <rect x="20" y="10" width="520" height="200" rx="22" fill="#18181b" stroke="#3f3f46" stroke-width="3"/>
        <rect x="34" y="22" width="492" height="176" rx="12" fill="#cbd5e1"/>
        <!-- iPadOS Add to Home Screen Modal -->
        <rect x="105" y="34" width="350" height="150" rx="16" fill="#ffffff" stroke="#94a3b8" stroke-width="1"/>
        <line x1="105" y1="74" x2="455" y2="74" stroke="#e2e8f0" stroke-width="1"/>
        <text x="125" y="59" font-size="12" font-family="-apple-system, sans-serif" fill="#64748b">Abbrechen</text>
        <text x="275" y="59" text-anchor="middle" font-size="12.5" font-family="-apple-system, sans-serif" fill="#0f172a" font-weight="700">Zum Home-Bildschirm</text>
        <!-- Highlighted Hinzufügen Button -->
        <rect x="364" y="40" width="82" height="28" rx="9" fill="#0284c7" class="ipad-pulse-ring"/>
        <rect x="364" y="40" width="82" height="28" rx="9" fill="#0284c7"/>
        <text x="405" y="58" text-anchor="middle" font-size="12" font-family="-apple-system, sans-serif" fill="#ffffff" font-weight="700">Hinzufügen</text>
        <!-- App Icon + Name Preview -->
        <rect x="132" y="96" width="58" height="58" rx="14" fill="#18181b"/>
        <text x="161" y="131" text-anchor="middle" font-size="20" font-family="-apple-system, sans-serif" fill="#ffffff" font-weight="800">BP</text>
        <rect x="208" y="98" width="222" height="28" rx="7" fill="#f8fafc" stroke="#e2e8f0"/>
        <text x="220" y="116" font-size="13" font-family="-apple-system, sans-serif" fill="#0f172a" font-weight="700">BauPlaner</text>
        <text x="214" y="146" font-size="11" font-family="-apple-system, sans-serif" fill="#059669" font-weight="600">✓ Vollbild-App • 100 % offline-fähig</text>
      </svg>`
  }
];

function isRunningStandaloneApp() {
  return window.navigator.standalone === true
    || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
}

function detectIpadGuideBannerText() {
  const ua = navigator.userAgent || '';
  const isIpad = /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Chrome/i.test(ua);
  if (isRunningStandaloneApp()) {
    return '✓ Super! BauPlaner läuft bereits als installierte Vollbild-App auf dem Home-Bildschirm.';
  }
  if (isIpad && isSafari) {
    return '✓ Du bist in Safari auf dem iPad – die Installation dauert nur 20 Sekunden!';
  }
  if (isIpad && !isSafari) {
    return '⚠ Hinweis: Du nutzt auf dem iPad gerade nicht Safari. Kopiere den Link und öffne ihn in Safari (blauer Kompass).';
  }
  return 'Testansicht (Desktop/Browser) – genau so erscheint die Anleitung beim ersten Öffnen auf dem iPad Air 13".';
}

function openIpadInstallGuide(startStep = 0) {
  const modal = document.getElementById('ipad-install-modal');
  if (!modal) return;
  const stEl = document.getElementById('ipad-guide-status-text');
  if (stEl) stEl.textContent = detectIpadGuideBannerText();
  modal.classList.remove('hidden');
  setIpadInstallStep(startStep);
}

function closeIpadInstallGuide(markSeen = true) {
  const modal = document.getElementById('ipad-install-modal');
  if (modal) modal.classList.add('hidden');
  if (markSeen) {
    try { localStorage.setItem(IPAD_GUIDE_SEEN_KEY, '1'); } catch (e) {}
  }
}

function setIpadInstallStep(idx) {
  const total = IPAD_INSTALL_STEPS.length;
  ipadGuideStep = Math.max(0, Math.min(total - 1, Number(idx) || 0));
  const step = IPAD_INSTALL_STEPS[ipadGuideStep];

  const vis = document.getElementById('ipad-guide-visual');
  const badge = document.getElementById('ipad-guide-step-badge');
  const heading = document.getElementById('ipad-guide-step-heading');
  const desc = document.getElementById('ipad-guide-step-desc');
  const tip = document.getElementById('ipad-guide-step-tip');
  if (vis) vis.innerHTML = step.svg;
  if (badge) badge.textContent = `Schritt ${ipadGuideStep + 1} von ${total}`;
  if (heading) heading.textContent = step.heading;
  if (desc) desc.textContent = step.desc;
  if (tip) tip.textContent = step.tip;

  for (let i = 0; i < total; i++) {
    const pill = document.getElementById('ipad-step-pill-' + i);
    if (!pill) continue;
    if (i === ipadGuideStep) {
      pill.className = 'py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all text-center bg-zinc-900 text-white shadow-sm';
    } else if (i < ipadGuideStep) {
      pill.className = 'py-1.5 px-2 rounded-xl text-[11px] font-semibold transition-all text-center bg-emerald-50 text-emerald-800 border border-emerald-200';
    } else {
      pill.className = 'py-1.5 px-2 rounded-xl text-[11px] font-semibold transition-all text-center bg-zinc-100 text-zinc-600 hover:bg-zinc-200';
    }
  }

  const prevBtn = document.getElementById('ipad-guide-prev');
  const nextBtn = document.getElementById('ipad-guide-next');
  const finBtn = document.getElementById('ipad-guide-finish');
  if (prevBtn) prevBtn.classList.toggle('hidden', ipadGuideStep === 0);
  if (nextBtn) nextBtn.classList.toggle('hidden', ipadGuideStep >= total - 1);
  if (finBtn) finBtn.classList.toggle('hidden', ipadGuideStep < total - 1);
}

function stepIpadInstallGuide(delta) {
  setIpadInstallStep(ipadGuideStep + delta);
}

function copyAppUrlForIpad() {
  const cleanUrl = window.location.href.replace(/[?&]install=1/g, '').replace(/#install$/i, '');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(cleanUrl)
      .then(() => showToast('App-Link kopiert!'))
      .catch(() => showToast('Link: ' + cleanUrl));
  } else {
    showToast('Link: ' + cleanUrl);
  }
}

function maybeShowFirstUseIpadGuide() {
  const params = new URLSearchParams(window.location.search || '');
  const forceOpen = params.get('install') === '1' || window.location.hash === '#install';
  if (forceOpen) {
    openIpadInstallGuide(0);
    return;
  }
  if (isRunningStandaloneApp()) return;
  let seen = false;
  try { seen = localStorage.getItem(IPAD_GUIDE_SEEN_KEY) === '1'; } catch (e) {}
  if (!seen) {
    openIpadInstallGuide(0);
  }
}

window.addEventListener('keydown', (e) => {
  const im = document.getElementById('ipad-install-modal');
  if (im && !im.classList.contains('hidden')) {
    if (e.key === 'Escape') { closeIpadInstallGuide(false); return; }
    if (e.key === 'ArrowRight' && ipadGuideStep < IPAD_INSTALL_STEPS.length - 1) { stepIpadInstallGuide(1); return; }
    if (e.key === 'ArrowLeft' && ipadGuideStep > 0) { stepIpadInstallGuide(-1); return; }
  }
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
  maybeShowFirstUseIpadGuide();
});
