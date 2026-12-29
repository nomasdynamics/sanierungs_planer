// ==================== COST CALCULATION & EDITABLE TAB 3 ====================
function getRiskSummary() {
  const openRisks = (state.risks || []).filter(r => r.status !== 'erledigt' && r.status !== 'geklaert');
  const maxRisk = openRisks.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const expectedRisk = openRisks.reduce((s, r) => s + ((Number(r.cost) || 0) * (Number(r.prob) || 0) / 100), 0);
  return { openCount: openRisks.length, totalCount: (state.risks || []).length, maxRisk, expectedRisk };
}

function calculateCosts() {
  const taxDiv = state.brutto ? 1 : 1.19;
  const kuecheVar = getActiveVariant('kueche');
  const trades = [];

  let sumMat = 0, sumLabor = 0, sumDiySaving = 0;

  TRADE_DEFINITIONS.forEach(td => {
    const items = [];
    // 1. Base items
    td.baseItems.forEach(bi => {
      if (bi.onlyIfNebenraum && !state.nebenraumBoden) return;
      if (bi.onlyIfBreakthrough && !kuecheVar.breakthrough) return;
      if (bi.onlyIfZaehler && !state.zaehlerschrank) return;
      const ov = state.costOverrides[bi.id] || {};
      const enabled = ov.enabled !== false;
      const desc = ov.desc !== undefined ? ov.desc : bi.desc;
      const costBrutto = ov.cost !== undefined ? Number(ov.cost) : bi.cost;
      items.push({ id: bi.id, desc, defaultCost: bi.cost, costBrutto, enabled, source: 'base', overridden: ov.cost !== undefined || ov.desc !== undefined });
    });

    // 2. Room objects from all 3 active variants
    ['kueche', 'bad_eg', 'bad_og'].forEach(rid => {
      const rv = getActiveVariant(rid);
      (rv.objects || []).forEach(o => {
        if (o.trade !== td.id) return;
        if (NON_RENOVATION_TYPES.has(o.type)) return;
        const itemId = 'obj_' + o.id;
        const ov = state.costOverrides[itemId] || {};
        const enabled = ov.enabled !== false;
        const desc = ov.desc !== undefined ? ov.desc : `${ROOMS[rid].shortName}: ${o.name}`;
        const costBrutto = ov.cost !== undefined ? Number(ov.cost) : (Number(o.cost) || 0);
        items.push({ id: itemId, objId: o.id, roomId: rid, desc, defaultCost: Number(o.cost) || 0, costBrutto, enabled, source: 'object', overridden: ov.cost !== undefined || ov.desc !== undefined });
      });
    });

    // 3. Custom cost items
    (state.customCostItems || []).filter(ci => ci.trade === td.id).forEach(ci => {
      const ov = state.costOverrides[ci.id] || {};
      const enabled = ov.enabled !== false;
      items.push({ id: ci.id, desc: ci.desc, defaultCost: ci.cost, costBrutto: Number(ci.cost) || 0, enabled, source: 'custom', overridden: false });
    });

    const rawSumBrutto = items.filter(i => i.enabled).reduce((s, i) => s + (Number(i.costBrutto) || 0), 0);
    const diyPct = Number(state.diy[td.id] || 0);
    const matBrutto = rawSumBrutto * (1 - td.laborShare);
    const fullLaborBrutto = rawSumBrutto * td.laborShare;
    const diySaveBrutto = fullLaborBrutto * (diyPct / 100);
    const laborAfterDiyBrutto = fullLaborBrutto - diySaveBrutto;
    const tradeTotalBrutto = matBrutto + laborAfterDiyBrutto;

    sumMat += matBrutto / taxDiv;
    sumLabor += laborAfterDiyBrutto / taxDiv;
    sumDiySaving += diySaveBrutto / taxDiv;

    trades.push({
      ...td,
      items,
      diyPct,
      mat: matBrutto / taxDiv,
      labor: laborAfterDiyBrutto / taxDiv,
      diySaving: diySaveBrutto / taxDiv,
      total: tradeTotalBrutto / taxDiv,
      totalBrutto: tradeTotalBrutto
    });
  });

  const subtotal = sumMat + sumLabor;
  const riskSum = getRiskSummary();
  const bufferAmount = state.useRiskBuffer
    ? (riskSum.expectedRisk / taxDiv)
    : (subtotal * (state.puffer / 100));
  const grandTotal = subtotal + bufferAmount;

  return { trades, sumMat, sumLabor, sumDiySaving, subtotal, bufferAmount, grandTotal, riskSum };
}

function updateLiveCostDisplays() {
  const c = calculateCosts();
  const hdr = document.getElementById('header-total-cost');
  if (hdr) hdr.textContent = 'Gesamt: ' + fmtEUR(c.grandTotal) + (state.brutto ? ' brutto' : ' netto');
  const mt = document.getElementById('mini-total-cost');
  if (mt) mt.textContent = fmtEUR(c.grandTotal);
  const rv = getActiveVariant();
  const roomObjSum = (rv.objects || [])
    .filter(o => !NON_RENOVATION_TYPES.has(o.type))
    .reduce((s, o) => s + (Number(o.cost) || 0), 0) * (state.brutto ? 1 : 1 / 1.19);
  const mr = document.getElementById('mini-room-cost');
  if (mr) mr.textContent = fmtEUR(roomObjSum);
  const md = document.getElementById('mini-diy-saving');
  if (md) md.textContent = '−' + fmtEUR(c.sumDiySaving);
  const mb = document.getElementById('mini-buffer-cost');
  if (mb) mb.textContent = fmtEUR(c.bufferAmount);
}

function renderCostTab() {
  const c = calculateCosts();
  const taxLbl = state.brutto ? 'brutto' : 'netto';

  // Sync controls
  document.getElementById('lbl-puffer').textContent = state.useRiskBuffer ? 'Risikopuffer' : (state.puffer + '%');
  document.getElementById('inp-puffer').value = state.puffer;
  document.getElementById('inp-puffer').disabled = state.useRiskBuffer;
  document.getElementById('chk-use-risk-buffer').checked = state.useRiskBuffer;
  document.getElementById('chk-nebenraum-boden').checked = state.nebenraumBoden;
  document.getElementById('chk-zaehlerschrank').checked = state.zaehlerschrank;
  document.getElementById('taxbtn-brutto').className = state.brutto
    ? 'flex-1 py-1.5 rounded-lg text-xs font-semibold bg-white text-zinc-900 shadow-sm'
    : 'flex-1 py-1.5 rounded-lg text-xs font-semibold text-zinc-600';
  document.getElementById('taxbtn-netto').className = !state.brutto
    ? 'flex-1 py-1.5 rounded-lg text-xs font-semibold bg-white text-zinc-900 shadow-sm'
    : 'flex-1 py-1.5 rounded-lg text-xs font-semibold text-zinc-600';

  // Populate custom trade dropdown
  const selNew = document.getElementById('new-cost-gewerk');
  if (selNew && !selNew.options.length) {
    selNew.innerHTML = TRADE_DEFINITIONS.map(t => `<option value="${t.id}">${escHTML(t.name)}</option>`).join('');
  }

  // KPIs
  const kpiWrap = document.getElementById('cost-kpis');
  kpiWrap.innerHTML = `
    <div class="bg-zinc-900 text-white rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">Gesamt-Kostenschätzung (${taxLbl})</div>
      <div class="text-2xl font-bold font-mono-num mt-1">${fmtEUR(c.grandTotal)}</div>
      <div class="text-[11px] text-zinc-400 mt-1">Inkl. ${state.useRiskBuffer ? 'Risikopuffer (Tab 5)' : state.puffer + '% Altbau-Puffer'}</div>
    </div>
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">Material + Lohn (netto EL)</div>
      <div class="text-2xl font-bold font-mono-num text-zinc-900 mt-1">${fmtEUR(c.subtotal)}</div>
      <div class="text-[11px] text-zinc-500 mt-1">Material: ${fmtEUR(c.sumMat)} • Lohn: ${fmtEUR(c.sumLabor)}</div>
    </div>
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">Ersparnis Eigenleistung</div>
      <div class="text-2xl font-bold font-mono-num text-emerald-700 mt-1">−${fmtEUR(c.sumDiySaving)}</div>
      <div class="text-[11px] text-zinc-500 mt-1">Über Lohn-Regler je Gewerk steuerbar</div>
    </div>
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-amber-700 font-semibold">Puffer / Risiko-Reserve</div>
      <div class="text-2xl font-bold font-mono-num text-amber-700 mt-1">${fmtEUR(c.bufferAmount)}</div>
      <div class="text-[11px] text-zinc-500 mt-1">${state.useRiskBuffer ? 'Erwartungswert aus Tab 5' : 'Pauschal ' + state.puffer + '% auf Bausumme'}</div>
    </div>
  `;

  // Table rows
  const tbody = document.getElementById('cost-table-body');
  const taxDiv = state.brutto ? 1 : 1.19;
  tbody.innerHTML = c.trades.map(tr => `
    <tr class="bg-zinc-50/70">
      <td class="py-3 px-4">
        <div class="flex items-center gap-2 font-bold text-zinc-900 text-xs">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${tr.color}"></span>
          ${escHTML(tr.name)}
        </div>
        <div class="mt-2 space-y-1.5">
          ${tr.items.map(it => `
            <div class="flex flex-wrap sm:flex-nowrap items-center gap-1.5 ${it.enabled ? '' : 'opacity-45'}">
              <input type="checkbox" ${it.enabled ? 'checked' : ''} onchange="toggleCostItem('${it.id}', this.checked)" class="w-3.5 h-3.5 accent-zinc-900 rounded shrink-0 no-print">
              <input type="text" value="${escHTML(it.desc)}" onchange="editCostItemDesc('${it.id}', '${it.source}', this.value)" class="flex-1 min-w-[180px] px-2 py-1 rounded-lg border border-zinc-200 bg-white text-[11px] text-zinc-800">
              <div class="flex items-center gap-1 shrink-0">
                <input type="number" step="50" min="0" value="${Math.round(it.costBrutto / taxDiv)}" onchange="editCostItemPrice('${it.id}', '${it.source}', Number(this.value), '${it.roomId || ''}', '${it.objId || ''}')" class="w-24 px-2 py-1 rounded-lg border border-zinc-200 bg-white text-[11px] font-mono-num text-right font-semibold">
                <span class="text-[10px] text-zinc-400">€</span>
                ${it.source === 'custom'
                  ? `<button onclick="deleteCustomCostItem('${it.id}')" class="px-1.5 py-0.5 rounded bg-red-50 text-red-600 text-[10px] font-bold hover:bg-red-100 no-print" title="Löschen">✕</button>`
                  : (it.overridden ? `<button onclick="resetSingleCostOverride('${it.id}')" class="px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-700 text-[10px] font-bold hover:bg-zinc-300 no-print" title="Auf Standardpreis zurücksetzen">↺</button>` : '')
                }
              </div>
            </div>
          `).join('')}
        </div>
      </td>
      <td class="py-3 px-3 align-top no-print">
        <div class="flex justify-between text-[11px] mb-1">
          <span class="text-zinc-500">Eigenleistung</span>
          <span class="font-mono-num font-semibold">${tr.diyPct}%</span>
        </div>
        <input type="range" min="0" max="100" step="5" value="${tr.diyPct}" oninput="setTradeDIY('${tr.id}', Number(this.value))" class="w-full">
        <div class="text-[10px] text-emerald-700 font-mono-num mt-0.5">Ersparnis: −${fmtEUR(tr.diySaving)}</div>
      </td>
      <td class="py-3 px-3 text-right align-top font-mono-num text-zinc-600">${fmtEUR(tr.mat)}</td>
      <td class="py-3 px-3 text-right align-top font-mono-num text-zinc-600">${fmtEUR(tr.labor)}</td>
      <td class="py-3 px-4 text-right align-top font-mono-num font-bold text-zinc-900">${fmtEUR(tr.total)}</td>
    </tr>
  `).join('') + `
    <tr class="bg-amber-50/60 font-semibold">
      <td class="py-3 px-4" colspan="4">${state.useRiskBuffer ? 'Gewichteter Risikopuffer (aus Tab 5)' : `Altbau-Puffer (${state.puffer}%)`}</td>
      <td class="py-3 px-4 text-right font-mono-num text-amber-800">${fmtEUR(c.bufferAmount)}</td>
    </tr>
    <tr class="bg-zinc-900 text-white font-bold text-sm">
      <td class="py-3.5 px-4" colspan="4">Gesamtsumme Kostenschätzung (${taxLbl})</td>
      <td class="py-3.5 px-4 text-right font-mono-num">${fmtEUR(c.grandTotal)}</td>
    </tr>
  `;
  updateLiveCostDisplays();
}

function setPuffer(val) { state.puffer = val; renderCostTab(); saveState(); }
function setUseRiskBuffer(val) {
  state.useRiskBuffer = val;
  if (state.activeTab === 'kosten') renderCostTab();
  if (state.activeTab === 'risiken') renderRisksTab();
  updateLiveCostDisplays();
  saveState();
}
function setNebenraumBoden(val) { state.nebenraumBoden = val; renderCostTab(); saveState(); }
function setZaehlerschrank(val) { state.zaehlerschrank = val; renderCostTab(); saveState(); }
function setTaxMode(brutto) { state.brutto = brutto; renderCostTab(); saveState(); }
function setTradeDIY(tradeId, val) { state.diy[tradeId] = val; renderCostTab(); saveState(); }

function toggleCostItem(id, enabled) {
  state.costOverrides[id] = { ...(state.costOverrides[id] || {}), enabled };
  renderCostTab();
  saveState();
}

function editCostItemDesc(id, source, val) {
  if (source === 'custom') {
    const ci = state.customCostItems.find(x => x.id === id);
    if (ci) ci.desc = val;
  } else {
    state.costOverrides[id] = { ...(state.costOverrides[id] || {}), desc: val };
  }
  saveState();
}

function editCostItemPrice(id, source, valDisplayed, roomId, objId) {
  const bruttoVal = Math.max(0, state.brutto ? valDisplayed : valDisplayed * 1.19);
  if (source === 'custom') {
    const ci = state.customCostItems.find(x => x.id === id);
    if (ci) ci.cost = bruttoVal;
  } else if (source === 'object' && roomId && objId) {
    const rv = getActiveVariant(roomId);
    const o = (rv.objects || []).find(x => x.id === objId);
    if (o) o.cost = bruttoVal;
    state.costOverrides[id] = { ...(state.costOverrides[id] || {}), cost: bruttoVal };
  } else {
    state.costOverrides[id] = { ...(state.costOverrides[id] || {}), cost: bruttoVal };
  }
  renderCostTab();
  saveState();
}

function resetSingleCostOverride(id) {
  delete state.costOverrides[id];
  renderCostTab();
  saveState();
}

function toggleAddCostForm(force) {
  const f = document.getElementById('add-cost-form');
  if (!f) return;
  if (typeof force === 'boolean') f.classList.toggle('hidden', !force);
  else f.classList.toggle('hidden');
}

function addCustomCostItem() {
  const trade = document.getElementById('new-cost-gewerk').value;
  const desc = document.getElementById('new-cost-desc').value.trim();
  const amount = Number(document.getElementById('new-cost-amount').value) || 0;
  if (!desc) { showToast('Bitte eine Bezeichnung eingeben.'); return; }
  state.customCostItems.push({ id: 'cust_' + Date.now(), trade, desc, cost: amount });
  document.getElementById('new-cost-desc').value = '';
  document.getElementById('new-cost-amount').value = '';
  toggleAddCostForm(false);
  renderCostTab();
  saveState();
  showToast('Eigene Position hinzugefügt');
}

function deleteCustomCostItem(id) {
  state.customCostItems = state.customCostItems.filter(x => x.id !== id);
  renderCostTab();
  saveState();
}

function confirmResetCostOverrides() {
  openModal({
    title: 'Standardpreise wiederherstellen?',
    body: 'Alle eigenen Preis- und Textänderungen in der Kostenschätzung werden zurückgesetzt.',
    okText: 'Zurücksetzen',
    onConfirm: () => {
      state.costOverrides = {};
      renderCostTab();
      saveState();
      showToast('Standardpreise wiederhergestellt');
    }
  });
}

// ==================== PRINT / PDF PREVIEW ====================
function buildPrintableMarkup() {
  const c = calculateCosts();
  const taxLbl = state.brutto ? 'brutto (inkl. 19% MwSt.)' : 'netto';
  const today = new Date().toLocaleDateString('de-DE');
  const vK = getActiveVariant('kueche').name;
  const vBeg = getActiveVariant('bad_eg').name;
  const vBog = getActiveVariant('bad_og').name;

  return `
    <div style="font-family:Inter,Arial,sans-serif;color:#18181b;line-height:1.45;">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #18181b;padding-bottom:10px;margin-bottom:16px;">
        <div>
          <div style="font-size:18px;font-weight:700;">BauPlaner • Kostenschätzung Sanierung / Altersgerechter Umbau</div>
          <div style="font-size:12px;color:#52525b;">Objekt: ${escHTML(state.owner.city || 'Pfarrkirchen')} • Ausführungszeitraum: ${escHTML(state.owner.timeline || 'Frühjahr 2027')}</div>
        </div>
        <div style="text-align:right;font-size:11px;color:#52525b;">Stand: ${today}<br>Preisbasis: ${taxLbl}</div>
      </div>

      <div style="background:#f4f4f5;border-radius:10px;padding:10px 14px;font-size:11px;margin-bottom:14px;">
        <strong>Aktive Raumvarianten:</strong> Wohnküche EG: ${escHTML(vK)} • Bad EG: ${escHTML(vBeg)} • Bad OG: ${escHTML(vBog)}
      </div>

      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:16px;">
        <div style="background:#18181b;color:#ffffff;border-radius:10px;padding:10px 12px;">
          <div style="font-size:9px;text-transform:uppercase;color:#a1a1aa;font-weight:600;">Gesamt (${state.brutto ? 'brutto' : 'netto'})</div>
          <div style="font-size:16px;font-weight:700;margin-top:3px;">${fmtEUR(c.grandTotal)}</div>
        </div>
        <div style="background:#f4f4f5;border:1px solid #e4e4e7;border-radius:10px;padding:10px 12px;">
          <div style="font-size:9px;text-transform:uppercase;color:#52525b;font-weight:600;">Material + Lohn</div>
          <div style="font-size:15px;font-weight:700;margin-top:3px;">${fmtEUR(c.subtotal)}</div>
        </div>
        <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:10px 12px;">
          <div style="font-size:9px;text-transform:uppercase;color:#047857;font-weight:600;">Eigenleistung</div>
          <div style="font-size:15px;font-weight:700;color:#047857;margin-top:3px;">−${fmtEUR(c.sumDiySaving)}</div>
        </div>
        <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:10px 12px;">
          <div style="font-size:9px;text-transform:uppercase;color:#b45309;font-weight:600;">${state.useRiskBuffer ? 'Risikopuffer' : `Puffer (${state.puffer}%)`}</div>
          <div style="font-size:15px;font-weight:700;color:#b45309;margin-top:3px;">${fmtEUR(c.bufferAmount)}</div>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:16px;">
        <thead>
          <tr style="background:#f4f4f5;border-bottom:1px solid #d4d4d8;">
            <th style="text-align:left;padding:8px;">Gewerk &amp; Positionen</th>
            <th style="text-align:right;padding:8px;">Eigenl.</th>
            <th style="text-align:right;padding:8px;">Material</th>
            <th style="text-align:right;padding:8px;">Lohn</th>
            <th style="text-align:right;padding:8px;">Gesamt</th>
          </tr>
        </thead>
        <tbody>
          ${c.trades.map(tr => `
            <tr style="border-bottom:1px solid #e4e4e7;">
              <td style="padding:8px;vertical-align:top;">
                <div style="font-weight:700;margin-bottom:4px;">${escHTML(tr.name)}</div>
                <ul style="margin:0;padding-left:16px;color:#3f3f46;">
                  ${tr.items.filter(i => i.enabled).map(i => `<li>${escHTML(i.desc)} (${fmtEUR(i.costBrutto / (state.brutto ? 1 : 1.19))})</li>`).join('')}
                </ul>
              </td>
              <td style="padding:8px;text-align:right;vertical-align:top;">${tr.diyPct}%</td>
              <td style="padding:8px;text-align:right;vertical-align:top;">${fmtEUR(tr.mat)}</td>
              <td style="padding:8px;text-align:right;vertical-align:top;">${fmtEUR(tr.labor)}</td>
              <td style="padding:8px;text-align:right;vertical-align:top;font-weight:700;">${fmtEUR(tr.total)}</td>
            </tr>
          `).join('')}
          <tr style="background:#fffbeb;">
            <td colspan="4" style="padding:8px;font-weight:600;">${state.useRiskBuffer ? 'Gewichteter Risikopuffer (Tab 5)' : `Altbau-Puffer (${state.puffer}%)`}</td>
            <td style="padding:8px;text-align:right;font-weight:700;">${fmtEUR(c.bufferAmount)}</td>
          </tr>
          <tr style="background:#18181b;color:#ffffff;">
            <td colspan="4" style="padding:10px;font-weight:700;font-size:13px;">Gesamt-Kostenschätzung (${taxLbl})</td>
            <td style="padding:10px;text-align:right;font-weight:700;font-size:13px;">${fmtEUR(c.grandTotal)}</td>
          </tr>
        </tbody>
      </table>
      <div style="font-size:10px;color:#71717a;">Hinweis: Reine Renovierungs- &amp; Ausbauleistungen ohne lose Möbel, Kaminofen, Leuchten &amp; Accessoires.</div>
    </div>
  `;
}

function openPrintPreview() {
  const html = buildPrintableMarkup();
  document.getElementById('print-modal-content').innerHTML = html;
  document.getElementById('print-sheet').innerHTML = html;
  document.getElementById('print-modal').classList.remove('hidden');
}

function closePrintPreview() {
  document.getElementById('print-modal').classList.add('hidden');
}

function triggerNativePrint() {
  const html = buildPrintableMarkup();
  document.getElementById('print-sheet').innerHTML = html;
  const w = window.open('', '_blank', 'width=960,height=780');
  if (w) {
    const docHtml =
      '<!DOCTYPE html><' + 'html lang="de"><' + 'head><meta charset="UTF-8"><title>Kostenschätzung</title><' + '/head>' +
      '<' + 'body style="padding:24px;">' + html + '<' + '/body><' + '/html>';
    w.document.write(docHtml);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 250);
  } else {
    window.print();
  }
}

function downloadPrintableHTML() {
  const docHtml =
    '<!DOCTYPE html><' + 'html lang="de"><' + 'head><meta charset="UTF-8"><title>Kostenschätzung Sanierung</title><' + '/head>' +
    '<' + 'body style="max-width:920px;margin:24px auto;padding:0 16px;">' + buildPrintableMarkup() + '<' + '/body><' + '/html>';
  downloadFile(docHtml, 'kostenschaetzung_druckansicht.html', 'text/html;charset=utf-8');
  showToast('Druckdatei heruntergeladen');
}

// ==================== TAB 4: HANDWERKER & ANFRAGEN ====================
function updateOwner(field, val) {
  state.owner[field] = val;
  if (state.activeTab === 'handwerker') renderTradeDetail();
  saveState();
}

function renderTradesTab() {
  document.getElementById('owner-name').value = state.owner.name || '';
  document.getElementById('owner-city').value = state.owner.city || '';
  document.getElementById('owner-phone').value = state.owner.phone || '';
  document.getElementById('owner-timeline').value = state.owner.timeline || 'Frühjahr 2027';

  const nav = document.getElementById('trade-nav');
  nav.innerHTML = TRADE_DEFINITIONS.map(td => {
    const active = td.id === state.activeTrade;
    const contactCount = getTradeContacts(td.id).length;
    const quoteCount = (state.quotes[td.id] || []).length;
    return `
      <button onclick="selectTrade('${td.id}')" class="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-all ${active ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'}">
        <span class="flex items-center gap-2 truncate"><span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${td.color}"></span><span class="truncate">${escHTML(td.shortName)}</span></span>
        <span class="text-[10px] opacity-75 shrink-0 font-mono-num">${contactCount} Betr. · ${quoteCount} Ang.</span>
      </button>
    `;
  }).join('');
  renderTradeDetail();
}

function selectTrade(id) {
  state.activeTrade = id;
  renderTradesTab();
  saveState();
}

function buildInquiryText(td) {
  const c = calculateCosts();
  const tr = c.trades.find(x => x.id === td.id);
  const posList = (tr ? tr.items.filter(i => i.enabled) : []).map(i => `- ${i.desc}`).join('\n');
  return `Sehr geehrte Damen und Herren,

für unseren geplanten altersgerechten Umbau / Sanierung in ${state.owner.city || 'Pfarrkirchen'} (Wohnküche & Nebenraum EG 40 m², Bad EG 8,2 m², Bad OG 4,7 m²) möchten wir gerne ein unverbindliches Angebot für das Gewerk "${td.name}" anfragen.

Geplanter Ausführungszeitraum: ${state.owner.timeline || 'Frühjahr 2027'}

Leistungsumfang laut unserer aktuellen Planung:
${posList || '- Gemäß Vor-Ort-Besichtigung'}

${td.requestNote ? 'Wichtiger Hinweis:\n' + td.requestNote + '\n' : ''}Wir freuen uns über eine kurze Rückmeldung zur Terminvereinbarung für eine Vor-Ort-Besichtigung.

Mit freundlichen Grüßen
${state.owner.name || '[Ihr Name]'}
${state.owner.phone ? 'Tel.: ' + state.owner.phone : ''}`;
}

function sanitizeTelHref(phone) {
  return 'tel:' + String(phone || '').replace(/[^+\d]/g, '');
}

function normalizeWebUrl(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(s)) return 'https://' + s;
  return '';
}

function renderTradeDetail() {
  const td = getTradeDef(state.activeTrade);
  const panel = document.getElementById('trade-detail-panel');
  const text = buildInquiryText(td);
  const contacts = getTradeContacts(td.id);
  const defaultIdsForTrade = new Set((getDefaultContacts()[td.id] || []).map(c => c.id));
  const hasHiddenInTrade = (state.hiddenContactIds || []).some(id => defaultIdsForTrade.has(id));
  const quotes = state.quotes[td.id] || [];
  const costs = calculateCosts();
  const tradeCalc = costs.trades.find(t => t.id === td.id);
  const planBudget = tradeCalc ? tradeCalc.totalBrutto : 0;

  panel.innerHTML = `
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="flex items-center gap-2">
            <h3 class="text-sm font-bold text-zinc-900">Regionale Handwerker – Pfarrkirchen &amp; Umgebung</h3>
            <span class="text-[11px] font-mono-num font-semibold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700">${contacts.length} Betriebe</span>
          </div>
          <p class="text-xs text-zinc-500">Fachbetriebe für <strong>${escHTML(td.name)}</strong> – direkt anrufen, anfragen oder ins Angebotsformular übernehmen.</p>
        </div>
        <div class="flex items-center gap-1.5">
          ${hasHiddenInTrade ? `<button onclick="restoreDefaultContacts('${td.id}')" class="px-2.5 py-1.5 rounded-xl border border-zinc-200 text-xs font-semibold text-zinc-600 hover:bg-zinc-50">Standardliste wiederherstellen</button>` : ''}
          <button onclick="toggleAddContactForm()" class="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800">+ Eigener Kontakt</button>
        </div>
      </div>

      <div id="add-contact-form" class="hidden bg-zinc-50 border border-zinc-200 rounded-xl p-3 space-y-2">
        <div class="text-xs font-semibold text-zinc-800">Neuen Handwerker für „${escHTML(td.shortName)}“ speichern</div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input id="nc-name" type="text" placeholder="Firma / Name *" class="px-2.5 py-2 rounded-xl border border-zinc-200 bg-white text-xs">
          <input id="nc-focus" type="text" placeholder="Schwerpunkt (z. B. Badsanierung)" class="px-2.5 py-2 rounded-xl border border-zinc-200 bg-white text-xs">
          <input id="nc-address" type="text" placeholder="Adresse / Ort (z. B. 84347 Pfarrkirchen)" class="px-2.5 py-2 rounded-xl border border-zinc-200 bg-white text-xs">
          <input id="nc-phone" type="tel" placeholder="Telefon (z. B. 08561 ...)" class="px-2.5 py-2 rounded-xl border border-zinc-200 bg-white text-xs">
          <input id="nc-email" type="email" placeholder="E-Mail (optional)" class="px-2.5 py-2 rounded-xl border border-zinc-200 bg-white text-xs">
          <input id="nc-web" type="url" placeholder="Website (optional)" class="px-2.5 py-2 rounded-xl border border-zinc-200 bg-white text-xs">
        </div>
        <div class="flex justify-end gap-1.5">
          <button onclick="toggleAddContactForm(false)" class="px-3 py-1.5 rounded-xl border border-zinc-200 bg-white text-xs font-semibold text-zinc-600 hover:bg-zinc-100">Abbrechen</button>
          <button onclick="addCustomContact('${td.id}')" class="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800">Kontakt speichern</button>
        </div>
      </div>

      ${contacts.length ? `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          ${contacts.map(c => {
            const isCustom = !defaultIdsForTrade.has(c.id);
            const webUrl = normalizeWebUrl(c.web);
            const webHost = webUrl ? webUrl.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/.*$/, '') : '';
            return `
              <div class="border border-zinc-200 rounded-xl p-3 bg-zinc-50/70 hover:bg-white transition-colors flex flex-col justify-between gap-2">
                <div class="space-y-1">
                  <div class="flex items-start justify-between gap-2">
                    <div class="font-semibold text-xs text-zinc-900 leading-snug">
                      ${escHTML(c.name)}
                      ${isCustom ? '<span class="ml-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">Eigener</span>' : ''}
                    </div>
                    <button onclick="removeTradeContact('${td.id}', '${escHTML(c.id)}')" title="${isCustom ? 'Kontakt löschen' : 'Kontakt ausblenden'}" class="text-zinc-400 hover:text-red-600 text-xs leading-none px-1 py-0.5 shrink-0">✕</button>
                  </div>
                  ${c.focus ? `<div class="text-[11px] text-zinc-600">${escHTML(c.focus)}</div>` : ''}
                  ${c.address ? `<div class="text-[11px] text-zinc-500">📍 ${escHTML(c.address)}</div>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-200/70">
                  ${c.phone ? `<a href="${escHTML(sanitizeTelHref(c.phone))}" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-zinc-200 text-[11px] font-mono-num font-medium text-zinc-800 hover:border-zinc-400">📞 ${escHTML(c.phone)}</a>` : ''}
                  ${c.mobile ? `<a href="${escHTML(sanitizeTelHref(c.mobile))}" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-zinc-200 text-[11px] font-mono-num font-medium text-zinc-800 hover:border-zinc-400">📱 ${escHTML(c.mobile)}</a>` : ''}
                  ${c.email ? `<button onclick="openContactEmail('${td.id}', '${escHTML(c.id)}')" title="${escHTML(c.email)}" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-zinc-200 text-[11px] font-medium text-zinc-800 hover:border-zinc-400">✉️ E-Mail</button>` : ''}
                  ${webUrl ? `<a href="${escHTML(webUrl)}" target="_blank" rel="noopener noreferrer" title="${escHTML(webUrl)}" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-zinc-200 text-[11px] font-medium text-zinc-700 hover:border-zinc-400">🌐 ${escHTML(webHost || 'Website')}</a>` : ''}
                  <button onclick="prefillQuoteFirm('${td.id}', '${escHTML(c.id)}')" class="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold hover:bg-zinc-800">+ Ins Angebot</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : '<div class="text-xs text-zinc-400">Keine Kontakte für dieses Gewerk eingeblendet.</div>'}
    </div>

    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-bold text-zinc-900">${escHTML(td.name)} – Vorgefertigte Anfrage</h3>
          <p class="text-xs text-zinc-500">Übernimmt automatisch alle aktivierten Positionen aus der Kostenschätzung.</p>
        </div>
        <div class="flex gap-1.5">
          <button onclick="copyInquiryText()" class="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800">Text kopieren</button>
          <button onclick="switchTab('kosten')" class="px-3 py-1.5 rounded-xl border border-zinc-200 text-xs font-semibold hover:bg-zinc-50">Zur Kostenschätzung</button>
        </div>
      </div>
      <textarea id="inquiry-textarea" rows="12" class="w-full p-3 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-mono-num leading-relaxed">${escHTML(text)}</textarea>
    </div>

    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-bold text-zinc-900">Eingeholte Angebote &amp; Vergleich (${escHTML(td.shortName)})</h3>
        <span class="text-xs font-mono-num px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-700 font-semibold">Planbudget: ${fmtEUR(planBudget)} brutto</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-5 gap-2">
        <input id="q-firm" type="text" placeholder="Firma / Handwerker" class="px-2.5 py-2 rounded-xl border border-zinc-200 text-xs">
        <input id="q-amount" type="number" step="50" placeholder="Angebot (€ brutto)" class="px-2.5 py-2 rounded-xl border border-zinc-200 text-xs font-mono-num">
        <input id="q-note" type="text" placeholder="Notiz / Verfügbarkeit" class="px-2.5 py-2 rounded-xl border border-zinc-200 text-xs">
        <select id="q-status" class="px-2.5 py-2 rounded-xl border border-zinc-200 bg-white text-xs font-medium">
          <option value="offen">Offen</option>
          <option value="beauftragt">Beauftragt</option>
          <option value="abgelehnt">Abgelehnt</option>
        </select>
        <button onclick="addQuote('${td.id}')" class="px-3 py-2 rounded-xl bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800">+ Angebot speichern</button>
      </div>
      ${quotes.length ? `
        <div class="divide-y divide-zinc-100 border border-zinc-100 rounded-xl">
          ${quotes.map(q => {
            const qStatus = q.status || 'offen';
            const diff = (Number(q.amount) || 0) - planBudget;
            const diffPct = planBudget > 0 ? Math.round((diff / planBudget) * 100) : 0;
            const diffSign = diff > 0 ? '+' : '';
            const diffClass = diff > 0 ? 'text-red-600 bg-red-50' : 'text-emerald-700 bg-emerald-50';
            const statusBg = qStatus === 'beauftragt' ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : (qStatus === 'abgelehnt' ? 'border-zinc-200 bg-zinc-100 text-zinc-500' : 'border-amber-200 bg-amber-50 text-amber-800');
            return `
            <div class="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${qStatus === 'abgelehnt' ? 'opacity-60' : ''}">
              <div class="min-w-[160px]">
                <div class="font-semibold text-zinc-900">${escHTML(q.firm)}</div>
                <div class="text-[11px] text-zinc-500">${escHTML(q.note || 'Keine Notiz')}</div>
              </div>
              <div class="flex flex-wrap items-center gap-2.5">
                <span class="font-mono-num font-bold text-zinc-900">${fmtEUR(q.amount)}</span>
                <span class="text-[10px] font-mono-num font-semibold px-2 py-0.5 rounded-md ${diffClass}" title="Abweichung zum Planbudget">
                  ${diffSign}${fmtEUR(diff)} (${diffSign}${diffPct}%)
                </span>
                <select onchange="updateQuoteStatus('${td.id}', '${q.id}', this.value)" class="px-2 py-1 rounded-lg border text-[11px] font-semibold ${statusBg}">
                  <option value="offen" ${qStatus === 'offen' ? 'selected' : ''}>Offen</option>
                  <option value="beauftragt" ${qStatus === 'beauftragt' ? 'selected' : ''}>Beauftragt</option>
                  <option value="abgelehnt" ${qStatus === 'abgelehnt' ? 'selected' : ''}>Abgelehnt</option>
                </select>
                <button onclick="deleteQuote('${td.id}', '${q.id}')" class="text-red-600 hover:underline text-[11px]">Löschen</button>
              </div>
            </div>
          `;
          }).join('')}
        </div>
      ` : '<div class="text-xs text-zinc-400">Noch keine Angebote für dieses Gewerk erfasst.</div>'}
    </div>
  `;
}

function copyInquiryText() {
  const ta = document.getElementById('inquiry-textarea');
  if (!ta) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(ta.value).then(() => {
      showToast('Anfragetext kopiert');
    }).catch(() => {
      ta.select();
      document.execCommand('copy');
      showToast('Anfragetext kopiert');
    });
  } else {
    ta.select();
    document.execCommand('copy');
    showToast('Anfragetext kopiert');
  }
}

function addQuote(tradeId) {
  const firm = document.getElementById('q-firm').value.trim();
  const amount = Number(document.getElementById('q-amount').value) || 0;
  const note = document.getElementById('q-note').value.trim();
  const statusEl = document.getElementById('q-status');
  const status = statusEl ? statusEl.value : 'offen';
  if (!firm) { showToast('Bitte Firmennamen eingeben.'); return; }
  state.quotes[tradeId] = state.quotes[tradeId] || [];
  state.quotes[tradeId].push({ id: 'q_' + Date.now(), firm, amount, note, status });
  renderTradesTab();
  saveState();
  showToast('Angebot gespeichert');
}

function updateQuoteStatus(tradeId, id, status) {
  const q = (state.quotes[tradeId] || []).find(x => x.id === id);
  if (q) q.status = status;
  renderTradesTab();
  saveState();
}

function deleteQuote(tradeId, id) {
  state.quotes[tradeId] = (state.quotes[tradeId] || []).filter(q => q.id !== id);
  renderTradesTab();
  saveState();
}

function toggleAddContactForm(forceState) {
  const form = document.getElementById('add-contact-form');
  if (!form) return;
  const shouldShow = typeof forceState === 'boolean' ? forceState : form.classList.contains('hidden');
  form.classList.toggle('hidden', !shouldShow);
  if (shouldShow) {
    const inp = document.getElementById('nc-name');
    if (inp) inp.focus();
  }
}

function addCustomContact(tradeId) {
  const name = (document.getElementById('nc-name')?.value || '').trim();
  const focus = (document.getElementById('nc-focus')?.value || '').trim();
  const address = (document.getElementById('nc-address')?.value || '').trim();
  const phone = (document.getElementById('nc-phone')?.value || '').trim();
  const email = (document.getElementById('nc-email')?.value || '').trim();
  const web = normalizeWebUrl(document.getElementById('nc-web')?.value || '');
  if (!name) {
    showToast('Bitte Firmennamen eingeben.');
    return;
  }
  state.customContacts = state.customContacts || {};
  state.customContacts[tradeId] = state.customContacts[tradeId] || [];
  state.customContacts[tradeId].push({
    id: 'cc_' + Date.now(),
    name,
    focus,
    address,
    phone,
    email,
    web
  });
  renderTradesTab();
  saveState();
  showToast('Handwerker gespeichert');
}

function removeTradeContact(tradeId, contactId) {
  const customList = (state.customContacts && state.customContacts[tradeId]) || [];
  if (customList.some(c => c.id === contactId)) {
    state.customContacts[tradeId] = customList.filter(c => c.id !== contactId);
  } else {
    state.hiddenContactIds = Array.isArray(state.hiddenContactIds) ? state.hiddenContactIds : [];
    if (!state.hiddenContactIds.includes(contactId)) {
      state.hiddenContactIds.push(contactId);
    }
  }
  renderTradesTab();
  saveState();
  showToast('Kontakt entfernt');
}

function restoreDefaultContacts(tradeId) {
  const defaultIds = new Set((getDefaultContacts()[tradeId] || []).map(c => c.id));
  state.hiddenContactIds = (state.hiddenContactIds || []).filter(id => !defaultIds.has(id));
  renderTradesTab();
  saveState();
  showToast('Standardkontakte wiederhergestellt');
}

function prefillQuoteFirm(tradeId, contactId) {
  const c = getTradeContacts(tradeId).find(x => x.id === contactId);
  if (!c) return;
  const firmEl = document.getElementById('q-firm');
  const amountEl = document.getElementById('q-amount');
  if (firmEl) firmEl.value = c.name;
  if (amountEl) {
    amountEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    amountEl.focus();
  }
  showToast('„' + c.name + '“ ins Angebotsformular übernommen');
}

function openContactEmail(tradeId, contactId) {
  const c = getTradeContacts(tradeId).find(x => x.id === contactId);
  if (!c || !c.email) return;
  const td = getTradeDef(tradeId);
  const ta = document.getElementById('inquiry-textarea');
  const body = ta ? ta.value : buildInquiryText(td);
  const subject = `Angebotsanfrage Sanierung (${td.shortName}) – ${state.owner.city || 'Pfarrkirchen'}`;
  const mailto = `mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.location.href = mailto;
}

// ==================== TAB 5: RISIKEN, AUSFÜHRUNG & MÄNGEL ====================
function renderRisksTab() {
  const rs = getRiskSummary();
  document.getElementById('risk-tab-sync-toggle').checked = state.useRiskBuffer;

  document.getElementById('risk-kpis').innerHTML = `
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">Offene Risiken</div>
      <div class="text-2xl font-bold font-mono-num text-zinc-900 mt-1">${rs.openCount} / ${rs.totalCount}</div>
    </div>
    <div class="bg-amber-50 border border-amber-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-amber-800 font-semibold">Gewichteter Risikopuffer</div>
      <div class="text-2xl font-bold font-mono-num text-amber-900 mt-1">${fmtEUR(rs.expectedRisk)}</div>
      <div class="text-[11px] text-amber-700 mt-0.5">Erwartungswert (Kosten × Wahrscheinlichkeit)</div>
    </div>
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-red-700 font-semibold">Maximal-Risiko (Worst Case)</div>
      <div class="text-2xl font-bold font-mono-num text-red-700 mt-1">${fmtEUR(rs.maxRisk)}</div>
    </div>
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">Abgehakte Checkpunkte</div>
      <div class="text-2xl font-bold font-mono-num text-emerald-700 mt-1">${Object.values(state.checkedItems).filter(Boolean).length}</div>
    </div>
  `;

  document.getElementById('risk-trade-nav').innerHTML = TRADE_DEFINITIONS.map(td => {
    const active = td.id === state.activeRiskTrade;
    const cnt = (state.risks || []).filter(r => r.trade === td.id && r.status !== 'erledigt' && r.status !== 'geklaert').length;
    return `
      <button onclick="selectRiskTrade('${td.id}')" class="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-all ${active ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'}">
        <span class="flex items-center gap-2"><span class="w-2.5 h-2.5 rounded-full" style="background:${td.color}"></span>${escHTML(td.shortName)}</span>
        <span class="text-[10px] opacity-75">${cnt} offen</span>
      </button>
    `;
  }).join('');

  const td = getTradeDef(state.activeRiskTrade);
  const tradeRisks = (state.risks || []).filter(r => r.trade === td.id);

  document.getElementById('risk-detail-panel').innerHTML = `
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-bold text-zinc-900">Kalkulatorische Risiken – ${escHTML(td.name)}</h3>
        <button onclick="toggleAddRiskForm()" class="px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold">+ Eigenes Risiko</button>
      </div>

      <div id="add-risk-form" class="hidden p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
        <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input id="new-risk-title" type="text" placeholder="Risiko-Titel (z. B. Asbest-Kleber unter Altfliesen)" class="sm:col-span-5 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs">
          <input id="new-risk-desc" type="text" placeholder="Kurzbeschreibung / Auswirkung" class="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs">
          <input id="new-risk-prob" type="number" min="0" max="100" step="5" value="30" placeholder="%" title="Wahrscheinlichkeit (%)" class="sm:col-span-1 px-2 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-mono-num">
          <input id="new-risk-cost" type="number" min="0" step="100" value="1000" placeholder="€" title="Kosten bei Eintritt (€)" class="sm:col-span-2 px-2 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-mono-num">
        </div>
        <div class="flex justify-end gap-1.5">
          <button onclick="toggleAddRiskForm(false)" class="px-2.5 py-1 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-600">Abbrechen</button>
          <button onclick="addCustomRisk('${td.id}')" class="px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold">Risiko speichern</button>
        </div>
      </div>

      ${tradeRisks.map(r => {
        const isDone = r.status === 'erledigt' || r.status === 'geklaert';
        return `
        <div class="p-3 rounded-xl border ${isDone ? 'border-emerald-200 bg-emerald-50/40 opacity-75' : 'border-zinc-200 bg-zinc-50/60'} space-y-2">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div class="text-xs font-bold text-zinc-900">${escHTML(r.title)}</div>
              <div class="text-[11px] text-zinc-600">${escHTML(r.desc)}</div>
            </div>
            <div class="flex items-center gap-2">
              <label class="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                <input type="checkbox" ${isDone ? 'checked' : ''} onchange="toggleRiskDone('${r.id}', this.checked)" class="w-4 h-4 accent-emerald-700 rounded">
                <span>${isDone ? 'Geklärt' : 'Offen'}</span>
              </label>
              ${r.custom ? `<button onclick="deleteCustomRisk('${r.id}')" class="px-1.5 py-0.5 rounded bg-red-50 text-red-600 text-[10px] font-bold hover:bg-red-100" title="Eigenes Risiko löschen">✕</button>` : ''}
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center pt-1">
            <div>
              <div class="flex justify-between text-[11px]"><span>Wahrscheinlichkeit</span><span class="font-mono-num font-semibold">${r.prob}%</span></div>
              <input type="range" min="0" max="100" step="5" value="${r.prob}" oninput="updateRisk('${r.id}', 'prob', Number(this.value))" class="w-full">
            </div>
            <div>
              <label class="block text-[10px] text-zinc-500">Kosten bei Eintritt (€)</label>
              <input type="number" step="100" value="${r.cost}" onchange="updateRisk('${r.id}', 'cost', Number(this.value))" class="w-full px-2 py-1 rounded-lg border border-zinc-200 bg-white text-xs font-mono-num font-semibold">
            </div>
            <div class="text-right">
              <div class="text-[10px] text-zinc-500">Erwartungswert</div>
              <div class="text-xs font-mono-num font-bold text-amber-800">${fmtEUR(isDone ? 0 : r.cost * r.prob / 100)}</div>
            </div>
          </div>
        </div>
      `;
      }).join('')}
    </div>

    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm space-y-2.5">
      <h3 class="text-sm font-bold text-zinc-900">Ausführungs-Checkliste (Vor-Ort-Kontrolle)</h3>
      ${td.checklist.map((item, idx) => {
        const key = `${td.id}_${idx}`;
        const chk = !!state.checkedItems[key];
        return `
          <label class="flex items-start gap-2.5 p-2 rounded-xl hover:bg-zinc-50 cursor-pointer">
            <input type="checkbox" ${chk ? 'checked' : ''} onchange="toggleCheckItem('${key}', this.checked)" class="w-4 h-4 mt-0.5 accent-emerald-700 rounded shrink-0">
            <span class="text-xs ${chk ? 'line-through text-zinc-400' : 'text-zinc-800'}">${escHTML(item)}</span>
          </label>
        `;
      }).join('')}
    </div>

    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm space-y-2.5">
      <h3 class="text-sm font-bold text-red-800">Typische Baumängel vermeiden</h3>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        ${td.defects.map(d => `
          <div class="p-3 rounded-xl bg-red-50/60 border border-red-100">
            <div class="text-xs font-bold text-red-900">${escHTML(d.title)}</div>
            <div class="text-[11px] text-red-800/80 mt-1">${escHTML(d.desc)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function selectRiskTrade(id) { state.activeRiskTrade = id; renderRisksTab(); saveState(); }
function toggleAddRiskForm(force) {
  const f = document.getElementById('add-risk-form');
  if (!f) return;
  if (typeof force === 'boolean') f.classList.toggle('hidden', !force);
  else f.classList.toggle('hidden');
}
function addCustomRisk(tradeId) {
  const title = (document.getElementById('new-risk-title').value || '').trim();
  const desc = (document.getElementById('new-risk-desc').value || '').trim();
  const prob = Math.max(0, Math.min(100, Number(document.getElementById('new-risk-prob').value) || 0));
  const cost = Math.max(0, Number(document.getElementById('new-risk-cost').value) || 0);
  if (!title) { showToast('Bitte einen Titel für das Risiko eingeben.'); return; }
  state.risks.push({
    id: 'rc_' + Date.now(),
    trade: tradeId,
    title,
    desc: desc || 'Individuell erfasstes Risiko',
    prob,
    cost,
    status: 'offen',
    custom: true
  });
  renderRisksTab();
  updateLiveCostDisplays();
  saveState();
  showToast('Eigenes Risiko hinzugefügt');
}
function deleteCustomRisk(id) {
  state.risks = state.risks.filter(x => x.id !== id);
  renderRisksTab();
  updateLiveCostDisplays();
  saveState();
}
function toggleRiskDone(id, done) {
  const r = state.risks.find(x => x.id === id);
  if (r) r.status = done ? 'geklaert' : 'offen';
  renderRisksTab(); updateLiveCostDisplays(); saveState();
}
function updateRisk(id, prop, val) {
  const r = state.risks.find(x => x.id === id);
  if (r) r[prop] = val;
  renderRisksTab(); updateLiveCostDisplays(); saveState();
}
function toggleCheckItem(key, val) { state.checkedItems[key] = val; renderRisksTab(); saveState(); }
function resetRisks() {
  state.risks = getDefaultRisks();
  state.checkedItems = {};
  renderRisksTab(); updateLiveCostDisplays(); saveState();
  showToast('Risiken & Checklisten zurückgesetzt');
}

// ==================== TAB 6: KOSTENNACHVERFOLGUNG ====================
function renderTrackingTab() {
  const c = calculateCosts();
  const subtotalBrutto = c.trades.reduce((s, t) => s + t.totalBrutto, 0);
  const bufferBrutto = state.useRiskBuffer ? c.riskSum.expectedRisk : (subtotalBrutto * (state.puffer / 100));
  const planTotal = subtotalBrutto + bufferBrutto;
  const paid = state.expenses.filter(e => e.status === 'bezahlt').reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const open = state.expenses.filter(e => e.status === 'offen').reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const ordered = state.expenses.filter(e => e.status === 'beauftragt').reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const committed = paid + open + ordered;
  const rest = planTotal - committed;

  document.getElementById('tracking-kpis').innerHTML = `
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">Planbudget inkl. Puffer</div>
      <div class="text-xl font-bold font-mono-num text-zinc-900 mt-1">${fmtEUR(planTotal)}</div>
      <div class="text-[10px] text-zinc-400 mt-0.5">davon Puffer: ${fmtEUR(bufferBrutto)}</div>
    </div>
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">Bereits bezahlt</div>
      <div class="text-xl font-bold font-mono-num text-emerald-700 mt-1">${fmtEUR(paid)}</div>
    </div>
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-amber-700 font-semibold">Offen</div>
      <div class="text-xl font-bold font-mono-num text-amber-700 mt-1">${fmtEUR(open)}</div>
    </div>
    <div class="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-sky-700 font-semibold">Beauftragt</div>
      <div class="text-xl font-bold font-mono-num text-sky-700 mt-1">${fmtEUR(ordered)}</div>
    </div>
    <div class="bg-zinc-900 text-white rounded-2xl p-4 shadow-sm">
      <div class="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">Restbudget</div>
      <div class="text-xl font-bold font-mono-num mt-1 ${rest < 0 ? 'text-red-400' : 'text-white'}">${fmtEUR(rest)}</div>
    </div>
  `;

  // Populate dropdowns
  const trSel = document.getElementById('tr-trade');
  const fltSel = document.getElementById('tr-filter-trade');
  if (trSel && !trSel.options.length) {
    trSel.innerHTML = TRADE_DEFINITIONS.map(t => `<option value="${t.id}">${escHTML(t.shortName)}</option>`).join('');
  }
  if (fltSel && !fltSel.options.length) {
    fltSel.innerHTML = `<option value="alle">Alle Gewerke</option>` + TRADE_DEFINITIONS.map(t => `<option value="${t.id}">${escHTML(t.shortName)}</option>`).join('');
  }
  const dateInp = document.getElementById('tr-date');
  if (dateInp && !dateInp.value) dateInp.value = new Date().toISOString().slice(0, 10);

  // Bars
  document.getElementById('tracking-trade-bars').innerHTML = c.trades.map(tr => {
    const spent = state.expenses.filter(e => e.trade === tr.id).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const pct = tr.totalBrutto > 0 ? Math.min(100, Math.round((spent / tr.totalBrutto) * 100)) : 0;
    const over = spent > tr.totalBrutto;
    return `
      <div>
        <div class="flex justify-between text-xs mb-1">
          <span class="font-semibold text-zinc-800">${escHTML(tr.name)}</span>
          <span class="font-mono-num ${over ? 'text-red-600 font-bold' : 'text-zinc-600'}">${fmtEUR(spent)} / ${fmtEUR(tr.totalBrutto)} (${pct}%)</span>
        </div>
        <div class="h-2.5 w-full bg-zinc-100 rounded-full overflow-hidden">
          <div class="h-full rounded-full transition-all" style="width:${pct}%;background:${over ? '#dc2626' : tr.color}"></div>
        </div>
      </div>
    `;
  }).join('');

  // List
  const filtered = state.expenses.filter(e => {
    if (state.trackingFilter.trade !== 'alle' && e.trade !== state.trackingFilter.trade) return false;
    if (state.trackingFilter.status !== 'alle' && e.status !== state.trackingFilter.status) return false;
    return true;
  });

  const tbody = document.getElementById('tracking-table-body');
  tbody.innerHTML = filtered.length ? filtered.map(e => `
    <tr>
      <td class="py-2.5 px-4 font-mono-num text-zinc-600">${escHTML(e.date)}</td>
      <td class="py-2.5 px-3 font-medium">${escHTML(getTradeDef(e.trade).shortName)}</td>
      <td class="py-2.5 px-3"><span class="font-semibold text-zinc-900">${escHTML(e.vendor)}</span> – ${escHTML(e.desc)}</td>
      <td class="py-2.5 px-3">
        <select onchange="updateExpenseStatus('${e.id}', this.value)" class="px-2 py-1 rounded-lg border border-zinc-200 bg-white text-[11px] font-semibold">
          <option value="bezahlt" ${e.status === 'bezahlt' ? 'selected' : ''}>Bezahlt</option>
          <option value="offen" ${e.status === 'offen' ? 'selected' : ''}>Offen</option>
          <option value="beauftragt" ${e.status === 'beauftragt' ? 'selected' : ''}>Beauftragt</option>
        </select>
      </td>
      <td class="py-2.5 px-3 text-right font-mono-num font-bold">${fmtEUR(e.amount)}</td>
      <td class="py-2.5 px-4 text-right"><button onclick="deleteExpense('${e.id}')" class="text-red-600 hover:underline">Löschen</button></td>
    </tr>
  `).join('') : `<tr><td colspan="6" class="py-6 text-center text-zinc-400">Noch keine Rechnungen oder Materialkäufe erfasst.</td></tr>`;
}

function addExpense() {
  const date = document.getElementById('tr-date').value || new Date().toISOString().slice(0, 10);
  const trade = document.getElementById('tr-trade').value;
  const vendor = document.getElementById('tr-vendor').value.trim();
  const desc = document.getElementById('tr-desc').value.trim();
  const amount = Number(document.getElementById('tr-amount').value) || 0;
  const status = document.getElementById('tr-status').value;
  if (!vendor || amount <= 0) { showToast('Bitte Firma und Betrag > 0 eingeben.'); return; }
  state.expenses.unshift({ id: 'exp_' + Date.now(), date, trade, vendor, desc, amount, status });
  document.getElementById('tr-vendor').value = '';
  document.getElementById('tr-desc').value = '';
  document.getElementById('tr-amount').value = '';
  renderTrackingTab();
  saveState();
  showToast('Ausgabe gespeichert');
}

function updateExpenseStatus(id, status) {
  const e = state.expenses.find(x => x.id === id);
  if (e) e.status = status;
  renderTrackingTab(); saveState();
}

function deleteExpense(id) {
  state.expenses = state.expenses.filter(x => x.id !== id);
  renderTrackingTab(); saveState();
}

function setTrackingFilter(key, val) {
  state.trackingFilter[key] = val;
  renderTrackingTab();
}

