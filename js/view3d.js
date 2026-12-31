// ==================== 3D VIEW (THREE.JS HIGH DETAIL) ====================
let scene3D, camera3D, renderer3D, anim3DId;
let orbitTheta = 0.68, orbitPhi = 0.92, orbitRadius = 7.2;
let orbitTarget = new THREE.Vector3(0, 0.85, 0);
let texCache = {};
let wallGroups3D = null;
let sunSceneRefs = null;
let sunPlaying = false;
let phasePlaying = false;
let phasePlayAcc = 0;
let lastAnimTime3D = 0;
let avatarsGroup3D = null;
let avatarRoots3D = [];
let avatarAnimators3D = [];
let activeCamPreset3D = 'iso';

function getActive3DPhase() {
  const list = (typeof BUILD_PHASES_3D !== 'undefined' && Array.isArray(BUILD_PHASES_3D)) ? BUILD_PHASES_3D : [];
  if (!list.length) return { id: 'fertig', idx: 8, short: '8. Endzustand (Fertig)', title: 'Endzustand', color: '#18181b', ganttRef: 'Gantt Phase 14' };
  const id = state && state.phase3d ? state.phase3d : 'fertig';
  return list.find(p => p.id === id) || list[list.length - 1];
}

function set3DPhase(idOrIdx, fromAutoplay) {
  const list = (typeof BUILD_PHASES_3D !== 'undefined' && Array.isArray(BUILD_PHASES_3D)) ? BUILD_PHASES_3D : [];
  if (!list.length) return;
  if (!fromAutoplay) phasePlaying = false;
  let target = null;
  if (typeof idOrIdx === 'number') {
    const clamped = Math.max(0, Math.min(list.length - 1, Math.round(idOrIdx)));
    target = list[clamped];
  } else {
    target = list.find(p => p.id === idOrIdx) || list[list.length - 1];
  }
  state.phase3d = target.id;
  sync3DControlButtons();
  sync3DPhaseUI();
  build3DScene();
  if (!fromAutoplay) saveState();
}

function step3DPhase(delta) {
  const cur = getActive3DPhase();
  set3DPhase(cur.idx + delta);
}

function togglePhasePlay() {
  const list = (typeof BUILD_PHASES_3D !== 'undefined' && Array.isArray(BUILD_PHASES_3D)) ? BUILD_PHASES_3D : [];
  if (!list.length) return;
  phasePlaying = !phasePlaying;
  phasePlayAcc = 0;
  if (phasePlaying) {
    const cur = getActive3DPhase();
    if (cur.idx >= list.length - 1) {
      set3DPhase(0, true);
    }
  }
  sync3DPhaseUI();
  if (!phasePlaying) saveState();
}

function sync3DPhaseUI() {
  const p = getActive3DPhase();
  const isFinished = p.id === 'fertig';
  const sel = document.getElementById('phase3d-select');
  if (sel) sel.value = p.id;
  const slider = document.getElementById('phase3d-slider');
  if (slider) slider.value = String(p.idx);
  const pill = document.getElementById('phase3d-step-pill');
  if (pill) pill.textContent = `${p.idx} / 8`;
  const doneBtn = document.getElementById('phase3d-done-btn');
  if (doneBtn) {
    doneBtn.className = isFinished
      ? 'px-2 py-1 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold'
      : 'px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold';
  }
  const playBtn = document.getElementById('phase3d-play-btn');
  if (playBtn) {
    playBtn.textContent = phasePlaying ? '⏸ Stopp' : '▶ Bauablauf';
    playBtn.className = phasePlaying
      ? 'px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap shrink-0'
      : 'px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0';
  }
  const hud = document.getElementById('phase3d-hud-badge');
  if (hud) {
    hud.classList.toggle('hidden', isFinished);
    const dot = document.getElementById('phase3d-hud-dot');
    const ttl = document.getElementById('phase3d-hud-title');
    const ref = document.getElementById('phase3d-hud-ref');
    if (dot) dot.style.background = p.color || '#d97706';
    if (ttl) ttl.textContent = p.title;
    if (ref) ref.textContent = p.ganttRef + ' • ohne Avatare';
  }

  // Avatare-Checkbox nur im Endzustand sinnvoll
  const avChk = document.getElementById('toggle-avatars-3d');
  if (avChk) {
    avChk.disabled = !isFinished;
    if (avChk.parentElement) {
      avChk.parentElement.classList.toggle('opacity-45', !isFinished);
      avChk.parentElement.title = isFinished
        ? 'Animierte Personen im Raum ein- oder ausblenden'
        : 'In den Bauphasen werden keine Avatare angezeigt';
    }
  }

  // Unterer 3D-Steckbrief: zeigt in Bauphasen die fachlichen Arbeiten der aktiven Phase, im Endzustand den Varianten-Steckbrief
  const eb3 = document.getElementById('variant-bullets-eyebrow-3d');
  const t3 = document.getElementById('variant-bullets-title-3d');
  const l3 = document.getElementById('variant-bullets-list-3d');
  if (eb3 && t3 && l3) {
    const v = typeof getActiveVariant === 'function' ? getActiveVariant() : null;
    if (!isFinished && typeof p.getBullets === 'function') {
      const pBullets = p.getBullets(state.activeRoom, v) || [];
      eb3.textContent = `Bauphase ${p.idx}/8 • ${p.ganttRef}`;
      eb3.className = 'text-[10px] font-bold uppercase tracking-wider text-amber-700';
      t3.textContent = p.short;
      l3.innerHTML = pBullets.map(b => `<li class="flex items-start gap-1.5 bg-amber-50/70 border border-amber-200/70 rounded-xl p-2"><span class="text-amber-700 font-bold shrink-0">▸</span><span>${escHTML(b)}</span></li>`).join('');
    } else if (v) {
      const bullets = (Array.isArray(v.bullets) && v.bullets.length)
        ? v.bullets
        : ['Individuell angepasste Raumvariante – Maße, Durchgänge und Anschlüsse können frei im 2D-Grundriss bearbeitet werden.'];
      eb3.textContent = 'Planungs-Steckbrief';
      eb3.className = 'text-[10px] font-bold uppercase tracking-wider text-emerald-800';
      t3.textContent = v.name;
      l3.innerHTML = bullets.map(b => `<li class="flex items-start gap-1.5 bg-zinc-50 border border-zinc-100 rounded-xl p-2"><span class="text-emerald-700 font-bold shrink-0">✓</span><span>${escHTML(b)}</span></li>`).join('');
    }
  }
}

function fmtSunTime(hour) {
  const hNorm = ((Number(hour) || 0) % 24 + 24) % 24;
  const hh = Math.floor(hNorm);
  const mm = Math.round((hNorm - hh) * 60) % 60;
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}

// Astronomisch korrekter Sonnenstand für Pfarrkirchen (48,4° N)
// Ausrichtung laut Benutzer-Vorgabe:
// - Wohnküche EG: oberes Fenster (-Z) = Süden, rechte 3 Fenster (+X) = Westen, unten (+Z) = Norden, links (-X) = Osten
// - Bad EG: oberes Fenster (-Z) = Norden, rechts (+X) = Osten, unten (+Z) = Süden, links (-X) = Westen
// - Bad OG: linkes Fenster (-X) = Norden, oben/WC (-Z) = Osten, unten/Waschtisch (+Z) = Westen, rechts/Tür (+X) = Süden
function computeSunState(hour, roomId, season) {
  const lat = 48.4 * Math.PI / 180;
  const declDeg = season === 'summer' ? 23.4 : (season === 'winter' ? -23.4 : 11.0);
  const decl = declDeg * Math.PI / 180;
  const H = (hour - 12.5) * (Math.PI / 12);

  // Einheitsvektor in (East, Up, South)
  const up = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H);
  const east = -Math.cos(decl) * Math.sin(H);
  const south = Math.sin(lat) * Math.cos(decl) * Math.cos(H) - Math.cos(lat) * Math.sin(decl);

  const altRad = Math.asin(Math.max(-1, Math.min(1, up)));
  const altDeg = altRad * 180 / Math.PI;
  // Azimut: 0°=N, 90°=O, 180°=S, 270°=W
  let azDeg = (Math.atan2(east, -south) * 180 / Math.PI + 360) % 360;
  const dirs = ['Nord', 'Nordost', 'Ost', 'Südost', 'Süd', 'Südwest', 'West', 'Nordwest'];
  const compassLabel = dirs[Math.round(azDeg / 45) % 8];

  // Mapping auf 3D-Szene (X = rechts, Y = oben, Z = unten)
  const isKueche = roomId === 'kueche';
  const isBadOg = roomId === 'bad_og';
  const sceneDir = isKueche
    ? { x: -east, y: up, z: -south }  // Oben (-Z) = Süd, Rechts (+X) = West
    : (isBadOg
      ? { x: south, y: up, z: -east } // Links (-X, Fenster) = Nord, Oben (-Z) = Ost, Unten (+Z) = West, Rechts (+X) = Süd
      : { x: east, y: up, z: south }); // Bad EG: Oben (-Z, Fenster) = Nord, Rechts (+X) = Ost

  // Licht-Übergang (Nacht < -5°, Goldene Stunde -5°..15°, Tag > 15°)
  const dayFactor = Math.max(0, Math.min(1, (altDeg + 5) / 22));
  const nightFactor = 1 - Math.max(0, Math.min(1, (altDeg + 2) / 14));
  const goldenFactor = altDeg > -5 && altDeg < 22 ? Math.sin(((altDeg + 5) / 27) * Math.PI) : 0;

  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpHex = (c1, c2, t) => {
    const p = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const a = p(c1), b = p(c2);
    const r = Math.round(lerp(a[0], b[0], t));
    const g = Math.round(lerp(a[1], b[1], t));
    const bl = Math.round(lerp(a[2], b[2], t));
    return '#' + [r, g, bl].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
  };

  // Himmel: Nacht #0f172a → Dämmerung #5a6d87 → Tag mittelhelles Blau-Grau #9fb2c7
  let skyColor;
  if (dayFactor < 0.45) {
    skyColor = lerpHex('#0f172a', '#5a6d87', dayFactor / 0.45);
  } else {
    skyColor = lerpHex('#5a6d87', '#9fb2c7', (dayFactor - 0.45) / 0.55);
  }
  if (goldenFactor > 0.25 && dayFactor > 0.15 && dayFactor < 0.85) {
    skyColor = lerpHex(skyColor, '#b59e96', goldenFactor * 0.28);
  }

  // Sonnenfarbe: Goldorange bei niedrigem Stand → warmes Tageslicht am Mittag → kühles Mondlicht nachts
  let sunColor;
  if (altDeg <= -2) {
    sunColor = '#93c5fd';
  } else if (altDeg < 18) {
    sunColor = lerpHex('#ff9447', '#fff4dc', (altDeg + 2) / 20);
  } else {
    sunColor = '#fffbf0';
  }

  const sunIntensity = altDeg <= -2
    ? 0.16
    : lerp(0.45, 1.55, Math.min(1, (altDeg + 2) / 38));

  const hemiSky = lerpHex('#334155', '#e2e8f0', dayFactor);
  const hemiGround = lerpHex('#0f172a', '#c7c2bc', dayFactor);
  // In den Bädern (nur je 1 Nordfenster) dezenteres Raum-Streulicht als in der 5-Fenster-Wohnküche
  const hemiIntensity = isKueche ? lerp(0.18, 0.40, dayFactor) : lerp(0.15, 0.28, dayFactor);
  const fillColor = lerpHex('#1e3a8a', '#dbeafe', dayFactor);
  // Kein unbeschattetes Zusatz-Richtungslicht von oben (damit kein Licht durch die Decke fällt)
  const fillIntensity = 0;

  const orientText = isKueche
    ? 'Küche: Oben = Süd • Rechts = West'
    : (isBadOg ? 'Bad OG: Fenster links = Nord • Oben = Ost' : 'Bad EG: Oben = Nord • Rechts = Ost');

  return {
    altDeg, azDeg, compassLabel, sceneDir,
    isNight: altDeg < 2,
    dayFactor, nightFactor, goldenFactor,
    skyColor, sunColor, sunIntensity,
    hemiSky, hemiGround, hemiIntensity,
    fillColor, fillIntensity,
    orientText
  };
}

function getCompassTex(letter, highlight) {
  return makeCanvasTex('compass_' + letter + (highlight ? '_hi' : ''), (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = highlight ? 'rgba(217, 119, 6, 0.90)' : 'rgba(24, 24, 27, 0.72)';
    g.beginPath();
    g.arc(W / 2, H / 2, W * 0.44, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 18;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = 'bold 250px Inter, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(letter, W / 2, H / 2 + 14);
  }, 1, 1);
}

// Pointer / Touch Pinch & Pan state
const activePointers3D = new Map();
let lastPinchDist3D = null;
let lastPinchMid3D = null;
let lastSinglePos3D = null;
let lastTapTime3D = 0;

function makeCanvasTex(key, drawFn, repeatX = 1, repeatY = 1) {
  if (texCache[key]) {
    const t = texCache[key].clone();
    t.needsUpdate = true;
    t.repeat.set(repeatX, repeatY);
    return t;
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  drawFn(g, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.encoding = THREE.sRGBEncoding;
  texCache[key] = tex;
  return tex;
}

function getOakTex(rx = 2, ry = 4) {
  return makeCanvasTex('oak', (g, W, H) => {
    g.fillStyle = '#c49a6c';
    g.fillRect(0, 0, W, H);
    const planks = 6;
    const pw = W / planks;
    for (let i = 0; i < planks; i++) {
      const shade = (i % 3 - 1) * 9;
      g.fillStyle = `rgb(${196 + shade}, ${154 + shade}, ${108 + shade})`;
      g.fillRect(i * pw, 0, pw - 2, H);
      g.strokeStyle = 'rgba(92, 60, 28, 0.16)';
      g.lineWidth = 1.5;
      for (let k = 0; k < 14; k++) {
        g.beginPath();
        const x0 = i * pw + ((i * 53 + k * 37) % Math.max(1, Math.floor(pw)));
        g.moveTo(x0, 0);
        g.bezierCurveTo(x0 + 4, H * 0.3, x0 - 4, H * 0.7, x0 + 2, H);
        g.stroke();
      }
      g.fillStyle = 'rgba(70, 45, 20, 0.36)';
      g.fillRect((i + 1) * pw - 2, 0, 2, H);
      const jointY = ((i * 173 + 60) % (H - 80)) + 40;
      g.fillRect(i * pw, jointY, pw, 2);
    }
  }, rx, ry);
}

function getTileTex(rx = 3, ry = 3, warm = false) {
  return makeCanvasTex(warm ? 'tile_warm' : 'tile_cool', (g, W, H) => {
    g.fillStyle = warm ? '#e7e2d8' : '#e4e7eb';
    g.fillRect(0, 0, W, H);
    const n = 2;
    const s = W / n;
    for (let x = 0; x < n; x++) {
      for (let y = 0; y < n; y++) {
        const d = ((x + y) % 2) * 5;
        g.fillStyle = warm
          ? `rgb(${232 - d},${226 - d},${216 - d})`
          : `rgb(${228 - d},${232 - d},${236 - d})`;
        g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
      }
    }
    g.strokeStyle = warm ? '#cfc8bc' : '#cbd5e1';
    g.lineWidth = 4;
    for (let i = 0; i <= n; i++) {
      g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, H); g.stroke();
      g.beginPath(); g.moveTo(0, i * s); g.lineTo(W, i * s); g.stroke();
    }
  }, rx, ry);
}

function getPlasterTex() {
  return makeCanvasTex('plaster', (g, W, H) => {
    g.fillStyle = '#f6f5f2';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4200; i++) {
      const v = 232 + ((i * 19) % 18);
      g.fillStyle = `rgba(${v},${v - 1},${v - 3},0.35)`;
      g.fillRect((i * 137) % W, (i * 251) % H, 2, 2);
    }
  }, 3, 2);
}

// ==================== PROZEDURALE BAUSTELLEN-TEXTUREN (BAUPHASEN 0–7) ====================
function getBrickWallTex(rx = 2.5, ry = 2) {
  return makeCanvasTex('con_brick', (g, W, H) => {
    g.fillStyle = '#b9b2a8'; // Mörtelfugen
    g.fillRect(0, 0, W, H);
    const rows = 12, cols = 6;
    const bh = H / rows, bw = W / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const seed = (r * 31 + c * 17 + 100) % 23;
        const cr = 166 + (seed % 26) - 10;
        const cg = 92 + (seed % 18) - 8;
        const cb = 70 + (seed % 14) - 6;
        g.fillStyle = `rgb(${cr},${cg},${cb})`;
        g.fillRect(c * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
        // Abgeklopfte Putzreste auf einzelnen Ziegeln
        if ((r * 7 + c * 13) % 5 === 0) {
          g.fillStyle = 'rgba(222,216,204,0.45)';
          g.fillRect(c * bw + off + 6, r * bh + 6, bw * 0.55, bh * 0.5);
        }
      }
    }
  }, rx, ry);
}

function getRawPlasterTex(rx = 3, ry = 2) {
  return makeCanvasTex('con_raw_plaster', (g, W, H) => {
    g.fillStyle = '#dfd9ce';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 6500; i++) {
      const v = 198 + ((i * 23) % 34);
      g.fillStyle = `rgba(${v},${v - 5},${v - 13},0.42)`;
      g.fillRect((i * 151) % W, (i * 263) % H, 3, 2);
    }
    // Leichte Kellen-Züge
    g.strokeStyle = 'rgba(155,146,132,0.18)';
    g.lineWidth = 5;
    for (let k = 0; k < 14; k++) {
      g.beginPath();
      g.arc((k * 97) % W, (k * 139) % H, 45 + (k % 3) * 20, 0.2, 1.5);
      g.stroke();
    }
  }, rx, ry);
}

function getOldTileTex(rx = 4, ry = 4) {
  return makeCanvasTex('con_old_tile', (g, W, H) => {
    g.fillStyle = '#8b8a78'; // Alte dunkle Fugen
    g.fillRect(0, 0, W, H);
    const n = 4, s = W / n;
    for (let x = 0; x < n; x++) {
      for (let y = 0; y < n; y++) {
        const d = ((x * 5 + y * 7) % 4) * 4;
        g.fillStyle = `rgb(${198 - d},${196 - d},${168 - d})`; // 70er-Jahre Oliv-Beige
        g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.fillRect(x * s + 6, y * s + 6, s - 16, 4);
      }
    }
  }, rx, ry);
}

function getOldFloorTex(rx = 3, ry = 5) {
  return makeCanvasTex('con_old_pvc', (g, W, H) => {
    g.fillStyle = '#c8beaa';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 3600; i++) {
      const dark = i % 3 === 0;
      g.fillStyle = dark ? 'rgba(130,118,98,0.28)' : 'rgba(230,222,206,0.32)';
      g.fillRect((i * 113) % W, (i * 197) % H, 5, 3);
    }
    g.strokeStyle = 'rgba(110,100,84,0.26)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, W - 2, H - 2);
  }, rx, ry);
}

function getGravelTex(rx = 3, ry = 4) {
  return makeCanvasTex('con_gravel', (g, W, H) => {
    g.fillStyle = '#73716c';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2200; i++) {
      const v = 90 + ((i * 29) % 72);
      g.fillStyle = `rgb(${v},${v - 2},${v - 5})`;
      const r = 3 + (i % 6);
      g.beginPath();
      g.arc((i * 97) % W, (i * 173) % H, r, 0, Math.PI * 2);
      g.fill();
    }
  }, rx, ry);
}

function getRawConcreteTex(rx = 2, ry = 3) {
  return makeCanvasTex('con_concrete', (g, W, H) => {
    g.fillStyle = '#9ea3a8';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 5000; i++) {
      const v = 132 + ((i * 17) % 44);
      g.fillStyle = `rgba(${v},${v + 1},${v + 3},0.35)`;
      g.fillRect((i * 139) % W, (i * 227) % H, 3, 3);
    }
  }, rx, ry);
}

function getBitumenTex(rx = 2, ry = 4) {
  return makeCanvasTex('con_bitumen', (g, W, H) => {
    g.fillStyle = '#1f2226';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2400; i++) {
      const v = 26 + ((i * 13) % 24);
      g.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
      g.fillRect((i * 107) % W, (i * 211) % H, 3, 3);
    }
    // Bahnen-Überlappungen (Schweißnähte)
    g.fillStyle = '#111316';
    g.fillRect(0, H * 0.49, W, 10);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(0, H * 0.49 - 2, W, 2);
  }, rx, ry);
}

function getGkbiTex(rx = 2, ry = 2) {
  return makeCanvasTex('con_gkbi', (g, W, H) => {
    g.fillStyle = '#89b497'; // Typisches Imprägnier-Grün (GKBI)
    g.fillRect(0, 0, W, H);
    // Vertikale & horizontale weiße Spachtelfugen
    g.fillStyle = '#e7e5df';
    g.fillRect(W * 0.48, 0, 22, H);
    g.fillRect(0, H * 0.56, W, 16);
    // Verspachtelte Schraubenpunkte
    for (let y = 26; y < H; y += 54) {
      [W * 0.24, W * 0.74].forEach(x => {
        g.beginPath();
        g.arc(x, y, 7, 0, Math.PI * 2);
        g.fill();
      });
    }
  }, rx, ry);
}

function getOsbTex(rx = 2, ry = 3) {
  return makeCanvasTex('con_osb', (g, W, H) => {
    g.fillStyle = '#c89e64';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) {
      const shade = ((i * 23) % 46) - 23;
      g.fillStyle = `rgb(${198 + shade},${154 + shade},${96 + Math.round(shade * 0.7)})`;
      g.save();
      g.translate((i * 127) % W, (i * 193) % H);
      g.rotate(((i * 37) % 180) * Math.PI / 180);
      g.fillRect(-14, -4, 28, 8);
      g.restore();
    }
    g.strokeStyle = 'rgba(110,76,34,0.38)';
    g.lineWidth = 3;
    g.strokeRect(2, 2, W - 4, H - 4);
  }, rx, ry);
}

function getWaterproofTex(rx = 2.5, ry = 2.5) {
  return makeCanvasTex('con_waterproof', (g, W, H) => {
    g.fillStyle = '#3896a8'; // DIN-18534 Kontrast-Türkisblau
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2400; i++) {
      const alt = i % 2 === 0;
      g.fillStyle = alt ? 'rgba(92,188,204,0.22)' : 'rgba(32,110,128,0.22)';
      g.fillRect((i * 101) % W, (i * 181) % H, 14, 5);
    }
  }, rx, ry);
}

function getFbhGridTex(rx = 3, ry = 4) {
  return makeCanvasTex('con_fbh_grid', (g, W, H) => {
    g.fillStyle = '#b4b9c2'; // Tacker-/Noppenplatte
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#64748b';
    g.lineWidth = 2;
    const step = W / 8;
    for (let i = 0; i <= 8; i++) {
      g.beginPath(); g.moveTo(i * step, 0); g.lineTo(i * step, H); g.stroke();
      g.beginPath(); g.moveTo(0, i * step); g.lineTo(W, i * step); g.stroke();
    }
    // Kleine Noppen-Punkte
    g.fillStyle = '#8b93a0';
    for (let x = step / 2; x < W; x += step) {
      for (let y = step / 2; y < H; y += step) {
        g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
      }
    }
  }, rx, ry);
}

function getInsulationTex(rx = 2.5, ry = 3.5) {
  return makeCanvasTex('con_insul', (g, W, H) => {
    g.fillStyle = '#cfd9d4'; // GEG XPS/EPS Dämmplatten
    g.fillRect(0, 0, W, H);
    const cols = 2, rows = 4;
    const cw = W / cols, rh2 = H / rows;
    g.strokeStyle = '#9aa8a2';
    g.lineWidth = 4;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        g.strokeRect(c * cw + off, r * rh2, cw, rh2);
      }
    }
  }, rx, ry);
}

function getFabricTex(key = 'fabric_warm', baseHex = '#a8a29e', rx = 4, ry = 4) {
  return makeCanvasTex(key, (g, W, H) => {
    g.fillStyle = baseHex;
    g.fillRect(0, 0, W, H);
    // Fine woven cross-hatch pattern (Webstoff)
    const step = 8;
    for (let y = 0; y < H; y += step) {
      g.fillStyle = (y / step) % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
      g.fillRect(0, y, W, 3);
    }
    for (let x = 0; x < W; x += step) {
      g.fillStyle = (x / step) % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
      g.fillRect(x, 0, 3, H);
    }
    for (let y = 0; y < H; y += step * 2) {
      for (let x = 0; x < W; x += step * 2) {
        g.fillStyle = 'rgba(255,255,255,0.07)';
        g.fillRect(x + 2, y + 2, 4, 4);
      }
    }
  }, rx, ry);
}

function initOrUpdate3D() {
  const container = document.getElementById('three-container');
  if (!container || typeof THREE === 'undefined') return;

  if (!renderer3D) {
    renderer3D = new THREE.WebGLRenderer({ antialias: true });
    renderer3D.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer3D.shadowMap.enabled = true;
    renderer3D.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer3D.toneMapping = THREE.ACESFilmicToneMapping;
    renderer3D.toneMappingExposure = 1.06;
    renderer3D.outputEncoding = THREE.sRGBEncoding;
    container.innerHTML = '';
    container.appendChild(renderer3D.domElement);

    camera3D = new THREE.PerspectiveCamera(44, container.clientWidth / container.clientHeight, 0.2, 48);

    const dom = renderer3D.domElement;
    dom.style.touchAction = 'none';

    dom.addEventListener('pointerdown', (e) => {
      dom.setPointerCapture(e.pointerId);
      activePointers3D.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers3D.size === 1) {
        const nowTap = Date.now();
        if (nowTap - lastTapTime3D < 320 && e.pointerType !== 'mouse') {
          set3DCamera('iso');
          showToast('Kamera zentriert');
          lastTapTime3D = 0;
        } else {
          lastTapTime3D = nowTap;
        }
        lastSinglePos3D = { x: e.clientX, y: e.clientY };
        lastPinchDist3D = null;
        lastPinchMid3D = null;
      } else if (activePointers3D.size === 2) {
        const pts = Array.from(activePointers3D.values());
        lastPinchDist3D = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        lastPinchMid3D = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        lastSinglePos3D = null;
      }
    });

    dom.addEventListener('dblclick', () => {
      set3DCamera('iso');
    });

    dom.addEventListener('pointermove', (e) => {
      if (!activePointers3D.has(e.pointerId)) return;
      activePointers3D.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers3D.size === 1 && lastSinglePos3D) {
        const dx = e.clientX - lastSinglePos3D.x;
        const dy = e.clientY - lastSinglePos3D.y;
        lastSinglePos3D = { x: e.clientX, y: e.clientY };
        orbitTheta -= dx * 0.0075;
        orbitPhi = Math.max(0.16, Math.min(1.48, orbitPhi - dy * 0.0075));
        update3DCameraPos();
      } else if (activePointers3D.size >= 2) {
        const pts = Array.from(activePointers3D.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        if (lastPinchDist3D !== null && dist > 0) {
          const delta = lastPinchDist3D - dist;
          orbitRadius = Math.max(1.0, Math.min(16, orbitRadius + delta * 0.02));
        }
        // 2-Finger-Verschieben (Pan) entlang der Grundfläche – besonders hilfreich in der 10 m Wohnküche
        if (lastPinchMid3D) {
          const mdx = mid.x - lastPinchMid3D.x;
          const mdy = mid.y - lastPinchMid3D.y;
          const panScale = orbitRadius * 0.0022;
          const cosT = Math.cos(orbitTheta);
          const sinT = Math.sin(orbitTheta);
          const room = ROOMS[state.activeRoom];
          const maxX = (room ? room.w / 200 : 2.5);
          const maxZ = (room ? room.d / 200 : 5.0);
          orbitTarget.x = Math.max(-maxX, Math.min(maxX, orbitTarget.x - (mdx * cosT + mdy * sinT) * panScale));
          orbitTarget.z = Math.max(-maxZ, Math.min(maxZ, orbitTarget.z - (-mdx * sinT + mdy * cosT) * panScale));
        }
        lastPinchDist3D = dist;
        lastPinchMid3D = mid;
        update3DCameraPos();
      }
    });

    const onPointerEnd = (e) => {
      activePointers3D.delete(e.pointerId);
      if (activePointers3D.size === 1) {
        const pt = Array.from(activePointers3D.values())[0];
        lastSinglePos3D = { x: pt.x, y: pt.y };
        lastPinchDist3D = null;
        lastPinchMid3D = null;
      } else if (activePointers3D.size === 0) {
        lastSinglePos3D = null;
        lastPinchDist3D = null;
        lastPinchMid3D = null;
      }
    };
    dom.addEventListener('pointerup', onPointerEnd);
    dom.addEventListener('pointercancel', onPointerEnd);

    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      orbitRadius = Math.max(1.0, Math.min(16, orbitRadius + e.deltaY * 0.005));
      update3DCameraPos();
    }, { passive: false });

    const animate3D = (now) => {
      anim3DId = requestAnimationFrame(animate3D);
      if (state.activeTab === '3d' && scene3D && renderer3D) {
        if (sunPlaying) {
          const dt = lastAnimTime3D ? Math.min(0.1, (now - lastAnimTime3D) / 1000) : 0.016;
          let nextH = (Number(state.sunHour) || 0) + dt * 2.1;
          if (nextH >= 24) nextH -= 24;
          state.sunHour = nextH;
          state.light3d = computeSunState(nextH, state.activeRoom, state.sunSeason).isNight ? 'night' : 'day';
          update3DSunLighting();
        }
        if (phasePlaying) {
          const dtP = lastAnimTime3D ? Math.min(0.1, (now - lastAnimTime3D) / 1000) : 0.016;
          phasePlayAcc += dtP;
          if (phasePlayAcc >= 2.6) {
            phasePlayAcc = 0;
            const curP = getActive3DPhase();
            if (curP.idx < 8) {
              set3DPhase(curP.idx + 1, true);
            } else {
              phasePlaying = false;
              sync3DPhaseUI();
            }
          }
        }
        if (!!state.showAvatars && getActive3DPhase().id === 'fertig' && avatarsGroup3D && avatarsGroup3D.visible && avatarAnimators3D.length) {
          const tSec = (now || 0) * 0.001;
          for (let i = 0; i < avatarAnimators3D.length; i++) {
            avatarAnimators3D[i](tSec);
          }
        }
        lastAnimTime3D = now || 0;
        renderer3D.render(scene3D, camera3D);
      } else {
        lastAnimTime3D = now || 0;
      }
    };
    animate3D(0);
  }

  sync3DControlButtons();
  sync3DPhaseUI();
  resize3D();
  build3DScene();
  set3DCamera('iso');
}

function sync3DControlButtons() {
  const matMode = state.mat3d || 'warm';
  const sun = computeSunState(state.sunHour ?? 13, state.activeRoom, state.sunSeason || 'spring');
  const lightMode = sun.isNight ? 'night' : 'day';
  state.light3d = lightMode;

  const mw = document.getElementById('matbtn-white');
  const mwa = document.getElementById('matbtn-warm');
  const mb = document.getElementById('matbtn-black');
  if (mw && mwa) {
    mw.className = matMode === 'white'
      ? 'px-2 py-1 rounded-lg text-xs font-semibold bg-white text-zinc-900 shadow-sm'
      : 'px-2 py-1 rounded-lg text-xs font-semibold text-zinc-600';
    mwa.className = matMode === 'warm'
      ? 'px-2 py-1 rounded-lg text-xs font-semibold bg-white text-zinc-900 shadow-sm'
      : 'px-2 py-1 rounded-lg text-xs font-semibold text-zinc-600';
    if (mb) {
      mb.className = matMode === 'black'
        ? 'px-2 py-1 rounded-lg text-xs font-semibold bg-zinc-900 text-white shadow-sm'
        : 'px-2 py-1 rounded-lg text-xs font-semibold text-zinc-600';
    }
  }
  const ld = document.getElementById('lightbtn-day');
  const ln = document.getElementById('lightbtn-night');
  if (ld && ln) {
    ld.className = lightMode === 'day'
      ? 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-white text-zinc-900 shadow-sm'
      : 'px-2.5 py-1 rounded-lg text-xs font-semibold text-zinc-600';
    ln.className = lightMode === 'night'
      ? 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-zinc-900 text-white shadow-sm'
      : 'px-2.5 py-1 rounded-lg text-xs font-semibold text-zinc-600';
  }
  const fw = document.getElementById('toggle-front-walls');
  if (fw) fw.checked = !!state.showFrontWalls;
  const avChk = document.getElementById('toggle-avatars-3d');
  if (avChk) avChk.checked = !!state.showAvatars;

  const isKueche = state.activeRoom === 'kueche';
  const curVar = typeof getActiveVariant === 'function' ? getActiveVariant() : null;
  const curObjs = (curVar && Array.isArray(curVar.objects)) ? curVar.objects : [];
  const hasShower = curObjs.some(o => o.type === 'dusche' || o.type === 'dusche_eck');
  const camVisibility = {
    door: true,
    dining: isKueche,
    cooking: isKueche,
    shower: !isKueche && hasShower,
    from_shower: !isKueche && hasShower,
    from_wc: !isKueche,
    from_vanity: !isKueche,
    iso: true,
    top: true
  };

  ['door', 'dining', 'cooking', 'shower', 'from_shower', 'from_wc', 'from_vanity', 'iso', 'top'].forEach(p => {
    const btn = document.getElementById('cambtn-' + p);
    if (!btn) return;
    const isAct = activeCamPreset3D === p;
    btn.className = (isAct
      ? 'px-2 py-1 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold shadow-sm'
      : 'px-2 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-[11px] font-semibold')
      + (camVisibility[p] ? '' : ' hidden');
  });

  const season = state.sunSeason || 'spring';
  ['spring', 'summer', 'winter'].forEach(s => {
    const sb = document.getElementById('seasonbtn-' + s);
    if (!sb) return;
    sb.className = s === season
      ? 'px-2 py-1 rounded-md text-[11px] font-semibold bg-white text-zinc-900 shadow-sm'
      : 'px-2 py-1 rounded-md text-[11px] font-semibold text-zinc-600';
  });

  const playBtn = document.getElementById('sun-play-btn');
  if (playBtn) {
    playBtn.textContent = sunPlaying ? '⏸ Pause' : '▶ Tagesverlauf';
    playBtn.className = sunPlaying
      ? 'px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0'
      : 'px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold whitespace-nowrap shrink-0';
  }

  const slider = document.getElementById('sun-hour-slider');
  if (slider) slider.value = Number(state.sunHour ?? 13).toFixed(2);
  const timeLbl = document.getElementById('sun-time-label');
  if (timeLbl) timeLbl.textContent = fmtSunTime(state.sunHour ?? 13);
}

function setSunHour(hour) {
  sunPlaying = false;
  state.sunHour = Math.max(0, Math.min(24, Number(hour) || 0));
  update3DSunLighting();
  sync3DControlButtons();
  saveState();
}

function stepSunHour(delta) {
  const cur = Number(state.sunHour ?? 13);
  const next = ((cur + delta) % 24 + 24) % 24;
  setSunHour(Math.round(next * 4) / 4);
}

function setSunSeason(season) {
  state.sunSeason = season;
  update3DSunLighting();
  sync3DControlButtons();
  saveState();
}

function toggleSunPlay() {
  sunPlaying = !sunPlaying;
  if (sunPlaying && (state.sunHour >= 23.5 || state.sunHour < 5)) {
    state.sunHour = 5.5;
  }
  sync3DControlButtons();
  if (!sunPlaying) saveState();
}

function update3DSunLighting() {
  const hour = state.sunHour ?? 13.0;
  const season = state.sunSeason || 'spring';
  const sun = computeSunState(hour, state.activeRoom, season);

  // Sync HUD & slider
  const slider = document.getElementById('sun-hour-slider');
  if (slider) slider.value = Number(hour).toFixed(2);
  const timeLbl = document.getElementById('sun-time-label');
  if (timeLbl) timeLbl.textContent = fmtSunTime(hour);
  const hudOrient = document.getElementById('sun-hud-orient');
  if (hudOrient) hudOrient.textContent = sun.orientText;
  const hudStatus = document.getElementById('sun-hud-status');
  if (hudStatus) {
    hudStatus.textContent = sun.altDeg > 0
      ? `${fmtSunTime(hour)} Uhr • Sonne: ${sun.compassLabel} (${Math.round(sun.altDeg)}°)`
      : `${fmtSunTime(hour)} Uhr • Nacht (Innenlicht aktiv)`;
  }

  if (!scene3D || !sunSceneRefs) return;

  // Hintergrund & Exposure
  scene3D.background = new THREE.Color(sun.skyColor);
  if (renderer3D) {
    renderer3D.toneMappingExposure = 1.04 + sun.nightFactor * 0.14;
  }

  // Haupt-Sonnenlicht (bzw. Mondlicht nachts) – auf Raummitte in halber Raumhöhe (y = 1,275 m) gerichtet
  const { dir, hemi, fill, sunOrb, orbDist, matWindowGlass, matGlass, matCutWall, interiorLights, windowLights, emissives } = sunSceneRefs;
  const dirDist = orbDist * 1.45;
  const targetY = dir.target ? dir.target.position.y : 1.275;
  if (sun.altDeg > -2) {
    dir.position.set(
      sun.sceneDir.x * dirDist,
      targetY + Math.max(0.55, sun.sceneDir.y * dirDist),
      sun.sceneDir.z * dirDist
    );
  } else {
    // Sanftes Mondlicht schräg von oben
    dir.position.set(orbDist * 0.7, targetY + orbDist * 1.1, orbDist * 0.6);
  }
  if (dir.color && dir.color.set) dir.color.set(sun.sunColor);
  dir.intensity = sun.sunIntensity;

  // Hemisphere (sanftes indirektes Raum-Umgebungslicht); unbeschattetes fill bleibt aus
  if (hemi.color && hemi.color.set) hemi.color.set(sun.hemiSky);
  if (hemi.groundColor && hemi.groundColor.set) hemi.groundColor.set(sun.hemiGround);
  hemi.intensity = sun.hemiIntensity;
  if (fill) {
    if (fill.color && fill.color.set) fill.color.set(sun.fillColor);
    fill.intensity = sun.fillIntensity;
    fill.visible = sun.fillIntensity > 0.001;
  }

  // Indirektes Tageslicht (Himmelslicht), das ausschließlich über die echten Fensteröffnungen in den Raum fällt
  (windowLights || []).forEach(wl => {
    const facingSun = Math.max(0, wl.nx * sun.sceneDir.x + wl.nz * sun.sceneDir.z);
    const bounce = sun.dayFactor * (wl.baseIntensity + facingSun * 0.48 * Math.max(0, sun.sceneDir.y + 0.15));
    wl.light.intensity = bounce;
    wl.light.visible = bounce > 0.02;
    if (wl.light.color && wl.light.color.set) {
      wl.light.color.set(facingSun > 0.25 && sun.altDeg > 0 ? sun.sunColor : '#e0f2fe');
    }
  });

  // Sichtbare 3D-Sonne am Himmel
  if (sunOrb) {
    sunOrb.visible = sun.altDeg > 0.5;
    if (sunOrb.visible) {
      sunOrb.position.set(
        sun.sceneDir.x * orbDist,
        Math.max(0.5, sun.sceneDir.y * orbDist),
        sun.sceneDir.z * orbDist
      );
      if (sunOrb.material && sunOrb.material.color && sunOrb.material.color.set) {
        sunOrb.material.color.set(sun.altDeg < 15 ? '#fb923c' : '#fde047');
      }
    }
  }

  // Fensterglas, Duschglas & Schnittkanten anpassen
  if (matWindowGlass) {
    if (matWindowGlass.color && matWindowGlass.color.set) matWindowGlass.color.set(sun.isNight ? '#1e293b' : '#bae6fd');
    if (matWindowGlass.emissive && matWindowGlass.emissive.set) matWindowGlass.emissive.set(sun.isNight ? '#0f172a' : sun.sunColor);
    matWindowGlass.emissiveIntensity = sun.isNight ? 0.14 : (0.14 + sun.goldenFactor * 0.25);
    matWindowGlass.opacity = sun.isNight ? 0.52 : 0.28;
  }
  if (matGlass) {
    if (matGlass.color && matGlass.color.set) matGlass.color.set(sun.isNight ? '#334155' : '#e0f2fe');
    matGlass.opacity = sun.isNight ? 0.36 : 0.26;
  }
  if (matCutWall && matCutWall.color && matCutWall.color.set) {
    matCutWall.color.set(sun.isNight ? '#475569' : '#d4d4d8');
  }

  // Innenbeleuchtung stufenlos bei Dämmerung/Nacht hochfahren
  const nf = sun.nightFactor;
  interiorLights.forEach(item => {
    item.light.intensity = item.baseIntensity * nf;
    item.light.visible = nf > 0.03;
  });
  emissives.forEach(em => {
    em.mat.emissiveIntensity = em.dayIntensity + (em.nightIntensity - em.dayIntensity) * nf;
    if (em.dayColor && em.nightColor && em.mat.color && em.mat.color.set) {
      em.mat.color.set(nf > 0.45 ? em.nightColor : em.dayColor);
    }
    if (em.dayEmissive && em.nightEmissive && em.mat.emissive && em.mat.emissive.set) {
      em.mat.emissive.set(nf > 0.2 ? em.nightEmissive : em.dayEmissive);
    }
  });
}

function resize3D() {
  const container = document.getElementById('three-container');
  if (!container || !renderer3D || !camera3D) return;
  const w = container.clientWidth || 800;
  const h = container.clientHeight || 500;
  renderer3D.setSize(w, h);
  camera3D.aspect = w / h;
  camera3D.updateProjectionMatrix();
}

function updateWallCutaway() {
  if (!wallGroups3D) return;
  const showAll = !!state.showFrontWalls || orbitPhi < 0.34;
  if (showAll) {
    ['north', 'south', 'west', 'east'].forEach(side => {
      if (!wallGroups3D[side]) return;
      wallGroups3D[side].full.visible = true;
      wallGroups3D[side].cut.visible = false;
      if (wallGroups3D[side].shadowProxy) wallGroups3D[side].shadowProxy.visible = false;
    });
    return;
  }

  // Camera horizontal direction relative to room center
  const dirX = Math.sin(orbitTheta);
  const dirZ = Math.cos(orbitTheta);
  const threshold = 0.14;

  const hideSouth = dirZ > threshold;
  const hideNorth = dirZ < -threshold;
  const hideEast = dirX > threshold;
  const hideWest = dirX < -threshold;

  const map = { north: hideNorth, south: hideSouth, east: hideEast, west: hideWest };
  ['north', 'south', 'west', 'east'].forEach(side => {
    if (!wallGroups3D[side]) return;
    wallGroups3D[side].full.visible = !map[side];
    wallGroups3D[side].cut.visible = !!map[side];
    // Auch ausgeblendete Cutaway-Wände werfen weiterhin Schatten (nur Fenster bleiben offen!)
    if (wallGroups3D[side].shadowProxy) wallGroups3D[side].shadowProxy.visible = !!map[side];
  });
}

function updateAvatarCameraProximity() {
  if (!camera3D || !avatarRoots3D.length) return;
  const cx = camera3D.position.x;
  const cz = camera3D.position.z;
  for (let i = 0; i < avatarRoots3D.length; i++) {
    const root = avatarRoots3D[i];
    const distXZ = Math.hypot(cx - root.position.x, cz - root.position.z);
    // In Ego-Perspektive (direkt am Platz eines Avatars) nur diesen einen Avatar ausblenden, damit er nie die Sicht versperrt
    root.visible = distXZ >= 0.56;
  }
}

function update3DCameraPos() {
  if (!camera3D) return;
  const x = orbitTarget.x + orbitRadius * Math.sin(orbitPhi) * Math.sin(orbitTheta);
  const y = orbitTarget.y + orbitRadius * Math.cos(orbitPhi);
  const z = orbitTarget.z + orbitRadius * Math.sin(orbitPhi) * Math.cos(orbitTheta);
  camera3D.position.set(x, Math.max(0.35, y), z);
  camera3D.lookAt(orbitTarget);
  updateWallCutaway();
  updateAvatarCameraProximity();
}

function set3DCameraFromLook(camX, camY, camZ, tgtX, tgtY, tgtZ) {
  orbitTarget.set(tgtX, tgtY, tgtZ);
  const dx = camX - tgtX;
  const dy = camY - tgtY;
  const dz = camZ - tgtZ;
  const r = Math.max(0.85, Math.hypot(dx, dy, dz));
  orbitRadius = r;
  orbitPhi = Math.max(0.16, Math.min(1.52, Math.acos(Math.max(-1, Math.min(1, dy / r)))));
  orbitTheta = Math.atan2(dx, dz);
  update3DCameraPos();
}

function set3DCamera(preset) {
  // Raum-Kontext für fachspezifische Alltagsblicke automatisch herstellen
  if ((preset === 'dining' || preset === 'cooking') && state.activeRoom !== 'kueche') {
    if (typeof selectRoom === 'function') selectRoom('kueche');
    if (typeof showToast === 'function') showToast('Wechsel zur Wohnküche EG');
  } else if ((preset === 'shower' || preset === 'from_shower' || preset === 'from_wc' || preset === 'from_vanity') && state.activeRoom === 'kueche') {
    if (typeof selectRoom === 'function') selectRoom('bad_eg');
    if (typeof showToast === 'function') showToast('Wechsel ins Bad EG');
  }

  const room = ROOMS[state.activeRoom];
  const v = getActiveVariant();
  const objects = (v && v.objects) ? v.objects : [];
  const rw = room.w / 100;
  const rd = room.d / 100;
  const diag = Math.hypot(rw, rd);
  const objCenter = (o) => ({
    x: (o.x + o.w / 2) / 100 - rw / 2,
    z: (o.y + o.d / 2) / 100 - rd / 2,
    w: o.w / 100,
    d: o.d / 100
  });

  activeCamPreset3D = preset;
  orbitTarget.set(0, 0.85, 0);

  if (preset === 'iso') {
    orbitTheta = 0.68; orbitPhi = 0.92; orbitRadius = Math.max(4.4, diag * 0.95);
    update3DCameraPos();
  } else if (preset === 'other') {
    orbitTheta = -2.42; orbitPhi = 0.92; orbitRadius = Math.max(4.4, diag * 0.95);
    update3DCameraPos();
  } else if (preset === 'eye') {
    orbitTheta = 0.34; orbitPhi = 1.32; orbitRadius = Math.max(3.6, diag * 0.72); orbitTarget.set(0, 1.15, 0);
    update3DCameraPos();
  } else if (preset === 'top') {
    orbitTheta = 0.01; orbitPhi = 0.20; orbitRadius = Math.max(5.2, diag * 1.14);
    update3DCameraPos();
  } else if (preset === 'east' || preset === 'side') {
    orbitTheta = 1.54; orbitPhi = 1.06; orbitRadius = Math.max(4.5, diag * 0.90);
    update3DCameraPos();
  } else if (preset === 'door') {
    // 🚪 Blick von der Tür herein (liest reale Türposition aus room.doors[0])
    const dr = (room.doors && room.doors[0]) || { wall: 'bottom', pos: room.w / 2 - 45, len: 90 };
    const midM = (dr.pos + dr.len / 2) / 100;
    if (dr.wall === 'left') {
      const dz = midM - rd / 2;
      const tgtZ = room.id === 'kueche' ? Math.max(-rd / 2 + 1.4, dz - 1.65) : 0;
      set3DCameraFromLook(-rw / 2 + 0.18, 1.58, dz, 0.45, 1.02, tgtZ);
    } else if (dr.wall === 'right') {
      const dz = midM - rd / 2;
      set3DCameraFromLook(rw / 2 - 0.15, 1.56, dz, -rw / 2 + 0.38, 1.00, 0);
    } else if (dr.wall === 'top') {
      const dx = midM - rw / 2;
      set3DCameraFromLook(dx, 1.56, -rd / 2 + 0.18, 0, 1.02, rd / 2 - 0.55);
    } else {
      const dx = midM - rw / 2;
      set3DCameraFromLook(dx, 1.56, rd / 2 - 0.16, 0.14, 1.04, -rd / 2 + 0.52);
    }
  } else if (preset === 'dining') {
    // ☕ Am Esstisch / auf der Eckbank (Sitzhöhe ~1,26 m)
    const table = objects.find(o => o.type === 'esstisch');
    const benches = objects.filter(o => o.type === 'eckbank');
    if (table) {
      const tc = objCenter(table);
      if (benches.length) {
        const bx = benches.reduce((s, b) => s + objCenter(b).x, 0) / benches.length;
        const bz = benches.reduce((s, b) => s + objCenter(b).z, 0) / benches.length;
        // Vom Eckbank-Sitzplatz über den Esstisch in den Raum blicken
        const vx = bx - tc.x;
        const vz = bz - tc.z;
        const vLen = Math.hypot(vx, vz) || 1;
        const camX = Math.max(-rw / 2 + 0.25, Math.min(rw / 2 - 0.25, tc.x + (vx / vLen) * 1.35));
        const camZ = Math.max(-rd / 2 + 0.30, Math.min(rd / 2 - 0.30, tc.z + (vz / vLen) * 1.35));
        set3DCameraFromLook(camX, 1.28, camZ, tc.x - (vx / vLen) * 0.55, 0.92, tc.z - (vz / vLen) * 0.55);
      } else {
        const camX = Math.max(-rw / 2 + 0.30, Math.min(rw / 2 - 0.30, tc.x - 0.45));
        const camZ = Math.min(rd / 2 - 0.35, tc.z + 1.45);
        set3DCameraFromLook(camX, 1.30, camZ, tc.x + 0.10, 0.92, tc.z - 0.85);
      }
    } else {
      set3DCameraFromLook(0.6, 1.32, 0.4, -0.3, 0.95, -2.2);
    }
  } else if (preset === 'cooking') {
    // 🍳 Beim Kochen an der Zeile / Kochinsel (Stehhöhe ~1,60 m)
    const insel = objects.find(o => o.type === 'insel');
    const zeilen = objects.filter(o => o.type === 'zeile_top');
    const mainZeile = zeilen.sort((a, b) => (b.w * b.d) - (a.w * a.d))[0];
    if (insel) {
      const ic = objCenter(insel);
      // Auf der Arbeitsseite der Kochinsel stehen (Nordseite mit Blick über Kochfeld Richtung Ess-/Wohnbereich)
      const camX = ic.x - 0.25;
      const camZ = Math.max(-rd / 2 + 0.72, ic.z - ic.d / 2 - 0.72);
      set3DCameraFromLook(camX, 1.62, camZ, ic.x + 0.15, 0.92, ic.z + 1.15);
    } else if (mainZeile) {
      const zc = objCenter(mainZeile);
      const alongX = mainZeile.w >= mainZeile.d;
      if (alongX) {
        const camZ = Math.min(rd / 2 - 0.4, zc.z + zc.d / 2 + 1.25);
        set3DCameraFromLook(zc.x - 0.35, 1.58, camZ, zc.x + 0.15, 1.02, zc.z - 0.10);
      } else {
        const onRight = (mainZeile.x + mainZeile.w) > room.w - 30;
        const camX = onRight ? (zc.x - zc.w / 2 - 1.25) : (zc.x + zc.w / 2 + 1.25);
        set3DCameraFromLook(camX, 1.58, zc.z + 0.25, zc.x, 1.02, zc.z - 0.15);
      }
    } else {
      set3DCameraFromLook(0, 1.58, -2.1, 0, 1.0, -4.5);
    }
  } else if (preset === 'shower') {
    // 🚿 Blick in die Dusche (Walk-In oder Eckdusche)
    const shower = objects.find(o => o.type === 'dusche' || o.type === 'dusche_eck');
    if (shower) {
      const sc = objCenter(shower);
      // Auf der offenen Raumseite Richtung Dusche blicken
      const toCenterX = -sc.x;
      const toCenterZ = -sc.z;
      const len = Math.hypot(toCenterX, toCenterZ) || 1;
      let camX = sc.x + (toCenterX / len) * 1.45;
      let camZ = sc.z + (toCenterZ / len) * 1.45;
      // Im Bad EG (Dusche oben rechts, Trennwand südlich davon) lieber leicht nach West versetzen für freien Blick in den Walk-In-Einstieg
      if (room.id === 'bad_eg' && sc.x > 0 && sc.z < 0) {
        camX = Math.max(-rw / 2 + 0.25, sc.x - sc.w / 2 - 0.95);
        camZ = Math.min(rd / 2 - 0.30, sc.z + 0.55);
      }
      camX = Math.max(-rw / 2 + 0.22, Math.min(rw / 2 - 0.22, camX));
      camZ = Math.max(-rd / 2 + 0.22, Math.min(rd / 2 - 0.22, camZ));
      set3DCameraFromLook(camX, 1.54, camZ, sc.x, 1.15, sc.z);
    } else {
      if (typeof showToast === 'function') showToast('Diese Variante hat keine Dusche – zeige Blick von der Tür.');
      set3DCamera('door');
      return;
    }
  } else if (preset === 'from_shower') {
    // 🚿 Blick aus der Dusche heraus in den Raum (Stehhöhe ~1,62 m)
    const shower = objects.find(o => o.type === 'dusche' || o.type === 'dusche_eck');
    if (shower) {
      const sc = objCenter(shower);
      const camX = Math.max(-rw / 2 + 0.25, Math.min(rw / 2 - 0.25, sc.x));
      const camZ = Math.max(-rd / 2 + 0.25, Math.min(rd / 2 - 0.25, sc.z));
      let tgtX, tgtZ;
      if (room.id === 'bad_eg' && sc.x > 0 && sc.z < 0) {
        // Aus der Walk-In-Dusche nach West/Süd-West in Richtung Waschtisch & Bad blicken
        tgtX = -rw / 2 + 0.28;
        tgtZ = Math.min(rd / 2 - 0.45, sc.z + 1.05);
      } else {
        const toCX = -sc.x;
        const toCZ = -sc.z;
        const len = Math.hypot(toCX, toCZ) || 1;
        tgtX = sc.x + (toCX / len) * 1.45;
        tgtZ = sc.z + (toCZ / len) * 1.45;
      }
      set3DCameraFromLook(camX, 1.62, camZ, tgtX, 1.12, tgtZ);
    } else {
      if (typeof showToast === 'function') showToast('Diese Variante hat keine Dusche – zeige Blick von der Tür.');
      set3DCamera('door');
      return;
    }
  } else if (preset === 'from_wc') {
    // 🚽 Blick vom Klo (Sitzhöhe ~1,18 m in Blickrichtung des Geberit-WCs)
    const wc = objects.find(o => o.type === 'wand_wc' || o.type === 'dusch_wc');
    if (wc) {
      const wcc = objCenter(wc);
      const againstTop = wc.y <= 25;
      const againstBottom = (wc.y + wc.d) >= room.d - 25;
      const againstRight = (wc.x + wc.w) >= room.w - 25;
      const againstLeft = wc.x <= 25;
      let dx = 0, dz = 1;
      if (againstTop) { dx = 0; dz = 1; }
      else if (againstBottom) { dx = 0; dz = -1; }
      else if (againstRight) { dx = -1; dz = 0; }
      else if (againstLeft) { dx = 1; dz = 0; }
      const camX = Math.max(-rw / 2 + 0.22, Math.min(rw / 2 - 0.22, wcc.x + dx * 0.14));
      const camZ = Math.max(-rd / 2 + 0.22, Math.min(rd / 2 - 0.22, wcc.z + dz * 0.14));
      set3DCameraFromLook(camX, 1.18, camZ, camX + dx * 1.35, 1.04, camZ + dz * 1.35);
    } else {
      set3DCamera('door');
      return;
    }
  } else if (preset === 'from_vanity') {
    // 🪞 Blick vom Waschbecken in den Raum (Stehhöhe ~1,58 m)
    const vanity = objects.find(o => o.type === 'waschtisch' || o.type === 'doppelwaschtisch');
    if (vanity) {
      const vc = objCenter(vanity);
      const againstLeft = vanity.x < 25;
      const againstRight = (vanity.x + vanity.w) > room.w - 25;
      const againstBottom = (vanity.y + vanity.d) > room.d - 25;
      let dx = 0, dz = 1;
      if (againstLeft) { dx = 1; dz = 0; }
      else if (againstRight) { dx = -1; dz = 0; }
      else if (againstBottom) { dx = 0; dz = -1; }
      const camX = Math.max(-rw / 2 + 0.22, Math.min(rw / 2 - 0.22, vc.x + dx * (vc.w / 2 + 0.22)));
      const camZ = Math.max(-rd / 2 + 0.22, Math.min(rd / 2 - 0.22, vc.z + dz * (vc.d / 2 + 0.22)));
      set3DCameraFromLook(camX, 1.58, camZ, camX + dx * 1.45, 1.10, camZ + dz * 1.45);
    } else {
      set3DCamera('door');
      return;
    }
  }

  sync3DControlButtons();
}

function toggle3DAvatars(show) {
  state.showAvatars = !!show;
  if (avatarsGroup3D) avatarsGroup3D.visible = state.showAvatars;
  sync3DControlButtons();
  saveState();
}

function set3DMaterial(mode) {
  state.mat3d = mode;
  sync3DControlButtons();
  build3DScene();
  saveState();
}

function set3DLighting(mode) {
  sunPlaying = false;
  state.light3d = mode;
  state.sunHour = mode === 'night' ? 21.5 : 13.0;
  update3DSunLighting();
  sync3DControlButtons();
  saveState();
}

function toggleFrontWalls(show) {
  state.showFrontWalls = !!show;
  updateWallCutaway();
  saveState();
}

// Helper: Check if a given horizontal range on a wall overlaps any window
function hasWindowOnWallSegment(room, wallName, segStartCm, segEndCm) {
  return (room.windows || []).some(w => {
    if (w.wall !== wallName) return false;
    return w.pos < segEndCm - 5 && (w.pos + w.len) > segStartCm + 5;
  });
}

// Helper: Check if a proposed 3D chair bounding box (cm) collides with any Eckbank, other object, or wall
function isChairSpaceFree(cxCm, cyCm, chairW, chairD, room, objects, tableObjId) {
  const halfW = chairW / 2;
  const halfD = chairD / 2;
  const x0 = cxCm - halfW, x1 = cxCm + halfW;
  const y0 = cyCm - halfD, y1 = cyCm + halfD;
  if (x0 < 8 || x1 > room.w - 8 || y0 < 8 || y1 > room.d - 8) return false;
  if (room.chimney) {
    const ch = room.chimney;
    if (x0 < ch.x + ch.w + 5 && x1 > ch.x - 5 && y0 < ch.y + ch.d + 5 && y1 > ch.y - 5) return false;
  }
  for (const other of objects) {
    if (other.id === tableObjId || other.cat === 'elektro') continue;
    const pad = other.type === 'eckbank' ? 10 : 4;
    if (x0 < other.x + other.w + pad && x1 > other.x - pad && y0 < other.y + other.d + pad && y1 > other.y - pad) {
      return false;
    }
  }
  return true;
}

function build3DScene() {
  scene3D = new THREE.Scene();

  const room = ROOMS[state.activeRoom];
  const v = getActiveVariant();
  const rw = room.w / 100;
  const rd = room.d / 100;
  const rh = 2.55;
  const wt = 0.14;
  const warm = state.mat3d === 'warm';
  const black = state.mat3d === 'black';

  // Dynamische Lichtquellen für die Tagesverlauf-Simulation
  const hemi = new THREE.HemisphereLight('#ffffff', '#d6d3d1', 0.32);
  scene3D.add(hemi);

  const orbDist = Math.max(rw, rd) * 0.72 + 2.4;
  const dirDist = orbDist * 1.45;
  // 3D-Halbdiagonale inkl. Wänden + Geschossdecke: garantiert, dass Decke & alle Wände in kleinen Bädern nie aus dem Shadow-Frustum geschnitten werden!
  const halfDiag3D = Math.hypot((rw + wt * 2 + 0.36) / 2, (rh + 0.36) / 2, (rd + wt * 2 + 0.36) / 2);
  const sc = Math.max(3.8, halfDiag3D * 1.28);

  const dir = new THREE.DirectionalLight('#fffbf0', 1.0);
  dir.target.position.set(0, rh / 2, 0);
  scene3D.add(dir.target);
  dir.position.set(rw * 0.9, rh / 2 + 5.5, rd * 0.65);
  dir.castShadow = true;
  dir.shadow.mapSize.set(2048, 2048);
  dir.shadow.camera.near = 0.5;
  dir.shadow.camera.far = dirDist + sc * 2 + 6;
  dir.shadow.camera.left = -sc;
  dir.shadow.camera.right = sc;
  dir.shadow.camera.top = sc;
  dir.shadow.camera.bottom = -sc;
  dir.shadow.bias = -0.0002;
  dir.shadow.normalBias = 0.012;
  scene3D.add(dir);

  const fill = new THREE.DirectionalLight('#e0f2fe', 0);
  fill.position.set(-rw, 3.5, -rd);
  fill.visible = false;
  scene3D.add(fill);

  // Sichtbare 3D-Sonne am Himmel
  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry ? new THREE.SphereGeometry(0.24, 18, 18) : new THREE.CylinderGeometry(0.22, 0.22, 0.22, 16),
    new THREE.MeshBasicMaterial({ color: '#fde047' })
  );
  scene3D.add(sunOrb);

  const phase = getActive3DPhase();
  const phaseId = phase.id;
  const phaseIdx = phase.idx; // 0=bestand .. 8=fertig
  const isBath = state.activeRoom !== 'kueche';

  // Shared materials
  const matPlaster = new THREE.MeshStandardMaterial({ map: getPlasterTex(), roughness: 0.88 });
  const matOldWall = new THREE.MeshStandardMaterial({ color: '#e4decb', roughness: 0.92 });
  const matBrick = new THREE.MeshStandardMaterial({ map: getBrickWallTex(Math.max(2, rw * 0.8), 2), roughness: 0.95 });
  const matRawPlaster = new THREE.MeshStandardMaterial({ map: getRawPlasterTex(3, 2), roughness: 0.92 });
  const matGkbi = new THREE.MeshStandardMaterial({ map: getGkbiTex(2, 2), roughness: 0.85 });
  const matOsb = new THREE.MeshStandardMaterial({ map: getOsbTex(Math.max(2, rw * 0.9), Math.max(2, rd * 0.9)), roughness: 0.82 });
  const matWaterproof = new THREE.MeshStandardMaterial({ map: getWaterproofTex(Math.max(2, rw * 1.1), Math.max(2, rd * 1.1)), roughness: 0.55 });
  const matBitumen = new THREE.MeshStandardMaterial({ map: getBitumenTex(2, Math.max(2, rd * 0.5)), roughness: 0.42 });
  const matConcrete = new THREE.MeshStandardMaterial({ map: getRawConcreteTex(2, Math.max(2, rd * 0.6)), roughness: 0.90 });
  const matGravel = new THREE.MeshStandardMaterial({ map: getGravelTex(Math.max(2, rw * 0.9), Math.max(2, rd * 0.8)), roughness: 0.96 });
  const matInsul = new THREE.MeshStandardMaterial({ map: getInsulationTex(Math.max(2, rw * 0.8), Math.max(2, rd * 0.7)), roughness: 0.85 });
  const matFbhGrid = new THREE.MeshStandardMaterial({ map: getFbhGridTex(Math.max(2, rw * 1.1), Math.max(2, rd * 1.1)), roughness: 0.78 });
  const matOldTile = new THREE.MeshStandardMaterial({ map: getOldTileTex(Math.max(2, rw * 1.4), Math.max(2, rd * 1.4)), roughness: 0.58 });
  const matOldFloor = new THREE.MeshStandardMaterial({ map: getOldFloorTex(Math.max(2, rw * 0.9), Math.max(2, rd * 0.7)), roughness: 0.72 });

  // Phasenabhängiges Wand- & Bodenmaterial
  const matWallActive = phaseIdx === 0
    ? matOldWall
    : (phaseIdx >= 1 && phaseIdx <= 3
      ? matBrick
      : (phaseIdx === 4 || phaseIdx === 5 ? matRawPlaster : matPlaster));

  const matFloorFinal = state.activeRoom === 'kueche'
    ? new THREE.MeshStandardMaterial({ map: getOakTex(Math.max(2, rw * 0.8), Math.max(3, rd * 0.6)), roughness: 0.55 })
    : new THREE.MeshStandardMaterial({ map: getTileTex(Math.max(2, rw * 1.4), Math.max(2, rd * 1.4), warm), roughness: 0.42 });

  let matFloor = matFloorFinal;
  if (phaseIdx === 0) {
    matFloor = isBath ? matOldTile : matOldFloor;
  } else if (phaseIdx === 1) {
    matFloor = state.activeRoom === 'bad_eg' ? matConcrete : matGravel;
  } else if (phaseIdx === 2 || phaseIdx === 3 || phaseIdx === 4) {
    matFloor = state.activeRoom === 'bad_og' ? matOsb : matInsul;
  } else if (phaseIdx === 5) {
    matFloor = matFbhGrid;
  } else if (phaseIdx === 6) {
    matFloor = isBath ? matWaterproof : matConcrete;
  }
  const matWood = new THREE.MeshStandardMaterial({ map: getOakTex(1, 1), roughness: 0.48 });
  const matWhitePure = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.36 });
  const matCabinet = new THREE.MeshStandardMaterial({
    color: black ? '#23262b' : (warm ? '#f3efe9' : '#f8fafc'),
    roughness: black ? 0.44 : 0.42,
    metalness: black ? 0.08 : 0.0
  });
  const matCounter = black
    ? new THREE.MeshStandardMaterial({ color: '#17191d', roughness: 0.30, metalness: 0.12 })
    : (warm ? matWood : new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.34 }));
  const matMetalDark = new THREE.MeshStandardMaterial({ color: black ? '#141518' : '#27272a', roughness: 0.34, metalness: 0.55 });
  const matGroove = new THREE.MeshStandardMaterial({ color: black ? '#0d0f12' : '#a1a1aa', roughness: 0.65 });
  const matChrome = new THREE.MeshStandardMaterial({ color: '#e4e4e7', roughness: 0.18, metalness: 0.88 });
  const matHandle = black ? matChrome : matMetalDark;
  const matGlass = new THREE.MeshPhysicalMaterial({
    color: '#e0f2fe',
    transparent: true,
    opacity: 0.26,
    roughness: 0.08,
    metalness: 0.05,
    depthWrite: false
  });
  const matWindowGlass = new THREE.MeshPhysicalMaterial({
    color: '#bae6fd',
    emissive: '#7dd3fc',
    emissiveIntensity: 0.14,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.1,
    depthWrite: false
  });
  const matFabric = new THREE.MeshStandardMaterial({
    map: getFabricTex(
      black ? 'fabric_black' : (warm ? 'fabric_warm' : 'fabric_cool'),
      black ? '#2c3037' : (warm ? '#a8a29e' : '#94a3b8'),
      3, 3
    ),
    roughness: 0.92
  });
  const matRug = new THREE.MeshStandardMaterial({
    map: getFabricTex(
      black ? 'rug_black' : (warm ? 'rug_warm' : 'rug_cool'),
      black ? '#d4d4d8' : (warm ? '#d6cfc4' : '#cbd5e1'),
      5, 5
    ),
    roughness: 0.95
  });
  const matLedWarm = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#fcd34d',
    emissiveIntensity: 0.35
  });
  const matCutWall = new THREE.MeshStandardMaterial({ color: '#d4d4d8', roughness: 0.85 });
  const skMat = black ? matMetalDark : (warm ? matWood : matWhitePure);
  const matWinFrame = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32 });
  const sillMat = black ? matCounter : (warm ? matWood : matWinFrame);
  const doorLeafMat = black ? matCabinet : (warm ? matWood : new THREE.MeshStandardMaterial({ color: '#f4f4f5', roughness: 0.4 }));

  const interiorLights = [];
  const windowLights = [];
  const emissives = [{ mat: matLedWarm, dayIntensity: 0.25, nightIntensity: 1.85 }];
  const addInteriorLight = (color, baseIntensity, distance, decay, x, y, z) => {
    if (interiorLights.length >= 5) return;
    const pt = new THREE.PointLight(color, 0, distance, decay);
    pt.position.set(x, y, z);
    pt.visible = false;
    scene3D.add(pt);
    interiorLights.push({ light: pt, baseIntensity });
  };

  // Unsichtbares Schatten-Material: für Kamera komplett durchsichtig, für Sonnenlicht aber 100% lichtdicht!
  const matShadowOnly = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    shadowSide: THREE.DoubleSide
  });
  const addShadowBoxTo = (parent, w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matShadowOnly);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = false;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };

  // Lichtdichte, für die Kamera unsichtbare Geschossdecke (greift 3 cm in alle Wandkronen ein + 14 cm Überstand): verhindert jeglichen Lichteinfall durch die Decke!
  addShadowBoxTo(scene3D, rw + wt * 2 + 0.28, 0.24, rd + wt * 2 + 0.28, 0, rh + 0.09, 0);

  // Indirekte Tageslicht-Quellen direkt an den realen Fensterwänden (max. 2 Punktlichter für hohe iPad-Performance)
  const windowsByWall = {};
  (room.windows || []).forEach(w => {
    windowsByWall[w.wall] = windowsByWall[w.wall] || [];
    windowsByWall[w.wall].push(w);
  });
  Object.keys(windowsByWall).slice(0, 2).forEach(wallKey => {
    const wList = windowsByWall[wallKey];
    const avgPosM = wList.reduce((s, w) => s + (w.pos + w.len / 2) / 100, 0) / wList.length;
    let wx = 0, wz = 0, nx = 0, nz = 0;
    if (wallKey === 'top') { wx = avgPosM - rw / 2; wz = -rd / 2 + 0.35; nz = -1; }
    else if (wallKey === 'bottom') { wx = avgPosM - rw / 2; wz = rd / 2 - 0.35; nz = 1; }
    else if (wallKey === 'left') { wx = -rw / 2 + 0.35; wz = avgPosM - rd / 2; nx = -1; }
    else if (wallKey === 'right') { wx = rw / 2 - 0.35; wz = avgPosM - rd / 2; nx = 1; }
    const dist = Math.max(rw, rd) * 1.15;
    const wl = new THREE.PointLight('#e0f2fe', 0, dist, 1.5);
    wl.position.set(wx, 1.55, wz);
    scene3D.add(wl);
    windowLights.push({ light: wl, nx, nz, baseIntensity: wList.length >= 2 ? 0.55 : 0.42 });
  });

  sunSceneRefs = {
    dir, hemi, fill, sunOrb, orbDist,
    matWindowGlass, matGlass, matCutWall,
    interiorLights, windowLights, emissives
  };

  const addBoxTo = (parent, w, h, d, mat, x, y, z, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (shadow) { m.castShadow = true; m.receiveShadow = true; }
    parent.add(m);
    return m;
  };
  const addBox = (w, h, d, mat, x, y, z, shadow = true) => addBoxTo(scene3D, w, h, d, mat, x, y, z, shadow);

  // 3D-Kompassmarkierungen (N / O / S / W) passend zur Raumausrichtung
  const compassLabels = state.activeRoom === 'kueche'
    ? [
        { l: 'S', x: 0, z: -rd / 2 - 0.52, hi: true },
        { l: 'N', x: 0, z: rd / 2 + 0.52, hi: false },
        { l: 'W', x: rw / 2 + 0.52, z: 0, hi: false },
        { l: 'O', x: -rw / 2 - 0.52, z: 0, hi: false }
      ]
    : (state.activeRoom === 'bad_og'
      ? [
          { l: 'O', x: 0, z: -rd / 2 - 0.52, hi: false },
          { l: 'W', x: 0, z: rd / 2 + 0.52, hi: false },
          { l: 'S', x: rw / 2 + 0.52, z: 0, hi: true },
          { l: 'N', x: -rw / 2 - 0.52, z: 0, hi: false }
        ]
      : [
          { l: 'N', x: 0, z: -rd / 2 - 0.52, hi: false },
          { l: 'S', x: 0, z: rd / 2 + 0.52, hi: true },
          { l: 'O', x: rw / 2 + 0.52, z: 0, hi: false },
          { l: 'W', x: -rw / 2 - 0.52, z: 0, hi: false }
        ]);
  compassLabels.forEach(cm => {
    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.42),
      new THREE.MeshBasicMaterial({ map: getCompassTex(cm.l, cm.hi), transparent: true, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(cm.x, 0.015, cm.z);
    scene3D.add(disc);
  });

  // Floor & Base slab (sauber vertikal getrennt gegen Z-Fighting / Flackern)
  addBox(rw + wt * 2 + 0.08, 0.14, rd + wt * 2 + 0.08, new THREE.MeshStandardMaterial({ color: '#8f99a8', roughness: 0.9 }), 0, -0.075, 0, false);
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), matFloor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0.002;
  floorMesh.receiveShadow = true;
  scene3D.add(floorMesh);

  // ==================== PIERCED 4 WALLS WITH AUTO-CUTAWAY & SHADOW OCCLUDERS ====================
  // Build each wall with REAL openings for windows & doors + shadowProxy so cutaway walls still block sun everywhere except windows!
  wallGroups3D = {
    north: { full: new THREE.Group(), cut: new THREE.Group(), shadowProxy: new THREE.Group() },
    south: { full: new THREE.Group(), cut: new THREE.Group(), shadowProxy: new THREE.Group() },
    west: { full: new THREE.Group(), cut: new THREE.Group(), shadowProxy: new THREE.Group() },
    east: { full: new THREE.Group(), cut: new THREE.Group(), shadowProxy: new THREE.Group() }
  };
  Object.values(wallGroups3D).forEach(g => {
    scene3D.add(g.full);
    scene3D.add(g.cut);
    g.shadowProxy.visible = false;
    scene3D.add(g.shadowProxy);
  });

  function buildPiercedWall(side, wallKey, wallLen, isHorizontal, coordFixed, inwardSign) {
    const fullGrp = wallGroups3D[side].full;
    const cutGrp = wallGroups3D[side].cut;
    const shadowGrp = wallGroups3D[side].shadowProxy;

    // Collect openings along this wall in meters from start of inner span [0..wallLen]
    const openings = [];
    (room.windows || []).filter(w => w.wall === wallKey).forEach(w => {
      openings.push({
        kind: 'window',
        start: w.pos / 100,
        end: (w.pos + w.len) / 100,
        bottom: 0.92,
        top: 2.16
      });
    });
    (room.doors || []).filter(d => d.wall === wallKey).forEach(d => {
      openings.push({
        kind: 'door',
        start: d.pos / 100,
        end: (d.pos + d.len) / 100,
        bottom: 0,
        top: 2.08
      });
    });
    openings.sort((a, b) => a.start - b.start);

    // Helper to place a wall segment along local axis u in [-wt .. wallLen + wt]
    const addSeg = (grp, uStart, uEnd, yBottom, yTop, mat, thickness = wt, offsetNormal = 0, shadow = true) => {
      const segLen = uEnd - uStart;
      const segH = yTop - yBottom;
      if (segLen <= 0.002 || segH <= 0.002) return;
      const uMid = (uStart + uEnd) / 2 - wallLen / 2;
      const yMid = (yBottom + yTop) / 2;
      if (isHorizontal) {
        addBoxTo(grp, segLen, segH, thickness, mat, uMid, yMid, coordFixed + offsetNormal, shadow);
      } else {
        addBoxTo(grp, thickness, segH, segLen, mat, coordFixed + offsetNormal, yMid, uMid, shadow);
      }
    };

    const addShadowSeg = (grp, uStart, uEnd, yBottom, yTop, thickness = wt) => {
      const segLen = uEnd - uStart;
      const segH = yTop - yBottom;
      if (segLen <= 0.002 || segH <= 0.002) return;
      const uMid = (uStart + uEnd) / 2 - wallLen / 2;
      const yMid = (yBottom + yTop) / 2;
      if (isHorizontal) {
        addShadowBoxTo(grp, segLen, segH, thickness, uMid, yMid, coordFixed);
      } else {
        addShadowBoxTo(grp, thickness, segH, segLen, coordFixed, yMid, uMid);
      }
    };

    // Corner overlaps for North/South (extend by wt at both ends)
    const extStart = isHorizontal ? -wt : 0;
    const extEnd = isHorizontal ? wallLen + wt : wallLen;

    // Low cutaway stub
    addSeg(cutGrp, extStart, extEnd, 0, 0.12, matCutWall, wt, 0, false);
    openings.forEach(op => {
      if (op.kind === 'window') {
        addSeg(cutGrp, op.start, op.end, 0.12, 0.15, matWindowGlass, wt + 0.01, 0, false);
      } else {
        addSeg(cutGrp, op.start, op.end, 0.12, 0.135, matWood, wt + 0.01, 0, false);
      }
    });

    // Full pierced wall segments + shadowProxy (nur Fenster lassen Licht herein; Innentüren & Wände bleiben lichtdicht!)
    // Für shadowProxy auch West/Ost an den Ecken um wt überlappen lassen, damit kein Eck-Lichtspalt entsteht
    const shStart = -wt;
    const shEnd = wallLen + wt;
    let cursor = extStart;
    let shCursor = shStart;
    openings.forEach(op => {
      if (op.start > cursor) {
        addSeg(fullGrp, cursor, op.start, 0, rh, matWallActive);
      }
      if (op.start > shCursor) {
        addShadowSeg(shadowGrp, shCursor, op.start, 0, rh + 0.02);
      }
      // Below opening (spandrel / Brüstung)
      if (op.bottom > 0.005) {
        addSeg(fullGrp, op.start, op.end, 0, op.bottom, matWallActive);
        addShadowSeg(shadowGrp, op.start, op.end, 0, op.bottom);
      }
      // Above opening (lintel / Sturz)
      if (op.top < rh - 0.005) {
        addSeg(fullGrp, op.start, op.end, op.top, rh, matWallActive);
        addShadowSeg(shadowGrp, op.start, op.end, op.top, rh + 0.02);
      }

      const opLen = op.end - op.start;
      const opH = op.top - op.bottom;
      const uMid = (op.start + op.end) / 2 - wallLen / 2;

      if (op.kind === 'window') {
        // Window frame (outer ring + center mullion + sill + transparent glass + handle)
        addSeg(fullGrp, op.start, op.end, op.bottom, op.bottom + 0.055, matWinFrame, 0.075, 0, true);
        addSeg(fullGrp, op.start, op.end, op.top - 0.055, op.top, matWinFrame, 0.075, 0, true);
        addSeg(fullGrp, op.start, op.start + 0.055, op.bottom, op.top, matWinFrame, 0.075, 0, true);
        addSeg(fullGrp, op.end - 0.055, op.end, op.bottom, op.top, matWinFrame, 0.075, 0, true);
        // Center mullion (Mittelpfosten)
        addSeg(fullGrp, (op.start + op.end) / 2 - 0.02, (op.start + op.end) / 2 + 0.02, op.bottom + 0.05, op.top - 0.05, matWinFrame, 0.065, 0, true);
        // Auch bei ausgeblendeter Cutaway-Wand wirft der Fensterrahmen/Mittelpfosten Schatten
        addShadowSeg(shadowGrp, (op.start + op.end) / 2 - 0.02, (op.start + op.end) / 2 + 0.02, op.bottom + 0.05, op.top - 0.05, 0.065);
        // Interior windowsill (Fensterbank: im Bestand alt oder ab Phase 6 neu montiert)
        if (phaseIdx === 0 || phaseIdx >= 6) {
          addSeg(fullGrp, op.start - 0.05, op.end + 0.05, op.bottom - 0.035, op.bottom + 0.005, phaseIdx === 0 ? matOldWall : sillMat, wt + 0.08, inwardSign * 0.04, true);
        }
        // Transparent window glass (bei Putz-/Estrichphase mit blauer Schutzfolie abgeklebt)
        if (phaseIdx === 4 || phaseIdx === 5) {
          const foilMat = new THREE.MeshStandardMaterial({ color: '#bfdbfe', transparent: true, opacity: 0.55, roughness: 0.4, depthWrite: false });
          addSeg(fullGrp, op.start + 0.03, op.end - 0.03, op.bottom + 0.03, op.top - 0.03, foilMat, 0.015, inwardSign * 0.03, false);
        } else {
          addSeg(fullGrp, op.start + 0.05, op.end - 0.05, op.bottom + 0.05, op.top - 0.05, matWindowGlass, 0.015, 0, false);
        }
        // Window handle (Griff) on inside
        const handleOff = inwardSign * 0.055;
        if (isHorizontal) {
          addBoxTo(fullGrp, 0.02, 0.10, 0.03, matChrome, uMid + 0.045, op.bottom + opH * 0.45, coordFixed + handleOff, false);
        } else {
          addBoxTo(fullGrp, 0.03, 0.10, 0.02, matChrome, coordFixed + handleOff, op.bottom + opH * 0.45, uMid + 0.045, false);
        }
      } else if (op.kind === 'door') {
        // Innentür-Öffnung: lichtdichter Schatten-Blocker (Flur dahinter, kein direktes Sonnenlicht!)
        addShadowSeg(fullGrp, op.start, op.end, 0, op.top, 0.04);
        addShadowSeg(shadowGrp, op.start, op.end, 0, op.top, wt);
        if (phaseIdx >= 1 && phaseIdx <= 6) {
          // Baustellen-Staubschutztür (halbtransparente Folie + gelber Reißverschluss-Bogen)
          const dustMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', transparent: true, opacity: 0.52, roughness: 0.55, side: THREE.DoubleSide, depthWrite: false });
          const zipMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.45 });
          addSeg(fullGrp, op.start, op.end, 0.01, op.top, dustMat, 0.012, 0, false);
          addSeg(fullGrp, op.start + 0.12, op.start + 0.155, 0.05, op.top - 0.18, zipMat, 0.018, inwardSign * 0.008, false);
          addSeg(fullGrp, op.end - 0.155, op.end - 0.12, 0.05, op.top - 0.18, zipMat, 0.018, inwardSign * 0.008, false);
          addSeg(fullGrp, op.start + 0.12, op.end - 0.12, op.top - 0.21, op.top - 0.175, zipMat, 0.018, inwardSign * 0.008, false);
        } else {
          // Door Zarge (frame left, right, top)
          const zargeMat = phaseIdx === 0 ? new THREE.MeshStandardMaterial({ color: '#9c7c5c', roughness: 0.65 }) : matWhitePure;
          const leafMatNow = phaseIdx === 0 ? new THREE.MeshStandardMaterial({ color: '#8f6f4f', roughness: 0.65 }) : doorLeafMat;
          addSeg(fullGrp, op.start, op.start + 0.045, 0, op.top, zargeMat, wt + 0.03, 0, true);
          addSeg(fullGrp, op.end - 0.045, op.end, 0, op.top, zargeMat, wt + 0.03, 0, true);
          addSeg(fullGrp, op.start, op.end, op.top - 0.045, op.top, zargeMat, wt + 0.03, 0, true);

          // Slightly ajar door leaf (angelehntes Türblatt, ~26° into room)
          const leafW = opLen - 0.08;
          const leafH = op.top - 0.045;
          const hingeGroup = new THREE.Group();
          const innerFace = coordFixed + inwardSign * (wt / 2);
          if (isHorizontal) {
            hingeGroup.position.set(op.start + 0.04 - wallLen / 2, 0, innerFace);
            addBoxTo(hingeGroup, leafW, leafH, 0.04, leafMatNow, leafW / 2, leafH / 2 + 0.005, 0, true);
            addBoxTo(hingeGroup, 0.11, 0.025, 0.09, matMetalDark, leafW - 0.10, 1.02, 0, false);
            hingeGroup.rotation.y = inwardSign > 0 ? -0.45 : 0.45;
          } else {
            hingeGroup.position.set(innerFace, 0, op.start + 0.04 - wallLen / 2);
            addBoxTo(hingeGroup, 0.04, leafH, leafW, leafMatNow, 0, leafH / 2 + 0.005, leafW / 2, true);
            addBoxTo(hingeGroup, 0.09, 0.025, 0.11, matMetalDark, 0, 1.02, leafW - 0.10, false);
            hingeGroup.rotation.y = inwardSign > 0 ? 0.45 : -0.45;
          }
          fullGrp.add(hingeGroup);
        }
      }

      cursor = Math.max(cursor, op.end);
      shCursor = Math.max(shCursor, op.end);
    });

    if (cursor < extEnd) {
      addSeg(fullGrp, cursor, extEnd, 0, rh, matWallActive);
    }
    if (shCursor < shEnd) {
      addShadowSeg(shadowGrp, shCursor, shEnd, 0, rh + 0.02);
    }

    // Bestands-Wandfliesenspiegel (70er-Jahre bis 1,65 m) in Phase 0 in den Bädern
    if (phaseIdx === 0 && isBath) {
      let fc = 0;
      const tileOff = inwardSign * (wt / 2 + 0.006);
      openings.forEach(op => {
        if (op.start > fc) addSeg(fullGrp, fc, op.start, 0.005, 1.65, matOldTile, 0.01, tileOff, false);
        if (op.kind === 'window' && op.bottom > 0.05) {
          addSeg(fullGrp, op.start, op.end, 0.005, op.bottom - 0.03, matOldTile, 0.01, tileOff, false);
        }
        fc = Math.max(fc, op.end);
      });
      if (fc < wallLen) addSeg(fullGrp, fc, wallLen, 0.005, 1.65, matOldTile, 0.01, tileOff, false);
    }

    // Umlaufende Sockelleiste (nur im Bestand und ab Phase 7 Fertigböden)
    if (phaseIdx === 0 || phaseIdx >= 7) {
      const doorOps = openings.filter(o => o.kind === 'door');
      let skCur = 0;
      const skOffset = inwardSign * (wt / 2 + 0.009);
      const skMatNow = phaseIdx === 0 ? new THREE.MeshStandardMaterial({ color: '#8f6f4f', roughness: 0.7 }) : skMat;
      doorOps.forEach(d => {
        if (d.start > skCur) {
          addSeg(fullGrp, skCur, d.start, 0.002, 0.072, skMatNow, 0.018, skOffset, false);
        }
        skCur = Math.max(skCur, d.end);
      });
      if (skCur < wallLen) {
        addSeg(fullGrp, skCur, wallLen, 0.002, 0.072, skMatNow, 0.018, skOffset, false);
      }
    }

    // Blauer Randdämmstreifen rundum in Phase 5 (FBH & Estrich)
    if (phaseIdx === 5) {
      const rdsMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.7 });
      const rdsOff = inwardSign * (wt / 2 + 0.007);
      addSeg(fullGrp, 0, wallLen, 0.005, 0.13, rdsMat, 0.012, rdsOff, false);
    }

    // Hochgezogene Bitumen-Anschlusskehle (DIN 18533) rundum in Phase 2 in der Wohnküche
    if (phaseIdx === 2 && !isBath) {
      const bitOff = inwardSign * (wt / 2 + 0.007);
      addSeg(fullGrp, 0, wallLen, 0.005, 0.14, matBitumen, 0.012, bitOff, false);
    }
  }

  buildPiercedWall('north', 'top', rw, true, -rd / 2 - wt / 2, +1);
  buildPiercedWall('south', 'bottom', rw, true, rd / 2 + wt / 2, -1);
  buildPiercedWall('west', 'left', rd, false, -rw / 2 - wt / 2, +1);
  buildPiercedWall('east', 'right', rd, false, rw / 2 + wt / 2, -1);

  // Kamin im Bad EG
  if (room.chimney) {
    const ch = room.chimney;
    const chw = ch.w / 100, chd = ch.d / 100;
    const chx = (ch.x + ch.w / 2) / 100 - rw / 2;
    const chz = (ch.y + ch.d / 2) / 100 - rd / 2;
    addBox(chw, rh, chd, matWallActive, chx, rh / 2, chz);
  }

  // Trennwand bzw. HEB-Stahlträger am Wanddurchbruch in Wohnküche EG
  if (room.splitY) {
    const sz = room.splitY / 100 - rd / 2;
    const showBreakthroughNow = v.breakthrough && phaseIdx >= 1;
    if (showBreakthroughNow) {
      // Linker & rechter Wandpfeiler (je 60 cm)
      addBox(0.60, rh, 0.16, matWallActive, -rw / 2 + 0.30, rh / 2, sz);
      addBox(0.60, rh, 0.16, matWallActive, rw / 2 - 0.30, rh / 2, sz);
      // HEB-Doppel-T-Stahlträger
      const span = rw - 1.10;
      const beamY = 2.24;
      const matSteel = new THREE.MeshStandardMaterial({ color: phaseIdx <= 3 ? '#52525b' : '#3f3f46', roughness: 0.38, metalness: 0.72 });
      addBox(span, 0.025, 0.20, matSteel, 0, beamY - 0.09, sz); // Unterflansch
      addBox(span, 0.16, 0.025, matSteel, 0, beamY, sz);        // Steg
      addBox(span, 0.025, 0.20, matSteel, 0, beamY + 0.09, sz); // Oberflansch
      // Deckensturz über Stahlträger
      addBox(rw - 1.20, rh - (beamY + 0.10), 0.16, matWallActive, 0, beamY + 0.10 + (rh - (beamY + 0.10)) / 2, sz);

      // Phase 1 (Entkernung & Durchbruch): 4 rote Baustützen (Drehspindelstützen) + Holzbalken-Unterfangung!
      if (phaseIdx === 1) {
        const propRed = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42, metalness: 0.4 });
        const timberMat = new THREE.MeshStandardMaterial({ color: '#d4a36a', roughness: 0.8 });
        // Quer-Holzbalken unter Decke beidseits des Trägers
        addBox(span * 0.94, 0.10, 0.10, timberMat, 0, beamY - 0.16, sz - 0.34);
        addBox(span * 0.94, 0.10, 0.10, timberMat, 0, beamY - 0.16, sz + 0.34);
        [-0.95, 0.95].forEach(px => {
          [-0.34, 0.34].forEach(dz => {
            const pOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.35, 12), propRed);
            pOuter.position.set(px, 0.68, sz + dz);
            pOuter.castShadow = true;
            scene3D.add(pOuter);
            const pInner = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.95, 12), matChrome);
            pInner.position.set(px, 1.62, sz + dz);
            pInner.castShadow = true;
            scene3D.add(pInner);
            addBox(0.14, 0.015, 0.14, propRed, px, 0.01, sz + dz, false); // Fußplatte
            addBox(0.12, 0.015, 0.12, propRed, px, beamY - 0.22, sz + dz, false); // Kopfplatte
          });
        });
      }
      // Phase 4 (Putz): silberne Metall-Eckschutzschienen an Durchbruchs-Pfeilern
      if (phaseIdx === 4) {
        [-rw / 2 + 0.60, rw / 2 - 0.60].forEach(ex => {
          [-0.08, 0.08].forEach(ez => {
            addBox(0.016, beamY - 0.10, 0.016, matChrome, ex, (beamY - 0.10) / 2, sz + ez, false);
          });
        });
      }
    } else {
      // Geschlossene Trennwand mit verschiebbarer Innentür, Zarge & angelehntem Blatt
      const sd = getSplitDoor(room) || { pos: 155, len: 90 };
      const doorStart = sd.pos / 100;
      const doorW = sd.len / 100;
      const doorEnd = doorStart + doorW;
      const doorMid = doorStart + doorW / 2;
      if (doorStart > 0.01) {
        addBox(doorStart, rh, 0.16, matWallActive, -rw / 2 + doorStart / 2, rh / 2, sz);
      }
      if (rw - doorEnd > 0.01) {
        addBox(rw - doorEnd, rh, 0.16, matWallActive, -rw / 2 + doorEnd + (rw - doorEnd) / 2, rh / 2, sz);
      }
      addBox(doorW, rh - 2.08, 0.16, matWallActive, -rw / 2 + doorMid, 2.08 + (rh - 2.08) / 2, sz);

      if (phaseIdx === 0 || phaseIdx >= 7) {
        const zMat = phaseIdx === 0 ? new THREE.MeshStandardMaterial({ color: '#9c7c5c', roughness: 0.65 }) : matWhitePure;
        const lMat = phaseIdx === 0 ? new THREE.MeshStandardMaterial({ color: '#8f6f4f', roughness: 0.65 }) : doorLeafMat;
        addBox(0.045, 2.08, 0.18, zMat, -rw / 2 + doorStart + 0.022, 1.04, sz);
        addBox(0.045, 2.08, 0.18, zMat, -rw / 2 + doorEnd - 0.022, 1.04, sz);
        addBox(doorW, 0.045, 0.18, zMat, -rw / 2 + doorMid, 2.06, sz);
        const leafW = Math.max(0.30, doorW - 0.08);
        const innerDoorPivot = new THREE.Group();
        innerDoorPivot.position.set(-rw / 2 + doorStart + 0.045, 0, sz + 0.08);
        addBoxTo(innerDoorPivot, leafW, 2.03, 0.04, lMat, leafW / 2, 1.015, 0, true);
        addBoxTo(innerDoorPivot, 0.11, 0.025, 0.09, matMetalDark, Math.max(0.14, leafW - 0.10), 1.02, 0, false);
        innerDoorPivot.rotation.y = -0.52;
        scene3D.add(innerDoorPivot);
      }

      // Phase 0 (Bestand): Rot gestrichelte Abbruch-Markierung für geplanten Wanddurchbruch!
      if (phaseIdx === 0 && v.breakthrough) {
        const markRed = new THREE.MeshBasicMaterial({ color: '#ef4444' });
        const span = rw - 1.20;
        for (let sx = -span / 2; sx <= span / 2; sx += 0.24) {
          addBox(0.12, 0.025, 0.18, markRed, sx, 2.22, sz, false);
        }
        [-span / 2, span / 2].forEach(ex => {
          for (let sy = 0.15; sy <= 2.20; sy += 0.24) {
            addBox(0.025, 0.12, 0.18, markRed, ex, sy, sz, false);
          }
        });
      }
    }
  }

  // ==================== OBJECTS IN 3D (HIGH DETAIL – PHASENABHÄNGIG) ====================
  const objects = v.objects || [];
  let nightSpotCount = 0;

  // In Bauphasen 0–6: spezielle detaillierte Baustellen-Visualisierung statt fertiger Einrichtung;
  // in Phase 7 (boden_tueren): Bäder sanitär-fertig (ohne mobile Möbel/Geräte), Küche noch leer vor Küchenmontage;
  // in Phase 8 (fertig): komplette Endausstattung!
  if (phaseIdx <= 6) {
    build3DConstructionPhase({
      phaseIdx, room, v, objects, rw, rd, rh, wt, isBath, warm,
      addBox, addBoxTo, addInteriorLight,
      matWhitePure, matMetalDark, matChrome, matWood, matLedWarm,
      matGkbi, matOsb, matWaterproof, matBitumen, matConcrete, matGravel, matInsul, matFloorFinal
    });
  }

  const objectsToRender = phaseIdx === 8
    ? objects
    : (phaseIdx === 7
      ? objects.filter(o => o.type === 'led_spot' || (isBath && ['dusche', 'dusche_eck', 'halbhohe_mauer', 'wand_wc', 'dusch_wc', 'waschtisch', 'doppelwaschtisch', 'hthk'].includes(o.type)))
      : []);

  // Phase 7 Wohnküche: Fertige Eckventile & 400V-Herdanschlussdose an der freien Küchenwand zeigen
  if (phaseIdx === 7 && !isBath) {
    const zTop = objects.find(o => o.type === 'zeile_top');
    if (zTop) {
      const sx = (zTop.x + zTop.w * 0.45) / 100 - rw / 2;
      const sz2 = -rd / 2 + 0.03;
      addBox(0.03, 0.03, 0.06, matChrome, sx - 0.09, 0.56, sz2, false);
      addBox(0.03, 0.03, 0.06, matChrome, sx + 0.09, 0.56, sz2, false);
      addBox(0.055, 0.055, 0.05, new THREE.MeshStandardMaterial({ color: '#71717a', roughness: 0.5 }), sx, 0.48, sz2, false);
    }
    const ind = objects.find(o => o.type === 'induktion');
    if (ind) {
      const ix = (ind.x + ind.w / 2) / 100 - rw / 2;
      const iz = (ind.y + ind.d / 2) / 100 - rd / 2;
      const nearNorth = ind.y < 80;
      const nearWest = ind.x < 80;
      const hx = nearWest && !nearNorth ? (-rw / 2 + 0.025) : ix;
      const hz = nearNorth ? (-rd / 2 + 0.025) : iz;
      addBox(0.09, 0.09, 0.04, matWhitePure, hx, 0.45, hz, false);
    }
  }

  objectsToRender.forEach(o => {
    const ow = o.w / 100, od = o.d / 100, oh = (o.h || 85) / 100;
    const cx = (o.x + o.w / 2) / 100 - rw / 2;
    const cz = (o.y + o.d / 2) / 100 - rd / 2;

    // Deckenleuchten / Pendelleuchten
    if (o.type === 'led_spot') {
      const isPendant = /pendel|esstisch|insel|eckbank/i.test(o.name || '');
      const lampY = isPendant ? 1.88 : (rh - 0.04);
      if (isPendant) {
        addBox(0.014, rh - lampY, 0.014, matMetalDark, cx, lampY + (rh - lampY) / 2, cz, false);
        const shadeMat = new THREE.MeshStandardMaterial({
          color: '#27272a',
          emissive: '#f59e0b',
          emissiveIntensity: 0,
          roughness: 0.38
        });
        emissives.push({ mat: shadeMat, dayIntensity: 0, nightIntensity: 0.95, dayColor: '#27272a', nightColor: '#fef3c7' });
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 0.15, 20), shadeMat);
        shade.position.set(cx, lampY, cz);
        scene3D.add(shade);
      } else {
        const spotMat = new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: '#fde68a',
          emissiveIntensity: 0.12
        });
        emissives.push({ mat: spotMat, dayIntensity: 0.12, nightIntensity: 1.3 });
        const spotMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16), spotMat);
        spotMesh.position.set(cx, lampY, cz);
        scene3D.add(spotMesh);
      }
      addInteriorLight('#ffdca8', 1.1, 6.2, 1.4, cx, lampY - 0.12, cz);
      nightSpotCount++;
      return;
    }

    if (o.cat === 'elektro') return;

    // 1. KÜCHENZEILE & KOCHINSEL
    if (o.type === 'zeile_top' || o.type === 'insel') {
      const bodyH = oh - 0.14;
      const bodyY = 0.10 + bodyH / 2;
      // Prüfe ob zwei zeile_top-Schenkel eine nahtlose L-Ecke bilden (kein Z-Fighting / Überlappung an der Stoßkante!)
      const otherZeilen = o.type === 'zeile_top' ? objects.filter(oz => oz !== o && oz.type === 'zeile_top') : [];
      const touchesNorth = otherZeilen.some(oz => Math.abs((oz.y + oz.d) - o.y) <= 3 && oz.x < o.x + o.w - 2 && oz.x + oz.w > o.x + 2);
      const touchesSouth = otherZeilen.some(oz => Math.abs(oz.y - (o.y + o.d)) <= 3 && oz.x < o.x + o.w - 2 && oz.x + oz.w > o.x + 2);
      const touchesWest = otherZeilen.some(oz => Math.abs((oz.x + oz.w) - o.x) <= 3 && oz.y < o.y + o.d - 2 && oz.y + oz.d > o.y + 2);
      const touchesEast = otherZeilen.some(oz => Math.abs(oz.x - (o.x + o.w)) <= 3 && oz.y < o.y + o.d - 2 && oz.y + oz.d > o.y + 2);

      // Sockel + Korpus + durchgängige Arbeitsplatte
      const skL = touchesWest ? 0 : 0.02, skR = touchesEast ? 0 : 0.02;
      const skT = touchesNorth ? 0 : 0.04, skB = touchesSouth ? 0 : 0.04;
      addBox(ow - skL - skR, 0.10, od - skT - skB, matMetalDark, cx + (skL - skR) / 2, 0.05, cz + (skT - skB) / 2);
      addBox(ow, bodyH, od, matCabinet, cx, bodyY, cz);

      const padL = touchesWest ? 0 : 0.015, padR = touchesEast ? 0 : 0.015;
      const padT = touchesNorth ? 0 : 0.015, padB = touchesSouth ? 0 : 0.015;
      addBox(ow + padL + padR, 0.04, od + padT + padB, matCounter, cx + (padR - padL) / 2, oh - 0.02, cz + (padB - padT) / 2);

      // Schrankfugen & Griffe entlang der Front
      const alongX = ow >= od;
      const longLen = alongX ? ow : od;
      const modCount = Math.max(2, Math.round(longLen / 0.60));
      const modW = longLen / modCount;
      const frontSign = (o.type === 'zeile_top' && alongX && o.y < 30) ? +1
        : (o.type === 'zeile_top' && !alongX && (o.x + o.w) > room.w - 30) ? -1
        : +1;

      for (let i = 1; i < modCount; i++) {
        const u = -longLen / 2 + i * modW;
        if (alongX) {
          addBox(0.008, bodyH - 0.02, 0.008, matGroove, cx + u, bodyY, cz + frontSign * (od / 2 + 0.002), false);
        } else {
          addBox(0.008, bodyH - 0.02, 0.008, matGroove, cx + frontSign * (ow / 2 + 0.002), bodyY, cz + u, false);
        }
      }
      for (let i = 0; i < modCount; i++) {
        const u = -longLen / 2 + (i + 0.5) * modW;
        if (alongX) {
          addBox(0.14, 0.015, 0.022, matHandle, cx + u, oh - 0.11, cz + frontSign * (od / 2 + 0.012), false);
          // Schubladenfuge horizontal
          addBox(modW - 0.02, 0.006, 0.006, matGroove, cx + u, oh - 0.28, cz + frontSign * (od / 2 + 0.002), false);
        } else {
          addBox(0.022, 0.015, 0.14, matHandle, cx + frontSign * (ow / 2 + 0.012), oh - 0.11, cz + u, false);
          addBox(0.006, 0.006, modW - 0.02, matGroove, cx + frontSign * (ow / 2 + 0.002), oh - 0.28, cz + u, false);
        }
      }

      if (o.type === 'zeile_top') {
        const isHobLeg = /kochfeld/i.test(o.name || '') && otherZeilen.length > 0;
        if (isHobLeg) {
          // Induktionskochfeld mit Muldenlüfter auf dem L-Kochschenkel (keine doppelte Spüle!)
          const hW = alongX ? 0.78 : 0.48;
          const hD = alongX ? 0.48 : 0.78;
          addBox(hW, 0.016, hD, matMetalDark, cx, oh + 0.008, cz);
          addBox(alongX ? 0.14 : 0.34, 0.019, alongX ? 0.34 : 0.14, matChrome, cx, oh + 0.011, cz, false);
          const offs = alongX
            ? [[-0.23, -0.11], [-0.23, 0.11], [0.23, -0.11], [0.23, 0.11]]
            : [[-0.11, -0.23], [0.11, -0.23], [-0.11, 0.23], [0.11, 0.23]];
          offs.forEach(([dx, dz]) => {
            const ring = new THREE.Mesh(
              new THREE.RingGeometry(0.052, 0.065, 20),
              new THREE.MeshBasicMaterial({ color: '#71717a', side: THREE.DoubleSide })
            );
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(cx + dx, oh + 0.019, cz + dz);
            scene3D.add(ring);
          });
        } else {
          // Spüle + Schwanenhals-Armatur (bei L-Küche am Nordfenster zentriert)
          const sinkX = alongX ? (otherZeilen.length > 0 ? 0.0 : cx - ow * 0.16) : cx;
          const sinkZ = alongX ? cz : cz - od * 0.16;
          addBox(0.56, 0.022, 0.44, matMetalDark, sinkX, oh + 0.008, sinkZ);
          addBox(0.48, 0.012, 0.36, matChrome, sinkX, oh + 0.016, sinkZ, false);
          // Schwanenhals-Armatur (Steigrohr + Bogen + Auslauf)
          const tapX = alongX ? sinkX : sinkX + (frontSign < 0 ? 0.22 : -0.22);
          const tapZ = alongX ? sinkZ - frontSign * 0.20 : sinkZ;
          const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.28, 12), matChrome);
          pipe.position.set(tapX, oh + 0.15, tapZ);
          scene3D.add(pipe);
          const neckArc = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 10, 18, Math.PI), matChrome);
          neckArc.position.set(tapX, oh + 0.285, tapZ + (alongX ? frontSign * 0.085 : 0));
          if (alongX) neckArc.rotation.y = Math.PI / 2;
          scene3D.add(neckArc);
        }

        // Fensterschonende Oberschränke + LED-Unterbaulicht (nur wo KEIN Fenster liegt!)
        const isNorthZeile = alongX && o.y < 30;
        const isEastZeile = !alongX && (o.x + o.w) > room.w - 30;
        if (isNorthZeile || isEastZeile) {
          const wallKey = isNorthZeile ? 'top' : 'right';
          const baseStartCm = isNorthZeile ? o.x : o.y;
          const totalCm = isNorthZeile ? o.w : o.d;
          const segCm = 60;
          let addedUnderLight = false;
          for (let offset = 0; offset + 40 <= totalCm; offset += segCm) {
            const s0 = baseStartCm + offset;
            const s1 = Math.min(baseStartCm + totalCm, s0 + segCm);
            if (hasWindowOnWallSegment(room, wallKey, s0 - 6, s1 + 6)) continue;
            const segLenM = (s1 - s0) / 100 - 0.01;
            const midM = ((s0 + s1) / 2) / 100;
            if (isNorthZeile) {
              const ux = midM - rw / 2;
              const uz = -rd / 2 + 0.18;
              addBox(segLenM, 0.68, 0.35, matCabinet, ux, 1.84, uz);
              // LED-Unterbaulicht
              addBox(segLenM - 0.06, 0.014, 0.03, matLedWarm, ux, 1.495, uz + 0.06, false);
              if (!addedUnderLight) {
                addInteriorLight('#fde68a', 0.85, 3.2, 1.6, ux, 1.42, uz + 0.18);
                addedUnderLight = true;
              }
            } else {
              const uz = midM - rd / 2;
              const ux = rw / 2 - 0.18;
              addBox(0.35, 0.68, segLenM, matCabinet, ux, 1.84, uz);
              addBox(0.03, 0.014, segLenM - 0.06, matLedWarm, ux - 0.06, 1.495, uz, false);
              if (!addedUnderLight) {
                addInteriorLight('#fde68a', 0.85, 3.2, 1.6, ux - 0.18, 1.42, uz);
                addedUnderLight = true;
              }
            }
          }
        }
      } else {
        // Kochinsel: Induktionskochfeld mit zentralem Muldenlüfter (ohne Barhocker)
        addBox(0.80, 0.016, 0.52, matMetalDark, cx, oh + 0.009, cz);
        // Muldenlüfter-Gitter in der Mitte
        addBox(0.14, 0.019, 0.36, matChrome, cx, oh + 0.011, cz, false);
        // Kochzonen-Ringe links & rechts
        [-0.24, 0.24].forEach(dx => {
          [-0.12, 0.12].forEach(dz => {
            const ring = new THREE.Mesh(
              new THREE.RingGeometry(0.055, 0.068, 20),
              new THREE.MeshBasicMaterial({ color: '#71717a', side: THREE.DoubleSide })
            );
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(cx + dx, oh + 0.019, cz + dz);
            scene3D.add(ring);
          });
        });
      }
    } else if (o.type === 'waschturm') {
      // Detaillierter Waschturm: Waschmaschine (unten) + Zwischenbaurahmen + Wäschetrockner (oben)
      const wtGrp = new THREE.Group();
      wtGrp.position.set(cx, 0, cz);
      // Automatische Ausrichtung in den Raum (+Z ist lokal die Gerätefront)
      if (o.y <= 15 && o.x > 60) wtGrp.rotation.y = 0;          // steht in oberer Ecke neben WC → Front nach unten (+Z) in die Raummitte
      else if (o.x <= 25) wtGrp.rotation.y = Math.PI / 2;       // steht an linker Wand → Front nach rechts (+X)
      else if (o.x + o.w >= room.w - 25) wtGrp.rotation.y = -Math.PI / 2; // steht an rechter Wand → Front nach links (-X)
      else if (o.y + o.d >= room.d - 25) wtGrp.rotation.y = Math.PI;      // steht an unterer Wand → Front nach oben (-Z)
      else wtGrp.rotation.y = 0;                                // steht an oberer Wand → Front nach unten (+Z)

      const bw = Math.min(ow, od) - 0.02;
      const bd = Math.min(ow, od) - 0.02;
      const fz = bd / 2;
      const matDrum = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.2, metalness: 0.35 });
      const matDisp = new THREE.MeshStandardMaterial({ color: '#09090b', emissive: '#38bdf8', emissiveIntensity: 0.45 });
      emissives.push({ mat: matDisp, dayIntensity: 0.4, nightIntensity: 0.95 });

      const buildMachine = (baseY, isDryer) => {
        // Weißes Gehäuse (85 cm hoch)
        addBoxTo(wtGrp, bw, 0.85, bd, matWhitePure, 0, baseY + 0.425, 0);
        // Bedienblende oben
        addBoxTo(wtGrp, bw - 0.01, 0.13, 0.012, matCabinet, 0, baseY + 0.77, fz + 0.005, false);
        // Waschmittelschublade / Kondensatbehälter links
        addBoxTo(wtGrp, bw * 0.28, 0.09, 0.016, matWhitePure, -bw * 0.30, baseY + 0.77, fz + 0.009, false);
        addBoxTo(wtGrp, bw * 0.20, 0.015, 0.020, matGroove, -bw * 0.30, baseY + 0.74, fz + 0.012, false);
        // Programmwahlschalter mittig
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 16), matChrome);
        dial.rotation.x = Math.PI / 2;
        dial.position.set(0, baseY + 0.77, fz + 0.014);
        wtGrp.add(dial);
        // Kleines LED-Display rechts
        addBoxTo(wtGrp, 0.13, 0.048, 0.014, matDisp, bw * 0.26, baseY + 0.77, fz + 0.01, false);
        // Bullauge (Chrom-Ring + dunkle Glastür)
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.026, 24), isDryer ? matMetalDark : matChrome);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(0, baseY + 0.40, fz + 0.012);
        wtGrp.add(rim);
        const glassDoor = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.032, 24), matDrum);
        glassDoor.rotation.x = Math.PI / 2;
        glassDoor.position.set(0, baseY + 0.40, fz + 0.015);
        wtGrp.add(glassDoor);
      };

      // Sockel (3 cm) + Waschmaschine (0.03..0.88) + Zwischenbaurahmen (0.88..0.93) + Trockner (0.93..1.78)
      addBoxTo(wtGrp, bw - 0.04, 0.03, bd - 0.04, matMetalDark, 0, 0.015, 0, false);
      buildMachine(0.03, false);
      addBoxTo(wtGrp, bw, 0.05, bd + 0.01, matGroove, 0, 0.905, 0);
      addBoxTo(wtGrp, 0.18, 0.015, 0.02, matChrome, 0, 0.905, fz + 0.012, false); // Auszugsgriff
      buildMachine(0.93, true);
      scene3D.add(wtGrp);
    } else if (o.type === 'hochschrank' || o.type === 'einbauschrank' || o.type === 'hauswirtschaft') {
      addBox(ow, oh, od, matCabinet, cx, oh / 2, cz);
      // Schrankfugen & Griffe
      const faceEast = ow < od && o.x < 30;
      const faceWest = ow < od && (o.x + o.w) > room.w - 30;
      const alongZ = ow < od;
      const span = alongZ ? od : ow;
      const doorsN = Math.max(1, Math.round(span / 0.60));
      const dw = span / doorsN;
      for (let i = 1; i < doorsN; i++) {
        const u = -span / 2 + i * dw;
        if (alongZ) {
          const fx = faceWest ? cx - ow / 2 - 0.003 : cx + ow / 2 + 0.003;
          addBox(0.006, oh - 0.06, 0.008, matGroove, fx, oh / 2, cz + u, false);
        } else {
          addBox(0.008, oh - 0.06, 0.006, matGroove, cx + u, oh / 2, cz + od / 2 + 0.003, false);
        }
      }
      if (o.type === 'hochschrank') {
        // Eingebauter Backofen auf Griffhöhe mit Glasfront, Griff & Display
        const ox = faceEast ? cx + ow / 2 + 0.012 : (faceWest ? cx - ow / 2 - 0.012 : cx);
        const oz = alongZ ? cz : cz + od / 2 + 0.012;
        if (alongZ) {
          addBox(0.022, 0.58, 0.58, matMetalDark, ox, 1.18, oz);
          addBox(0.028, 0.025, 0.46, matChrome, ox + (faceEast ? 0.018 : -0.018), 1.38, oz, false);
          addBox(0.026, 0.04, 0.22, new THREE.MeshStandardMaterial({ color: '#09090b', emissive: '#38bdf8', emissiveIntensity: 0.45 }), ox + (faceEast ? 0.005 : -0.005), 1.44, oz, false);
        } else {
          addBox(0.58, 0.58, 0.022, matMetalDark, ox, 1.18, oz);
          addBox(0.46, 0.025, 0.028, matChrome, ox, 1.38, oz + 0.018, false);
        }
      } else if (o.type === 'hauswirtschaft') {
        // Bullauge für hochgebaute WM/TR andeuten
        const bx = faceEast ? cx + ow / 2 + 0.012 : (faceWest ? cx - ow / 2 - 0.012 : cx);
        const bz = alongZ ? cz : cz + od / 2 + 0.012;
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 22), matMetalDark);
        if (alongZ) {
          ring.rotation.z = Math.PI / 2;
          ring.position.set(bx, 1.05, bz);
        } else {
          ring.rotation.x = Math.PI / 2;
          ring.position.set(bx, 1.05, bz);
        }
        scene3D.add(ring);
      }
    } else if (o.type === 'esstisch') {
      // Tischplatte
      const topMat = black ? matCabinet : (warm ? matWood : matWhitePure);
      addBox(ow, 0.045, od, topMat, cx, oh - 0.022, cz);
      // Beine: Im Holzoptik-Modus MASSIVE Eichenholz-Beine + Holz-Zarge!
      const legMat = warm ? matWood : matMetalDark;
      const legSize = warm ? 0.085 : 0.05;
      const legH = oh - 0.045;
      const lx = ow / 2 - 0.10, lz = od / 2 - 0.10;
      addBox(legSize, legH, legSize, legMat, cx - lx, legH / 2, cz - lz);
      addBox(legSize, legH, legSize, legMat, cx + lx, legH / 2, cz - lz);
      addBox(legSize, legH, legSize, legMat, cx - lx, legH / 2, cz + lz);
      addBox(legSize, legH, legSize, legMat, cx + lx, legH / 2, cz + lz);
      if (warm) {
        // Holz-Zarge unter Tischplatte
        addBox(ow - 0.18, 0.075, 0.032, matWood, cx, oh - 0.08, cz - lz);
        addBox(ow - 0.18, 0.075, 0.032, matWood, cx, oh - 0.08, cz + lz);
        addBox(0.032, 0.075, od - 0.18, matWood, cx - lx, oh - 0.08, cz);
        addBox(0.032, 0.075, od - 0.18, matWood, cx + lx, oh - 0.08, cz);
      }

      // Stühle am Esstisch (kollisionsfrei: ragen NIEMALS in eine Eckbank oder Wand!)
      const addDiningChair = (chairXCm, chairYCm, faceDir) => {
        if (!isChairSpaceFree(chairXCm, chairYCm, 44, 44, room, objects, o.id)) return;
        const chx = chairXCm / 100 - rw / 2;
        const chz = chairYCm / 100 - rd / 2;
        const cLegMat = warm ? matWood : matMetalDark;
        const cSeatMat = matFabric;
        const chGrp = new THREE.Group();
        chGrp.position.set(chx, 0, chz);
        // Seat + 4 legs + backrest (backrest sits at -Z in local chair coords, facing +Z)
        addBoxTo(chGrp, 0.42, 0.045, 0.42, cSeatMat, 0, 0.46, 0);
        [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].forEach(([dx, dz]) => {
          addBoxTo(chGrp, 0.035, 0.45, 0.035, cLegMat, dx, 0.225, dz);
        });
        addBoxTo(chGrp, 0.42, 0.40, 0.045, warm ? matWood : matCabinet, 0, 0.67, -0.19);
        if (faceDir === 'south') chGrp.rotation.y = 0;
        else if (faceDir === 'north') chGrp.rotation.y = Math.PI;
        else if (faceDir === 'east') chGrp.rotation.y = Math.PI / 2;
        else if (faceDir === 'west') chGrp.rotation.y = -Math.PI / 2;
        scene3D.add(chGrp);
      };

      const colsX = Math.max(1, Math.min(3, Math.floor(o.w / 62)));
      for (let i = 0; i < colsX; i++) {
        const px = o.x + (i + 0.5) * (o.w / colsX);
        addDiningChair(px, o.y - 28, 'south');
        addDiningChair(px, o.y + o.d + 28, 'north');
      }
      const colsY = Math.max(1, Math.min(3, Math.floor(o.d / 62)));
      for (let i = 0; i < colsY; i++) {
        const py = o.y + (i + 0.5) * (o.d / colsY);
        addDiningChair(o.x - 28, py, 'east');
        addDiningChair(o.x + o.w + 28, py, 'west');
      }
    } else if (o.type === 'couchtisch') {
      const topMat = black ? matCabinet : (warm ? matWood : matWhitePure);
      const legMat = warm ? matWood : matMetalDark;
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(Math.min(ow, od) / 2, Math.min(ow, od) / 2, 0.042, 28),
        topMat
      );
      cyl.position.set(cx, oh - 0.021, cz);
      cyl.castShadow = true;
      cyl.receiveShadow = true;
      scene3D.add(cyl);
      const r = Math.min(ow, od) * 0.28;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        addBox(warm ? 0.055 : 0.04, oh - 0.042, warm ? 0.055 : 0.04, legMat, cx + Math.cos(a) * r, (oh - 0.042) / 2, cz + Math.sin(a) * r);
      }
    } else if (o.type === 'sofa') {
      // Webteppich unter/vor dem Sofa (sauber über Bodenbelag gegen Z-Fighting!)
      const rugW = od > ow ? Math.min(2.3, rw - 0.7) : Math.max(ow + 0.5, 2.0);
      const rugD = od > ow ? od + 0.45 : 1.75;
      const rugX = od > ow ? cx + ow * 0.68 : cx;
      const rugZ = od > ow ? cz : cz + od * 0.55;
      addBox(rugW, 0.012, rugD, matRug, rugX, 0.012, rugZ, false);

      // Sofa-Basis, Sitzpolster, Rücken- & Armlehnen
      addBox(ow, 0.36, od, matFabric, cx, 0.20, cz);
      // Füße
      [[-ow / 2 + 0.08, -od / 2 + 0.08], [ow / 2 - 0.08, -od / 2 + 0.08], [-ow / 2 + 0.08, od / 2 - 0.08], [ow / 2 - 0.08, od / 2 - 0.08]].forEach(([dx, dz]) => {
        addBox(0.05, 0.06, 0.05, warm ? matWood : matMetalDark, cx + dx, 0.03, cz + dz);
      });

      const cushionColors = black
        ? ['#52525b', '#a1a1aa', '#3f3f46']
        : (warm ? ['#d6d3d1', '#b45309', '#e7e5e4'] : ['#cbd5e1', '#64748b', '#e2e8f0']);
      if (od > ow) {
        addBox(0.22, 0.78, od, matFabric, cx - ow / 2 + 0.11, 0.41, cz);
        addBox(ow, 0.56, 0.18, matFabric, cx, 0.30, cz - od / 2 + 0.09);
        addBox(ow, 0.56, 0.18, matFabric, cx, 0.30, cz + od / 2 - 0.09);
        // 3 Dekokissen
        [-0.58, 0, 0.58].forEach((dz, idx) => {
          const cMat = new THREE.MeshStandardMaterial({ color: cushionColors[idx % cushionColors.length], roughness: 0.9 });
          const k = addBox(0.14, 0.34, 0.38, cMat, cx - ow / 2 + 0.30, 0.55, cz + dz);
          k.rotation.z = -0.18;
        });
      } else {
        addBox(ow, 0.78, 0.22, matFabric, cx, 0.41, cz - od / 2 + 0.11);
        addBox(0.18, 0.56, od, matFabric, cx - ow / 2 + 0.09, 0.30, cz);
        addBox(0.18, 0.56, od, matFabric, cx + ow / 2 - 0.09, 0.30, cz);
        [-0.55, 0, 0.55].forEach((dx, idx) => {
          const cMat = new THREE.MeshStandardMaterial({ color: cushionColors[idx % cushionColors.length], roughness: 0.9 });
          const k = addBox(0.38, 0.34, 0.14, cMat, cx + dx, 0.55, cz - od / 2 + 0.30);
          k.rotation.x = 0.18;
        });
      }
    } else if (o.type === 'lowboard') {
      // Lowboard / Sideboard — STRIKT KEIN FERNSEHER! Stattdessen Vase, Bücher & Tischleuchte
      const lbMat = warm ? matWood : matCabinet;
      const bodyH = oh - 0.10;
      addBox(ow, bodyH, od, lbMat, cx, 0.10 + bodyH / 2, cz);
      // 4 Füße
      [[-ow / 2 + 0.10, -od / 2 + 0.08], [ow / 2 - 0.10, -od / 2 + 0.08], [-ow / 2 + 0.10, od / 2 - 0.08], [ow / 2 - 0.10, od / 2 - 0.08]].forEach(([dx, dz]) => {
        addBox(0.04, 0.10, 0.04, warm ? matWood : matMetalDark, cx + dx, 0.05, cz + dz);
      });
      // Keramik-Vase links
      const vase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.075, 0.24, 18),
        new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.5 })
      );
      vase.position.set(cx - ow * 0.30, oh + 0.12, cz);
      vase.castShadow = true;
      scene3D.add(vase);
      // Deko-Zweige in der Vase
      const branchMat = new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.85 });
      [-0.03, 0.02].forEach((bx, i) => {
        const stem = addBox(0.012, 0.22, 0.012, branchMat, cx - ow * 0.30 + bx, oh + 0.30, cz, false);
        stem.rotation.z = i === 0 ? 0.22 : -0.18;
      });
      // Bücherstapel mittig
      addBox(0.24, 0.032, 0.17, new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 }), cx, oh + 0.016, cz);
      addBox(0.21, 0.028, 0.15, new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.7 }), cx + 0.01, oh + 0.046, cz);
      addBox(0.18, 0.024, 0.14, new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.7 }), cx - 0.01, oh + 0.072, cz);
      // Tischleuchte rechts (leuchtet warm im Nacht-Modus)
      const lx = cx + ow * 0.30;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.16, 16), matMetalDark);
      base.position.set(lx, oh + 0.08, cz);
      scene3D.add(base);
      const lampShadeMat = new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: '#f59e0b',
        emissiveIntensity: 0.08,
        roughness: 0.6
      });
      emissives.push({ mat: lampShadeMat, dayIntensity: 0.08, nightIntensity: 1.15 });
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.135, 0.18, 18),
        lampShadeMat
      );
      shade.position.set(lx, oh + 0.25, cz);
      scene3D.add(shade);
      addInteriorLight('#ffdca8', 0.9, 3.8, 1.6, lx, oh + 0.26, cz);
      nightSpotCount++;
    } else if (o.type === 'kaminofen') {
      // Funkenschutzplatte (vor und unter dem Ofen, sauber über Parkett)
      addBox(ow + 0.34, 0.008, od + 0.38, new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.25, metalness: 0.4 }), cx + 0.06, 0.008, cz + 0.06, false);
      // Ofenkorpus + Rauchrohr
      addBox(ow, oh, od, matMetalDark, cx, oh / 2 + 0.01, cz);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, rh - oh, 16), matMetalDark);
      pipe.position.set(cx, oh + (rh - oh) / 2, cz);
      scene3D.add(pipe);
      // Brennholzfach unten mit gestapelten Holzscheiten
      const logMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.85 });
      for (let i = 0; i < 4; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, od * 0.72, 10), logMat);
        log.rotation.x = Math.PI / 2;
        log.position.set(cx - 0.12 + i * 0.08, 0.12 + (i % 2) * 0.055, cz + 0.06);
        scene3D.add(log);
      }
      // Sichtscheibe mit Gluteffekt
      const fireMat = new THREE.MeshStandardMaterial({
        color: '#f97316',
        emissive: '#ea580c',
        emissiveIntensity: 0.75
      });
      emissives.push({ mat: fireMat, dayIntensity: 0.75, nightIntensity: 1.9 });
      addBox(ow * 0.56, 0.36, 0.03, fireMat, cx, 0.66, cz + od / 2 + 0.014, false);
      addInteriorLight('#fb923c', 1.35, 5.2, 1.5, cx, 0.68, cz + od / 2 + 0.25);
    } else if (o.type === 'eckbank' || o.type === 'sitzbank') {
      const bankMat = warm ? matWood : matCabinet;
      addBox(ow, 0.40, od, bankMat, cx, 0.20, cz);
      addBox(ow - 0.03, 0.06, od - 0.03, matFabric, cx, 0.432, cz);
      if (o.type === 'eckbank') {
        const backH = 0.46;
        const backY = 0.42 + backH / 2;
        if (od > ow) {
          // Hochkant-Schenkel: Rückenlehne automatisch zur näheren Seitenwand
          const backX = cx >= 0 ? (cx + ow / 2 - 0.05) : (cx - ow / 2 + 0.05);
          addBox(0.09, backH, od, bankMat, backX, backY, cz);
          addBox(0.04, backH - 0.08, od - 0.06, matFabric, cx >= 0 ? (backX - 0.05) : (backX + 0.05), backY, cz);
        } else {
          // Quer-Schenkel: Rückenlehne nach Nord oder (bei rot === 180) nach Süd
          const southFacing = o.rot === 180;
          const backZ = southFacing ? (cz + od / 2 - 0.05) : (cz - od / 2 + 0.05);
          addBox(ow, backH, 0.09, bankMat, cx, backY, backZ);
          addBox(ow - 0.06, backH - 0.08, 0.04, matFabric, cx, backY, southFacing ? (backZ - 0.05) : (backZ + 0.05));
        }
      }
    } else if (o.type === 'dusche' || o.type === 'dusche_eck') {
      // Bodengleiche Duschfläche + Edelstahl-Duschrinne
      addBox(ow, 0.026, od, new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.34 }), cx, 0.015, cz);
      addBox(ow * 0.65, 0.01, 0.07, matChrome, cx, 0.032, cz - od * 0.34, false);
      // Regendusche (Steigrohr, Thermostat, großer Kopfbrauseteller)
      const colZ = cz - od / 2 + 0.07;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.28, 12), matMetalDark);
      col.position.set(cx, 1.54, colZ);
      scene3D.add(col);
      // Thermostat-Armatur
      addBox(0.24, 0.045, 0.06, matChrome, cx, 1.05, colZ + 0.02);
      // Ausleger & Regenduschkopf
      addBox(0.022, 0.022, 0.32, matMetalDark, cx, 2.18, colZ + 0.16);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 22), matMetalDark);
      head.position.set(cx, 2.16, colZ + 0.30);
      scene3D.add(head);
      // Beleuchtete Dusch-Nische in der nächstgelegenen Wand
      const nearEast = (o.x + o.w) >= room.w - 20;
      const nearWest = o.x <= 20;
      const nicheMat = new THREE.MeshStandardMaterial({ color: black ? '#27272a' : (warm ? '#d6cfc4' : '#cbd5e1'), roughness: 0.5 });
      if (nearEast) {
        addBox(0.04, 0.32, 0.52, nicheMat, cx + ow / 2 - 0.02, 1.32, cz, false);
        addBox(0.02, 0.02, 0.46, matLedWarm, cx + ow / 2 - 0.03, 1.46, cz, false);
        addInteriorLight('#fde68a', 0.55, 2.2, 1.8, cx + ow / 2 - 0.15, 1.35, cz);
      } else if (nearWest) {
        addBox(0.04, 0.32, 0.52, nicheMat, cx - ow / 2 + 0.02, 1.32, cz, false);
        addBox(0.02, 0.02, 0.46, matLedWarm, cx - ow / 2 + 0.03, 1.46, cz, false);
        addInteriorLight('#fde68a', 0.55, 2.2, 1.8, cx - ow / 2 + 0.15, 1.35, cz);
      }
    } else if (o.type === 'halbhohe_mauer') {
      // ZWINGEND: Reinweiße halbhohe Duschmauer (#ffffff, ohne Glasaufsatz)
      // Im Modus "Warm mit Eiche": bündige Eichen-Abdeckplatte (ohne Überstand); in Weiß & Schwarz: gar keine Abdeckplatte!
      const wallH = 1.28;
      if (warm) {
        const capH = 0.028;
        addBox(ow, wallH - capH, od, matWhitePure, cx, (wallH - capH) / 2, cz);
        addBox(ow, capH, od, matWood, cx, wallH - capH / 2, cz);
      } else {
        addBox(ow, wallH, od, matWhitePure, cx, wallH / 2, cz);
      }
    } else if (o.type === 'wand_wc' || o.type === 'dusch_wc') {
      // ZWINGEND: Realistisches Geberit Wand-WC (D-Form, schwebend, spülrandlos) + reinweißer Duofix-Vorwandkasten (#ffffff) inkl. Ablage & Geberit Sigma20 2-Tasten-Drückerplatte
      const againstTop = o.y <= 25 && o.d >= o.w;
      const againstBottom = (o.y + o.d) >= (room.d - 25) && o.d >= o.w;
      const againstRight = !againstTop && !againstBottom && (o.x + o.w) >= (room.w - 25);
      const againstLeft = !againstTop && !againstBottom && o.x <= 25;

      const boxH = 1.16;
      const spanW = Math.min(ow, od);
      const matCeramic = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.14, metalness: 0.04 });
      const matSeam = new THREE.MeshStandardMaterial({ color: '#d4d4d8', roughness: 0.55 });

      const wcGrp = new THREE.Group();
      if (againstRight) {
        wcGrp.position.set(cx + ow / 2, 0, cz);
        wcGrp.rotation.y = -Math.PI / 2;
      } else if (againstBottom) {
        wcGrp.position.set(cx, 0, cz + od / 2);
        wcGrp.rotation.y = Math.PI;
      } else if (againstLeft) {
        wcGrp.position.set(cx - ow / 2, 0, cz);
        wcGrp.rotation.y = Math.PI / 2;
      } else {
        wcGrp.position.set(cx, 0, cz - od / 2);
        wcGrp.rotation.y = 0;
      }

      // 1. Geberit Duofix Vorwandkasten (reinweiß #ffffff):
      // Im Modus "Warm mit Eiche" mit bündiger Eichen-Abdeckplatte (ohne Überstand); in Weiß & Schwarz ohne Abdeckplatte!
      const vwDepth = 0.19;
      if (warm) {
        const capH = 0.028;
        addBoxTo(wcGrp, spanW + 0.24, boxH - capH, vwDepth, matWhitePure, 0, (boxH - capH) / 2, vwDepth / 2);
        addBoxTo(wcGrp, spanW + 0.24, capH, vwDepth, matWood, 0, boxH - capH / 2, vwDepth / 2);
      } else {
        addBoxTo(wcGrp, spanW + 0.24, boxH, vwDepth, matWhitePure, 0, boxH / 2, vwDepth / 2);
      }

      // 2. Minimalistische Geberit 2-Tasten-Drückerplatte (streng gestaffelte Z-Ebenen, 0 % Z-Fighting)
      const plateY = 0.96;
      addBoxTo(wcGrp, 0.246, 0.162, 0.009, matWhitePure, 0, plateY, vwDepth + 0.0045, false);
      // Dezenter feiner Chrom-Rahmen (sauber hinter der weißen Platte)
      addBoxTo(wcGrp, 0.252, 0.168, 0.005, matChrome, 0, plateY, vwDepth + 0.0025, false);
      // 2 minimalistische runde Spültasten (sauber auf der Frontfläche vwDepth + 0.009 aufgesetzt)
      const btnFrontZ = vwDepth + 0.009;
      [
        { x: -0.044, r: 0.032 },
        { x: 0.048, r: 0.022 }
      ].forEach(({ x, r }) => {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.004, r + 0.004, 0.003, 24), matChrome);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x, plateY, btnFrontZ + 0.0015);
        wcGrp.add(ring);
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.004, 24), matWhitePure);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(x, plateY, btnFrontZ + 0.0035);
        wcGrp.add(btn);
      });

      // 3. Minimalistisches, schwebendes Geberit Wand-WC (ein einziges nahtloses D-Form-Mesh – 100 % flimmerfrei!)
      const zBack = vwDepth + 0.002; // 2 mm Luft zur Vorwand verhindert Z-Fighting an der Rückseite
      const bowlW = 0.35;
      const bowlLen = 0.49;

      // Helper: Erzeugt eine saubere, geschlossene D-Form-Kontur (hinten gerade, vorne perfekt rund)
      const makeDShape = (width, totalLen) => {
        const r = width / 2;
        const straightLen = Math.max(0.04, totalLen - r);
        const sh = new THREE.Shape();
        sh.moveTo(-r, 0);
        sh.lineTo(r, 0);
        sh.lineTo(r, straightLen);
        sh.absarc(0, straightLen, r, 0, Math.PI, false);
        sh.lineTo(-r, 0);
        return sh;
      };

      const makeExtrudedD = (width, totalLen, depthY, bevelT, bevelS) => {
        const geo = new THREE.ExtrudeGeometry(makeDShape(width, totalLen), {
          depth: depthY,
          bevelEnabled: true,
          bevelThickness: bevelT,
          bevelSize: bevelS,
          bevelSegments: 4,
          curveSegments: 28
        });
        // ExtrudeGeometry extrudiert entlang +Z; um +90° um X gedreht zeigt Shape-Y nach +Z (nach vorne) und Extrude-Depth nach -Y!
        geo.rotateX(Math.PI / 2);
        return geo;
      };

      // Monolithischer Keramik-Korpus (1 einziges Mesh, sanfte Kanten, 14,5 cm schwebend über dem Boden)
      const bodyGeo = makeExtrudedD(bowlW - 0.024, bowlLen - 0.012, 0.225, 0.018, 0.012);
      const bodyMesh = new THREE.Mesh(bodyGeo, matCeramic);
      // Oberkante des Korpus (inkl. oberem Bevel 0.018) liegt bei y = 0.405, Unterkante bei y = 0.144
      bodyMesh.position.set(0, 0.387, zBack);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      wcGrp.add(bodyMesh);

      // 4. Minimalistischer flacher Slim-Deckel (1 einziges glattes D-Form-Mesh, sauber 4 mm über Korpus schwebend – 0 % Überlappung!)
      const isDuschWc = o.type === 'dusch_wc';
      const lidOffsetZ = isDuschWc ? 0.028 : 0.0;
      const lidGeo = makeExtrudedD(bowlW - 0.010, bowlLen - 0.008 - lidOffsetZ, 0.014, 0.005, 0.005);
      const lidMesh = new THREE.Mesh(lidGeo, matCeramic);
      // Unterkante Deckel: 0.428 - 0.014 - 0.005 = 0.409 (exakt 4 mm klare Schattenfuge über Korpus 0.405!)
      lidMesh.position.set(0, 0.428, zBack + lidOffsetZ);
      lidMesh.castShadow = true;
      lidMesh.receiveShadow = true;
      wcGrp.add(lidMesh);

      // 5. Geberit AquaClean Dusch-WC: dezente, komplett kollisionsfreie Design-Leiste hinter dem Deckel
      if (isDuschWc) {
        addBoxTo(wcGrp, bowlW - 0.006, 0.020, 0.020, matChrome, 0, 0.420, zBack + 0.011, false);
        addBoxTo(wcGrp, 0.18, 0.008, 0.014, matLedWarm, 0, 0.136, zBack + 0.06, false);
      }

      scene3D.add(wcGrp);
    } else if (o.type === 'waschtisch' || o.type === 'doppelwaschtisch') {
      // Schwebender Waschtisch mit Schubladenfuge, Keramikbecken, Armatur & LED-Spiegel
      const isDouble = o.type === 'doppelwaschtisch';
      const vanMat = warm ? matWood : matCabinet;
      addBox(ow, 0.48, od, vanMat, cx, 0.59, cz);
      const againstLeft = o.x <= 25 && o.d > o.w;
      const againstRight = (o.x + o.w) >= (room.w - 25) && o.d > o.w;
      const againstBottom = !againstLeft && !againstRight && (o.y + o.d) > (room.d - 25);
      const alongZ = againstLeft || againstRight;

      // Schubladenfuge
      if (alongZ) {
        addBox(0.008, 0.008, od - 0.02, matGroove, cx + (againstLeft ? ow / 2 + 0.003 : -ow / 2 - 0.003), 0.59, cz, false);
      } else {
        addBox(ow - 0.02, 0.008, 0.008, matGroove, cx, 0.59, cz + (againstBottom ? -od / 2 - 0.003 : od / 2 + 0.003), false);
      }

      // Becken + Armaturen (1 oder 2)
      const basinOffsets = isDouble ? [-0.32, 0.32] : [0];
      basinOffsets.forEach(off => {
        const bx = alongZ ? cx : cx + off;
        const bz = alongZ ? cz + off : cz;
        const bw = alongZ ? ow * 0.76 : (isDouble ? 0.50 : ow * 0.76);
        const bd = alongZ ? (isDouble ? 0.50 : od * 0.76) : od * 0.76;
        addBox(bw, 0.11, bd, matWhitePure, bx, 0.885, bz);
        addBox(bw - 0.08, 0.015, bd - 0.08, new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25 }), bx, 0.935, bz, false);
        // Chrom-Armatur
        const tx = againstLeft ? bx - bw * 0.34 : (againstRight ? bx + bw * 0.34 : bx);
        const tz = alongZ ? bz : (againstBottom ? bz + bd * 0.34 : bz - bd * 0.34);
        addBox(0.025, 0.12, 0.025, matChrome, tx, 0.99, tz, false);
        addBox(alongZ ? 0.09 : 0.022, 0.022, alongZ ? 0.022 : 0.09, matChrome, tx + (againstLeft ? 0.04 : (againstRight ? -0.04 : 0)), 1.04, tz + (alongZ ? 0 : (againstBottom ? -0.04 : 0.04)), false);
      });

      // Hinterleuchteter LED-Spiegel
      const mirrorMat = new THREE.MeshStandardMaterial({
        color: '#dbeafe',
        emissive: '#fde68a',
        emissiveIntensity: 0,
        roughness: 0.12,
        metalness: 0.65
      });
      emissives.push({ mat: mirrorMat, dayIntensity: 0, nightIntensity: 0.35 });
      if (againstLeft) {
        addBox(0.014, 0.84, od * 0.96, matLedWarm, cx - ow / 2 + 0.01, 1.56, cz, false);
        addBox(0.028, 0.78, od * 0.90, mirrorMat, cx - ow / 2 + 0.032, 1.56, cz, false);
        addInteriorLight('#fef3c7', 0.85, 3.2, 1.6, cx - ow / 2 + 0.28, 1.56, cz);
      } else if (againstRight) {
        addBox(0.014, 0.84, od * 0.96, matLedWarm, cx + ow / 2 - 0.01, 1.56, cz, false);
        addBox(0.028, 0.78, od * 0.90, mirrorMat, cx + ow / 2 - 0.032, 1.56, cz, false);
        addInteriorLight('#fef3c7', 0.85, 3.2, 1.6, cx + ow / 2 - 0.28, 1.56, cz);
      } else {
        const backZ = (o.y + o.d) > room.d - 25 ? cz + od / 2 - 0.01 : cz - od / 2 + 0.01;
        const mirrorOff = (o.y + o.d) > room.d - 25 ? -0.022 : 0.022;
        addBox(ow * 0.96, 0.84, 0.014, matLedWarm, cx, 1.56, backZ, false);
        addBox(ow * 0.90, 0.78, 0.028, mirrorMat, cx, 1.56, backZ + mirrorOff, false);
        addInteriorLight('#fef3c7', 0.85, 3.2, 1.6, cx, 1.56, backZ + mirrorOff * 12);
      }
    } else if (o.type === 'wanne') {
      // Hohl ausgearbeitete Badewanne (Boden + 4 Wandungen + Armatur)
      const rim = 0.085;
      addBox(ow, 0.14, od, matWhitePure, cx, 0.07, cz); // Boden
      addBox(ow, oh - 0.14, rim, matWhitePure, cx, 0.14 + (oh - 0.14) / 2, cz - od / 2 + rim / 2); // Nordwand
      addBox(ow, oh - 0.14, rim, matWhitePure, cx, 0.14 + (oh - 0.14) / 2, cz + od / 2 - rim / 2); // Südwand
      addBox(rim, oh - 0.14, od - rim * 2, matWhitePure, cx - ow / 2 + rim / 2, 0.14 + (oh - 0.14) / 2, cz); // Westwand
      addBox(rim, oh - 0.14, od - rim * 2, matWhitePure, cx + ow / 2 - rim / 2, 0.14 + (oh - 0.14) / 2, cz); // Ostwand
      // Ablauf (Chrom)
      const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.01, 16), matChrome);
      drain.position.set(cx, 0.145, cz);
      scene3D.add(drain);
      // Wannenarmatur
      addBox(0.04, 0.16, 0.04, matChrome, cx - (ow > od ? 0 : ow / 2 - 0.06), oh + 0.08, cz - (ow > od ? od / 2 - 0.06 : 0));
      addBox(0.14, 0.025, 0.03, matChrome, cx - (ow > od ? 0 : ow / 2 - 0.12), oh + 0.14, cz - (ow > od ? od / 2 - 0.06 : 0));
    } else if (o.type === 'hthk') {
      // Sprossen-Handtuchheizkörper mit Handtuch
      const baseY = 0.45;
      const alongZ = od > ow;
      const span = alongZ ? od : ow;
      const tubeMat = matMetalDark;
      // 2 vertikale Sammelrohre
      if (alongZ) {
        addBox(0.032, oh, 0.032, tubeMat, cx, baseY + oh / 2, cz - span / 2 + 0.02);
        addBox(0.032, oh, 0.032, tubeMat, cx, baseY + oh / 2, cz + span / 2 - 0.02);
        for (let i = 0; i < 12; i++) {
          const ry = baseY + 0.08 + i * ((oh - 0.16) / 11);
          addBox(0.022, 0.022, span - 0.04, tubeMat, cx, ry, cz, false);
        }
        // Gefaltetes Handtuch über mittlerer Sprosse
        const towelMat = new THREE.MeshStandardMaterial({ color: black ? '#3f3f46' : (warm ? '#e7e5e4' : '#f1f5f9'), roughness: 0.92 });
        addBox(0.055, 0.42, span * 0.56, towelMat, cx + (o.x < 30 ? 0.025 : -0.025), baseY + oh * 0.56, cz);
      } else {
        addBox(0.032, oh, 0.032, tubeMat, cx - span / 2 + 0.02, baseY + oh / 2, cz);
        addBox(0.032, oh, 0.032, tubeMat, cx + span / 2 - 0.02, baseY + oh / 2, cz);
        for (let i = 0; i < 12; i++) {
          const ry = baseY + 0.08 + i * ((oh - 0.16) / 11);
          addBox(span - 0.04, 0.022, 0.022, tubeMat, cx, ry, cz, false);
        }
        const towelMat = new THREE.MeshStandardMaterial({ color: black ? '#3f3f46' : (warm ? '#e7e5e4' : '#f1f5f9'), roughness: 0.92 });
        addBox(span * 0.56, 0.42, 0.055, towelMat, cx, baseY + oh * 0.56, cz + (o.y <= 25 ? 0.025 : -0.025));
      }
    }
  });

  // Fallback-Grundbeleuchtung im Nacht-Modus, falls kein Deckenauslass platziert ist
  if (nightSpotCount === 0) {
    addInteriorLight('#ffdca8', 1.1, Math.max(rw, rd) * 1.4, 1.4, 0, rh - 0.25, 0);
  }

  // ==================== ANIMIERTE AVATARE (NUR IM ENDZUSTAND – IN BAUPHASEN OHNE AVATARE!) ====================
  if (phaseIdx === 8) {
    build3DAvatars(room, objects, rw, rd, warm);
  } else {
    avatarsGroup3D = null;
    avatarRoots3D = [];
    avatarAnimators3D = [];
  }

  update3DSunLighting();
  updateWallCutaway();
}

// ==================== DETAILLIERTE 3D-BAUPHASEN-GEOMETRIE (PHASEN 0–6, OHNE AVATARE) ====================
function build3DConstructionPhase(cfg) {
  const {
    phaseIdx, room, v, objects, rw, rd, rh, isBath,
    addBox, addBoxTo, addInteriorLight,
    matWhitePure, matMetalDark, matChrome, matWood,
    matGkbi, matOsb, matWaterproof, matBitumen, matConcrete, matGravel, matInsul, matFloorFinal
  } = cfg;

  const matYellow = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.45 });
  const matOrange = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.42 });
  const matRedPipe = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 });
  const matBluePipe = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.45 });
  const matGeberitBlue = new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.38, metalness: 0.35 });
  const matHtGrey = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.45 });
  const matGalv = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.34, metalness: 0.72 });
  const matTimber = new THREE.MeshStandardMaterial({ color: '#a87d4e', roughness: 0.85 });
  const matDryerBlue = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.45 });
  const matOldCeram = new THREE.MeshStandardMaterial({ color: '#d8d4c4', roughness: 0.42 });

  const objPos = (o) => ({
    ow: o.w / 100, od: o.d / 100, oh: (o.h || 85) / 100,
    cx: (o.x + o.w / 2) / 100 - rw / 2,
    cz: (o.y + o.d / 2) / 100 - rd / 2
  });

  // Hilfs-Prop: Gelber LED-Baustrahler auf Stativ
  const addWorkLight = (x, z) => {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.65, 8), matYellow);
      leg.position.set(Math.cos(a) * 0.16, 0.30, Math.sin(a) * 0.16);
      leg.rotation.z = -Math.cos(a) * 0.45;
      leg.rotation.x = Math.sin(a) * 0.45;
      grp.add(leg);
    }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 1.05, 10), matMetalDark);
    pole.position.set(0, 1.02, 0);
    grp.add(pole);
    addBoxTo(grp, 0.30, 0.03, 0.03, matYellow, 0, 1.56, 0, false);
    const bulbMat = new THREE.MeshStandardMaterial({ color: '#fffbeb', emissive: '#fef08a', emissiveIntensity: 1.4 });
    [-0.10, 0.10].forEach(lx => {
      addBoxTo(grp, 0.14, 0.11, 0.07, matYellow, lx, 1.62, 0);
      addBoxTo(grp, 0.11, 0.08, 0.012, bulbMat, lx, 1.62, 0.038, false);
    });
    scene3D.add(grp);
    addInteriorLight('#fef3c7', 1.15, 5.8, 1.5, x, 1.65, z + 0.15);
  };

  // Hilfs-Prop: Bautrockner
  const addDehumidifier = (x, z) => {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    addBoxTo(grp, 0.42, 0.62, 0.38, matDryerBlue, 0, 0.34, 0);
    addBoxTo(grp, 0.34, 0.24, 0.02, matMetalDark, 0, 0.44, 0.195, false); // Lüftungsgitter
    addBoxTo(grp, 0.30, 0.06, 0.02, matWhitePure, 0, 0.16, 0.195, false); // Wassertank
    // Griff & Räder
    addBoxTo(grp, 0.44, 0.025, 0.025, matMetalDark, 0, 0.78, -0.15, false);
    [-0.20, 0.20].forEach(rx => {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12), matMetalDark);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(rx, 0.06, -0.14);
      grp.add(wh);
    });
    scene3D.add(grp);
  };

  // Hilfs-Prop: Bauschutt-BigBag
  const addBigBag = (x, z, w = 0.62) => {
    addBox(w, 0.56, w, new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.85 }), x, 0.28, z);
    addBox(w - 0.06, 0.10, w - 0.06, matGravel, x, 0.57, z);
    // Blaue Hebeschlaufen
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz2]) => {
      addBox(0.03, 0.16, 0.03, matBluePipe, x + sx * (w / 2 - 0.04), 0.62, z + sz2 * (w / 2 - 0.04), false);
    });
  };

  // Hilfsfunktion: Orientierung eines WC-Objekts zur Wand
  const createWcGroup = (o) => {
    const { ow, od, cx, cz } = objPos(o);
    const againstTop = o.y <= 25 && o.d >= o.w;
    const againstBottom = (o.y + o.d) >= (room.d - 25) && o.d >= o.w;
    const againstRight = !againstTop && !againstBottom && (o.x + o.w) >= (room.w - 25);
    const againstLeft = !againstTop && !againstBottom && o.x <= 25;
    const grp = new THREE.Group();
    if (againstRight) { grp.position.set(cx + ow / 2, 0, cz); grp.rotation.y = -Math.PI / 2; }
    else if (againstBottom) { grp.position.set(cx, 0, cz + od / 2); grp.rotation.y = Math.PI; }
    else if (againstLeft) { grp.position.set(cx - ow / 2, 0, cz); grp.rotation.y = Math.PI / 2; }
    else { grp.position.set(cx, 0, cz - od / 2); grp.rotation.y = 0; }
    return { grp, spanW: Math.min(ow, od) };
  };

  // ==================== PHASE 0: ALTBAU-BESTAND, SCHADSTOFFPROBEN & AUFMASS ====================
  if (phaseIdx === 0) {
    // 1. Kreuzlinienlaser auf Stativ in der Raummitte
    const lx = 0, lz = isBath ? 0.15 : -1.25;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.15, 8), matYellow);
      leg.position.set(lx + Math.cos(a) * 0.22, 0.54, lz + Math.sin(a) * 0.22);
      leg.rotation.z = -Math.cos(a) * 0.34;
      leg.rotation.x = Math.sin(a) * 0.34;
      scene3D.add(leg);
    }
    addBox(0.11, 0.13, 0.11, matRedPipe, lx, 1.14, lz);
    // Feine rote 360°-Laserlinie (Meterriss auf 1,00 m Höhe) rund um den Raum
    const laserMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
    addBox(rw - 0.04, 0.008, 0.008, laserMat, 0, 1.14, -rd / 2 + 0.015, false);
    addBox(0.008, 0.008, rd - 0.04, laserMat, -rw / 2 + 0.015, 1.14, 0, false);
    addBox(0.008, 0.008, rd - 0.04, laserMat, rw / 2 - 0.015, 1.14, 0, false);

    // 2. TRGS-519 Probenahme-Koffer + gelb-schwarze Proben-Marker an Fliesenkleber/Putz/Boden
    const kx = isBath ? -rw / 2 + 0.42 : -rw / 2 + 0.55;
    const kz = isBath ? rd / 2 - 0.55 : -rd / 2 + 1.55;
    addBox(0.42, 0.15, 0.30, matMetalDark, kx, 0.075, kz);
    addBox(0.38, 0.025, 0.04, matYellow, kx, 0.155, kz, false); // Warnstreifen auf Probenkoffer

    const markers = isBath
      ? [[-rw / 2 + 0.02, 1.05, 0], [rw / 2 - 0.02, 1.15, -0.35], [0, 0.012, -0.45]]
      : [[-rw / 2 + 0.02, 1.10, -2.5], [rw / 2 - 0.02, 1.05, -1.0], [0.25, 0.012, -3.2], [0, 0.012, 1.2]];
    markers.forEach(([mx, my, mz]) => {
      if (my < 0.1) {
        addBox(0.14, 0.012, 0.14, matYellow, mx, my, mz, false);
        addBox(0.06, 0.015, 0.06, matMetalDark, mx, my + 0.002, mz, false);
      } else {
        addBox(0.015, 0.13, 0.13, matYellow, mx, my, mz, false);
        addBox(0.02, 0.05, 0.05, matMetalDark, mx, my, mz, false);
      }
    });

    // 3. Bestands-Platzhalter (alte 70er-Sanitärkeramik / alte Küchenzeile)
    if (isBath) {
      addBox(0.46, 0.42, 0.54, matOldCeram, rw / 2 - 0.30, 0.21, -rd / 2 + 0.55); // Altes Stand-WC
      addBox(0.42, 0.16, 0.58, matOldCeram, -rw / 2 + 0.24, 0.80, 0.10); // Altes Waschbecken
      addBox(0.18, 0.72, 0.18, matOldCeram, -rw / 2 + 0.20, 0.36, 0.10); // Standsäule
      if (room.id === 'bad_eg') {
        // Rote Markierungskreuze für geplante 4 Kernbohrungen
        [[0.55, -0.95], [0.95, 0.25], [-0.95, -0.10], [-0.95, -1.10]].forEach(([bx, bz]) => {
          addBox(0.24, 0.012, 0.03, laserMat, bx, 0.01, bz, false);
          addBox(0.03, 0.012, 0.24, laserMat, bx, 0.01, bz, false);
        });
      }
    } else {
      addBox(2.40, 0.84, 0.58, new THREE.MeshStandardMaterial({ color: '#b5a894', roughness: 0.78 }), 0.20, 0.42, -rd / 2 + 0.32);
    }
    return;
  }

  // ==================== PHASE 1: ENTKERNUNG & ROHBAU ====================
  if (phaseIdx === 1) {
    // Baustrahler + Bautrockner + Bauschutt-BigBag
    addWorkLight(isBath ? -rw / 2 + 0.45 : -rw / 2 + 0.65, isBath ? rd / 2 - 0.55 : -rd / 2 + 1.85);
    addDehumidifier(isBath ? rw / 2 - 0.42 : rw / 2 - 0.60, isBath ? rd / 2 - 0.62 : 1.40);
    addBigBag(isBath ? 0.05 : -rw / 2 + 0.75, isBath ? -0.15 : -0.60, isBath ? 0.48 : 0.68);
    if (!isBath) {
      addBigBag(-rw / 2 + 1.55, -0.85, 0.64);
      // Schürfloch im Küchenboden (tiefere ausgehobene Kontrollgrube mit Schotter)
      addBox(0.95, 0.03, 0.95, new THREE.MeshStandardMaterial({ color: '#44403c', roughness: 0.98 }), 0.65, 0.015, -2.50, false);
      addBox(0.84, 0.035, 0.84, matGravel, 0.65, 0.018, -2.50, false);
    }

    if (room.id === 'bad_eg') {
      // 4 präzise 3D-Kernbohrungen (DN 100) + gezogene Beton-Bohrkerne daneben!
      const cores = [[0.72, -1.00], [0.95, 0.25], [-0.95, -0.12], [-0.95, -1.12]];
      const holeMat = new THREE.MeshBasicMaterial({ color: '#09090b' });
      cores.forEach(([bx, bz]) => {
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.018, 20), holeMat);
        hole.position.set(bx, 0.012, bz);
        scene3D.add(hole);
        const rim = new THREE.Mesh(new THREE.RingGeometry(0.065, 0.095, 20), new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide }));
        rim.rotation.x = -Math.PI / 2;
        rim.position.set(bx, 0.022, bz);
        scene3D.add(rim);
        // Gezogener Beton-Bohrkern liegt daneben
        const coreCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 16), matConcrete);
        coreCyl.rotation.z = Math.PI / 2;
        coreCyl.position.set(bx + 0.16, 0.058, bz + 0.08);
        coreCyl.castShadow = true;
        scene3D.add(coreCyl);
      });
    }

    if (room.id === 'bad_og') {
      // Freigelegte Holzbalkendecke (echte 3D-Holzbalken quer über die Schüttung!)
      const beamCount = 6;
      for (let i = 0; i < beamCount; i++) {
        const bz = -rd / 2 + 0.18 + i * ((rd - 0.36) / (beamCount - 1));
        addBox(rw - 0.04, 0.14, 0.12, matTimber, 0, 0.07, bz);
      }
    }
    return;
  }

  // ==================== PHASE 2: BODENAUFBAU, ABDICHTUNG & DÄMMUNG ====================
  if (phaseIdx === 2) {
    if (!isBath) {
      // Sichtbares Schichten-Schnittfenster im Küchenboden (vorne links: Schotter → Beton → Bitumen DIN 18533 → GEG-Dämmung)
      const sx = -rw / 2 + 1.05, sz = -rd / 2 + 1.35;
      addBox(1.50, 0.014, 1.15, matGravel, sx, 0.009, sz, false);
      addBox(1.15, 0.024, 1.15, matConcrete, sx + 0.18, 0.014, sz, false);
      addBox(0.78, 0.032, 1.15, matBitumen, sx + 0.36, 0.018, sz, false);
      // Palettenstapel mit GEG-Wärmedämmplatten
      addBox(0.65, 0.42, 1.05, matInsul, rw / 2 - 0.55, 0.21, 1.65);
    } else if (room.id === 'bad_eg') {
      // 4 eingesetzte graue HT/KG-DN-100-Bodenhülsen in den Kernbohrungen
      [[0.72, -1.00], [0.95, 0.25], [-0.95, -0.12], [-0.95, -1.12]].forEach(([bx, bz]) => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.22, 18), matHtGrey);
        pipe.position.set(bx, 0.11, bz);
        pipe.castShadow = true;
        scene3D.add(pipe);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.02, 18), matOrange);
        cap.position.set(bx, 0.225, bz);
        scene3D.add(cap);
      });
      // Sichtbarer GEG-Kellerdeckendämmung-Streifen (12 cm) unterhalb der Bodenplatte
      addBox(rw + 0.30, 0.12, rd + 0.30, new THREE.MeshStandardMaterial({ color: '#bbf7d0', roughness: 0.85 }), 0, -0.20, 0, false);
    } else if (room.id === 'bad_og') {
      // Sichtbare Holzbalken + türkis-transluzente feuchtevariable Dampfbremse (mit grünen Klebestreifen) im Ausschnitt unter OSB
      for (let i = 0; i < 6; i++) {
        const bz = -rd / 2 + 0.18 + i * ((rd - 0.36) / 5);
        addBox(rw - 0.06, 0.08, 0.11, matTimber, 0, 0.04, bz);
      }
      const foilMat = new THREE.MeshStandardMaterial({ color: '#22d3ee', transparent: true, opacity: 0.45, roughness: 0.35, depthWrite: false });
      addBox(rw - 0.04, 0.008, rd * 0.42, foilMat, 0, 0.086, rd * 0.26, false);
      // Grüne Klebeband-Stöße (Sigaband)
      const tapeMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.5 });
      addBox(rw - 0.04, 0.010, 0.06, tapeMat, 0, 0.091, rd * 0.08, false);
      addBox(rw - 0.04, 0.010, 0.06, tapeMat, 0, 0.091, rd * 0.44, false);
      // Verschraubte OSB-3-Platten auf hinterer Raumhälfte (vorne Sicht auf Balken & Dampfbremse!)
      addBox(rw - 0.04, 0.025, rd * 0.56, matOsb, 0, 0.10, -rd * 0.21);
    }
    return;
  }

  // ==================== PHASE 3: ROHINSTALLATION SHK, LÜFTUNG & ELEKTRO ====================
  if (phaseIdx === 3) {
    // 1. Kontrollierte Belüftung (DIN 1946-6): gedämmtes Wickelfalz-Lüftungsrohr unter der Decke in allen 3 Räumen
    const ductY = rh - 0.20;
    const ductLen = isBath ? rw * 0.72 : rd * 0.48;
    const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, ductLen, 18), matGalv);
    if (isBath) {
      duct.rotation.z = Math.PI / 2;
      duct.position.set(0, ductY, -rd / 2 + 0.22);
    } else {
      duct.rotation.x = Math.PI / 2;
      duct.position.set(-rw / 2 + 0.24, ductY, -rd / 2 + ductLen / 2 + 0.20);
    }
    duct.castShadow = true;
    scene3D.add(duct);
    // Tellerventil-Stutzen
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 16), matGalv);
    vent.position.set(isBath ? 0.15 : -rw / 2 + 0.24, ductY - 0.06, isBath ? -rd / 2 + 0.22 : -rd / 2 + 1.45);
    scene3D.add(vent);

    // 2. Sanitär-Rohmontage exakt an jedem Objekt aus v.objects!
    objects.forEach(o => {
      const { ow, od, cx, cz } = objPos(o);

      // Blaues Geberit Duofix Vorwandgestell für WC / Dusch-WC
      if (o.type === 'wand_wc' || o.type === 'dusch_wc') {
        const { grp, spanW } = createWcGroup(o);
        const fw = spanW + 0.16;
        // Blauer Duofix Stahlrahmen (2 Vertikalstützen, 2 Quertraversen, Bodenfüße)
        [-fw / 2 + 0.025, fw / 2 - 0.025].forEach(fx => {
          addBoxTo(grp, 0.04, 1.14, 0.04, matGeberitBlue, fx, 0.57, 0.14);
          addBoxTo(grp, 0.08, 0.015, 0.12, matGalv, fx, 0.01, 0.12, false);
        });
        addBoxTo(grp, fw, 0.04, 0.04, matGeberitBlue, 0, 1.12, 0.14);
        addBoxTo(grp, fw, 0.04, 0.04, matGeberitBlue, 0, 0.42, 0.14);
        // Blauer UP-Spülkasten + weißer Rohbauschutz
        addBoxTo(grp, fw * 0.78, 0.46, 0.12, matGeberitBlue, 0, 0.86, 0.10);
        addBoxTo(grp, 0.24, 0.16, 0.06, matRedPipe, 0, 0.94, 0.18, false);
        // Schwarzer Ablaufbogen DN 90 + 2 M12-Gewindestangen
        const drainP = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 14), matMetalDark);
        drainP.position.set(0, 0.18, 0.12);
        grp.add(drainP);
        [-0.09, 0.09].forEach(gx => {
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 8), matChrome);
          rod.rotation.x = Math.PI / 2;
          rod.position.set(gx, 0.34, 0.21);
          grp.add(rod);
        });
        // Kaltwasser-Zuleitung blau
        addBoxTo(grp, 0.024, 0.82, 0.024, matBluePipe, -fw / 2 - 0.04, 0.42, 0.04, false);
        scene3D.add(grp);
      }

      // Verzinktes UA-/CW-Metallständerwerk für halbhohe Duschmauer
      if (o.type === 'halbhohe_mauer') {
        const wallH = 1.26;
        const alongX = ow >= od;
        const len = alongX ? ow : od;
        const studs = Math.max(3, Math.round(len / 0.40) + 1);
        // Boden- & Kopf-UW-Profil
        addBox(ow, 0.04, od * 0.65, matGalv, cx, 0.02, cz);
        addBox(ow, 0.04, od * 0.65, matGalv, cx, wallH, cz);
        for (let i = 0; i < studs; i++) {
          const u = -len / 2 + 0.03 + i * ((len - 0.06) / (studs - 1));
          if (alongX) addBox(0.05, wallH, od * 0.62, matGalv, cx + u, wallH / 2, cz);
          else addBox(ow * 0.62, wallH, 0.05, matGalv, cx, wallH / 2, cz + u);
        }
      }

      // Rohbau-Duschrinne + gelbe Werksmanschette + UP-Duschbox (iBox) + Steigleitungen
      if (o.type === 'dusche' || o.type === 'dusche_eck') {
        const drainZ = cz - od / 2 + 0.14;
        addBox(ow * 0.66, 0.03, 0.08, matChrome, cx, 0.02, drainZ, false);
        addBox(ow * 0.78, 0.012, 0.22, matYellow, cx, 0.008, drainZ, false); // Werksmanschette
        // UP-Duschbox + rote/blaue Steigrohre an der Nordwand
        const wz = cz - od / 2 + 0.03;
        addBox(0.16, 0.16, 0.07, matBluePipe, cx, 1.08, wz); // iBox
        addBox(0.026, 1.08, 0.026, matRedPipe, cx - 0.06, 0.54, wz, false);
        addBox(0.026, 1.08, 0.026, matBluePipe, cx + 0.06, 0.54, wz, false);
        addBox(0.024, 1.05, 0.024, matRedPipe, cx, 1.62, wz, false); // Steigleitung zur Kopfbrause
      }

      // Waschtisch- / Küchenspülen-Rohanschlüsse (KW/WW/HT-Abwasser)
      if (o.type === 'waschtisch' || o.type === 'doppelwaschtisch' || (o.type === 'zeile_top' && !/kochfeld/i.test(o.name || ''))) {
        const nearLeft = o.x <= 25 && o.d > o.w;
        const nearRight = (o.x + o.w) >= room.w - 25 && o.d > o.w;
        const nearBottom = !nearLeft && !nearRight && (o.y + o.d) >= room.d - 25;
        let wx = cx, wz = -rd / 2 + 0.03;
        if (nearLeft) { wx = -rw / 2 + 0.03; wz = cz; }
        else if (nearRight) { wx = rw / 2 - 0.03; wz = cz; }
        else if (nearBottom) { wx = cx; wz = rd / 2 - 0.03; }
        addBox(0.026, 0.58, 0.026, matRedPipe, wx - (nearLeft || nearRight ? 0 : 0.09), 0.29, wz - (nearLeft || nearRight ? 0.09 : 0), false);
        addBox(0.026, 0.58, 0.026, matBluePipe, wx + (nearLeft || nearRight ? 0 : 0.09), 0.29, wz + (nearLeft || nearRight ? 0.09 : 0), false);
        addBox(0.052, 0.52, 0.052, matHtGrey, wx, 0.26, wz, false);
      }

      // Elektro-Unterputzdosen & vertikale Schlitze an jedem Elektro-Objekt
      if (o.cat === 'elektro' && o.type !== 'led_spot') {
        const nearLeft = o.x <= 35;
        const nearRight = (o.x + o.w) >= room.w - 35;
        const nearTop = o.y <= 35;
        const nearBottom = (o.y + o.d) >= room.d - 35;
        let ex = cx, ez = cz;
        if (nearLeft) ex = -rw / 2 + 0.015;
        else if (nearRight) ex = rw / 2 - 0.015;
        else if (nearTop) ez = -rd / 2 + 0.015;
        else if (nearBottom) ez = rd / 2 - 0.015;
        const ey = o.type === 'schalter' ? 1.05 : (o.type === 'induktion' ? 0.45 : 0.95);
        addBox(0.075, 0.075, 0.04, matMetalDark, ex, ey, ez, false); // Schwarze UP-Dose
        addBox(0.025, rh - ey - 0.25, 0.025, matMetalDark, ex, ey + (rh - ey - 0.25) / 2, ez, false); // Leerrohr/Schlitz nach oben
      }
    });

    // Umlaufende waagerechte Elektro-Installationszone (Leerrohr auf 30 cm Höhe) + Baustromverteiler
    addBox(rw - 0.12, 0.022, 0.022, matMetalDark, 0, 0.30, -rd / 2 + 0.018, false);
    addBox(0.022, 0.022, rd - 0.12, matMetalDark, -rw / 2 + 0.018, 0.30, 0, false);
    // Gelber Baustromverteiler
    addBox(0.28, 0.36, 0.22, matYellow, isBath ? -0.15 : 0.45, 0.22, isBath ? 0.45 : -0.90);
    addBox(0.18, 0.08, 0.02, matRedPipe, isBath ? -0.15 : 0.45, 0.30, (isBath ? 0.45 : -0.90) + 0.115, false);
    return;
  }

  // ==================== PHASE 4: KALKPUTZ & TROCKENBAU-VORWÄNDE (GKBI + OSB) ====================
  // ==================== PHASE 5: FUSSBODENHEIZUNG & ESTRICH ====================
  // ==================== PHASE 6: ABDICHTUNG DIN 18534 & FLIESEN / MALER ====================
  if (phaseIdx >= 4 && phaseIdx <= 6) {
    const isSeal = phaseIdx === 6 && isBath;
    const matVorwand = isSeal ? matWaterproof : matGkbi;

    // WC-Vorwandkästen & halbhohe Duschmauer als beplankte GKBI-Baukörper (Phase 4/5) bzw. türkis abgedichtet (Phase 6)
    objects.forEach(o => {
      const { ow, od, cx, cz } = objPos(o);
      if (o.type === 'wand_wc' || o.type === 'dusch_wc') {
        const { grp, spanW } = createWcGroup(o);
        const vwW = spanW + 0.24, vwD = 0.19, boxH = 1.16;
        addBoxTo(grp, vwW, boxH, vwD, matVorwand, 0, boxH / 2, vwD / 2);
        // Sichtbares OSB-Verstärkungsfeld (Phase 4) bzw. gelbe Dichtbänder an Kanten (Phase 6)
        if (phaseIdx === 4) {
          addBoxTo(grp, vwW - 0.10, 0.22, 0.008, matOsb, 0, 0.62, vwD + 0.003, false);
        }
        // Roter Geberit-Rohbauschutz + Gewindestangen + Baustopfen
        addBoxTo(grp, 0.24, 0.16, 0.03, matRedPipe, 0, 0.96, vwD + 0.015, false);
        [-0.09, 0.09].forEach(gx => {
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), matChrome);
          rod.rotation.x = Math.PI / 2;
          rod.position.set(gx, 0.34, vwD + 0.05);
          grp.add(rod);
        });
        if (isSeal) {
          // Gelbes Dichtband am Fußpunkt & Rohrmanschette
          addBoxTo(grp, vwW + 0.04, 0.08, 0.012, matYellow, 0, 0.04, vwD + 0.005, false);
          addBoxTo(grp, 0.14, 0.14, 0.012, matYellow, 0, 0.26, vwD + 0.006, false);
        }
        scene3D.add(grp);
      }

      if (o.type === 'halbhohe_mauer') {
        const wallH = 1.28;
        addBox(ow, wallH, od, matVorwand, cx, wallH / 2, cz);
        if (isSeal) {
          // Gelbe Dichtbänder rund um die Duschmauer (Fußpunkt + senkrechter Wandanschluss)
          addBox(ow + 0.02, 0.09, od + 0.02, matYellow, cx, 0.045, cz, false);
        }
      }

      // Baustopfen (rot/blau) an Waschtisch & Dusche
      if (o.type === 'waschtisch' || o.type === 'doppelwaschtisch') {
        const nearLeft = o.x <= 25 && o.d > o.w;
        const nearRight = (o.x + o.w) >= room.w - 25 && o.d > o.w;
        const nearBottom = !nearLeft && !nearRight && (o.y + o.d) >= room.d - 25;
        let wx = cx, wz = -rd / 2 + 0.03;
        if (nearLeft) { wx = -rw / 2 + 0.03; wz = cz; }
        else if (nearRight) { wx = rw / 2 - 0.03; wz = cz; }
        else if (nearBottom) { wx = cx; wz = rd / 2 - 0.03; }
        if (isSeal) {
          // DIN-18534 Spritzwasser-Abdichtung hinter dem Waschtisch + gelbe Rohrmanschetten
          if (nearLeft || nearRight) {
            addBox(0.014, 1.35, od + 0.25, matWaterproof, nearLeft ? -rw / 2 + 0.009 : rw / 2 - 0.009, 0.68, cz, false);
          } else {
            addBox(ow + 0.25, 1.35, 0.014, matWaterproof, cx, 0.68, nearBottom ? rd / 2 - 0.009 : -rd / 2 + 0.009, false);
          }
          addBox(0.10, 0.10, 0.10, matYellow, wx, 0.56, wz, false);
        }
        addBox(0.03, 0.03, 0.07, matRedPipe, wx - (nearLeft || nearRight ? 0 : 0.09), 0.56, wz - (nearLeft || nearRight ? 0.09 : 0), false);
        addBox(0.03, 0.03, 0.07, matBluePipe, wx + (nearLeft || nearRight ? 0 : 0.09), 0.56, wz + (nearLeft || nearRight ? 0.09 : 0), false);
      }

      // DIN-18534 Dusch-Abdichtung (2,10 m hoch an Wänden + gelbe Dichtbänder & Duschrinne-Manschette)
      if ((o.type === 'dusche' || o.type === 'dusche_eck') && isSeal) {
        const drainZ = cz - od / 2 + 0.14;
        addBox(ow * 0.66, 0.02, 0.07, matChrome, cx, 0.015, drainZ, false);
        addBox(ow * 0.84, 0.01, 0.24, matYellow, cx, 0.008, drainZ, false);
        // Wände in der Dusche bis 2,10 m Höhe türkis-blau abgedichtet
        if (o.y <= 20) addBox(ow + 0.12, 2.12, 0.014, matWaterproof, cx, 1.06, -rd / 2 + 0.009, false);
        if ((o.x + o.w) >= room.w - 20) addBox(0.014, 2.12, od + 0.12, matWaterproof, rw / 2 - 0.009, 1.06, cz, false);
        if (o.x <= 20) addBox(0.014, 2.12, od + 0.12, matWaterproof, -rw / 2 + 0.009, 1.06, cz, false);
        // Gelbes Eck-Dichtband in der senkrechten Duschecke
        if (o.y <= 20 && (o.x + o.w) >= room.w - 20) {
          addBox(0.08, 2.12, 0.08, matYellow, rw / 2 - 0.04, 1.06, -rd / 2 + 0.04, false);
        }
      }
    });

    // PHASE 5 SPEZIAL: Echte 3D-FBH-Heizrohrschleifen + Heizkreisverteiler + Estrich-Fortschritt!
    if (phaseIdx === 5) {
      const pitch = isBath ? 0.14 : 0.20;
      const pipeY = 0.022;
      const screedSplitZ = -rd * 0.08; // Hinten bereits frischer Estrich, vorne sichtbare FBH-Rohre!
      // Rot-orange PEX-Rohrschleifen im vorderen Bereich
      for (let x = -rw / 2 + 0.16; x <= rw / 2 - 0.16; x += pitch) {
        const lenZ = (rd / 2 - 0.16) - (screedSplitZ - 0.06);
        if (lenZ > 0.15) {
          addBox(0.018, 0.018, lenZ, matOrange, x, pipeY, screedSplitZ - 0.06 + lenZ / 2, false);
        }
      }
      // Querbögen vorne & hinten
      addBox(rw - 0.32, 0.018, 0.018, matOrange, 0, pipeY, rd / 2 - 0.16, false);
      addBox(rw - 0.32, 0.018, 0.018, matOrange, 0, pipeY, screedSplitZ + 0.04, false);

      // Frisch abgezogener Zementestrich (bzw. hellgrauer Fermacell-Trockenestrich im Bad OG) im hinteren Teil
      const screedLen = (screedSplitZ) - (-rd / 2);
      if (screedLen > 0.2) {
        const matEstrichNow = room.id === 'bad_og'
          ? new THREE.MeshStandardMaterial({ color: '#d6d3cd', roughness: 0.86 })
          : matConcrete;
        addBox(rw - 0.03, 0.055, screedLen, matEstrichNow, 0, 0.028, -rd / 2 + screedLen / 2);
        // Alu-Abziehlatte genau an der Arbeitskante!
        addBox(Math.min(rw - 0.18, 2.20), 0.085, 0.026, matGalv, 0, 0.095, screedSplitZ + 0.02);
      }

      // Weißer Edelstahl-Heizkreisverteiler an der Wand
      const hkvX = -rw / 2 + 0.04, hkvZ = isBath ? 0.35 : -0.60;
      addBox(0.08, 0.56, 0.52, matWhitePure, hkvX, 0.52, hkvZ);
      addBox(0.09, 0.03, 0.42, matRedPipe, hkvX + 0.01, 0.62, hkvZ, false);
      addBox(0.09, 0.03, 0.42, matBluePipe, hkvX + 0.01, 0.48, hkvZ, false);

      // Bautrockner für 21-Tage-Trocknungsphase
      addDehumidifier(isBath ? rw / 2 - 0.44 : rw / 2 - 0.65, rd / 2 - 0.62);
    }

    // PHASE 6 SPEZIAL: DIN-18534 gelbe Umlauf-Dichtbänder & erste 60×60-Fliesen (Bad) bzw. CM-Koffer & Parkett-Pakete (Küche)
    if (phaseIdx === 6) {
      if (isBath) {
        // Gelbes Dichtband entlang aller 4 Boden-/Wandfugen
        addBox(rw - 0.04, 0.08, 0.014, matYellow, 0, 0.042, -rd / 2 + 0.01, false);
        addBox(rw - 0.04, 0.08, 0.014, matYellow, 0, 0.042, rd / 2 - 0.01, false);
        addBox(0.014, 0.08, rd - 0.04, matYellow, -rw / 2 + 0.01, 0.042, 0, false);
        addBox(0.014, 0.08, rd - 0.04, matYellow, rw / 2 - 0.01, 0.042, 0, false);
        // Erste bereits verlegte 60×60-Fliesen im vorderen Bereich + Fliesenstapel & Mörteleimer
        const tilePreviewZ = rd / 2 - 0.55;
        addBox(rw * 0.65, 0.016, 0.90, matFloorFinal, -rw * 0.14, 0.010, tilePreviewZ);
        addBox(0.58, 0.16, 0.58, matFloorFinal, -rw / 2 + 0.42, 0.09, rd / 2 - 0.48); // Fliesenstapel
        const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.28, 16), matMetalDark);
        bucket.position.set(rw / 2 - 0.44, 0.14, rd / 2 - 0.58);
        bucket.castShadow = true;
        scene3D.add(bucket);
      } else {
        // Wohnküche: Akklimatisierende Eichenparkett-Pakete + CM-Messkoffer auf grundiertem Estrich
        for (let i = 0; i < 4; i++) {
          addBox(1.85, 0.09, 0.26, matWood, -0.45, 0.045 + i * 0.095, -0.60);
          addBox(1.85, 0.09, 0.26, matWood, -0.45, 0.045 + i * 0.095, -0.28);
        }
        // CM-Messkoffer (Estrich-Feuchteprüfung ≤ 1,8 CM-%)
        addBox(0.38, 0.13, 0.28, matMetalDark, 0.85, 0.065, -0.50);
        addBox(0.12, 0.02, 0.08, matChrome, 0.85, 0.135, -0.50, false);
      }
    }
  }
}

function getAvatarTorsoTex(key, opts) {
  const {
    shirtColor = '#4a7368',
    innerShirtColor = '#f5f2eb',
    cardigan = false,
    hasApron = false,
    apronColor = '#e8e0d2',
    skinColor = '#efc3a4'
  } = opts;
  return makeCanvasTex('av_torso_v3_' + key, (g, W, H) => {
    // Matte gewebte Stoff-Grundstruktur
    g.fillStyle = shirtColor;
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 6) {
      g.fillStyle = (y / 6) % 2 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.055)';
      g.fillRect(0, y, W, 2);
    }
    for (let x = 0; x < W; x += 6) {
      g.fillStyle = (x / 6) % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
      g.fillRect(x, 0, 2, H);
    }

    // Bei LatheGeometry mit rotation.y = -Math.PI/2 liegt die Vorderseite (+Z) exakt bei u = 0.5 (x = W/2), oben = y=0
    const cx = W * 0.5;

    // Sanfter Kragen- / V-Ausschnitt ganz oben an der Front
    g.fillStyle = skinColor;
    g.beginPath();
    g.moveTo(cx - 34, 0);
    g.lineTo(cx + 34, 0);
    g.lineTo(cx, 54);
    g.closePath();
    g.fill();

    // Sauberer Halsausschnitt-Saum
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx - 36, 0);
    g.lineTo(cx, 56);
    g.lineTo(cx + 36, 0);
    g.stroke();

    // Strickjacke / Cardigan: Unterhemd/Bluse + Knopfleiste nahtlos auf der Brust
    if (cardigan) {
      g.fillStyle = innerShirtColor;
      g.fillRect(cx - 26, 22, 52, H - 55);
      // Halsausschnitt im Unterhemd
      g.fillStyle = skinColor;
      g.beginPath();
      g.moveTo(cx - 26, 0);
      g.lineTo(cx + 26, 0);
      g.lineTo(cx, 44);
      g.closePath();
      g.fill();
      // Strickjacken-Blenden links & rechts
      g.fillStyle = 'rgba(0,0,0,0.14)';
      g.fillRect(cx - 32, 24, 8, H - 58);
      g.fillRect(cx + 24, 24, 8, H - 58);
      // Dezente Knöpfe
      g.fillStyle = '#d6d3d1';
      for (let b = 0; b < 5; b++) {
        const by = 115 + b * 68;
        g.beginPath();
        g.arc(cx + 28, by, 5, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Kochschürze nahtlos auf dem Torso (Latz + Bänder + Brusttasche)
    if (hasApron) {
      // Schürzen-Latz vorn
      g.fillStyle = apronColor;
      g.fillRect(cx - 68, 72, 136, H - 72);
      // Nackenband-Träger links & rechts nach oben
      g.fillRect(cx - 62, 0, 14, 78);
      g.fillRect(cx + 48, 0, 14, 78);
      // Umlaufendes Taillenband
      g.fillRect(0, H * 0.72, W, 24);
      // Dezente Nahtkante & kleine Tasche
      g.strokeStyle = 'rgba(110, 96, 78, 0.35)';
      g.lineWidth = 3;
      g.strokeRect(cx - 64, 76, 128, H - 80);
      g.strokeRect(cx - 34, H * 0.44, 68, 56);
    }

    // Dezenter Saum / Bund unten
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(0, H - 22, W, 22);
  }, 1, 1);
}

function makeAvatarLathe(points2D, segs = 18) {
  return new THREE.LatheGeometry(points2D.map(([r, y]) => new THREE.Vector2(r, y)), segs);
}

function createAvatar3D(opts = {}) {
  const {
    idKey = 'default',
    shirtColor = '#4a7368',
    innerShirtColor = '#f5f2eb',
    pantsColor = '#334155',
    hairColor = '#4b3621',
    skinColor = '#efc3a4',
    shoeColor = '#3b302a',
    hairStyle = 'short', // 'bob' | 'bun' | 'short'
    cardigan = false,
    hasApron = false,
    apronColor = '#e8e0d2',
    rolledSleeves = false,
    glasses = false,
    hasMustache = false,
    seated = false,
    barefoot = false,
    showerMode = false,
    scale = 1.0,
    female = false
  } = opts;

  const isBarefoot = barefoot || showerMode;
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const matSkin = new THREE.MeshStandardMaterial({ color: skinColor, roughness: showerMode ? 0.42 : 0.62, metalness: 0.02 });
  const matCheek = new THREE.MeshStandardMaterial({ color: '#e5a38d', roughness: 0.72, transparent: true, opacity: 0.32 });
  const matLip = new THREE.MeshStandardMaterial({ color: female ? '#c97b74' : '#be8578', roughness: 0.55 });
  const matEye = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.15, metalness: 0.15 });
  const matEyeGlint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const matShirt = showerMode
    ? matSkin
    : new THREE.MeshStandardMaterial({
        map: getFabricTex('av_s3_' + shirtColor, shirtColor, 3, 3),
        roughness: 0.88
      });
  const matTorso = showerMode
    ? matSkin
    : new THREE.MeshStandardMaterial({
        map: getAvatarTorsoTex(idKey, { shirtColor, innerShirtColor, cardigan, hasApron, apronColor, skinColor }),
        roughness: 0.86
      });
  const matPants = new THREE.MeshStandardMaterial({
    map: getFabricTex('av_p3_' + pantsColor, pantsColor, 3, 4),
    roughness: 0.90
  });
  const matHair = new THREE.MeshStandardMaterial({ color: hairColor, roughness: showerMode ? 0.38 : 0.72, metalness: 0.04, side: THREE.DoubleSide });
  const matShoe = new THREE.MeshStandardMaterial({ color: isBarefoot ? skinColor : shoeColor, roughness: 0.58 });
  const matSole = new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.85 });
  const matBelt = new THREE.MeshStandardMaterial({ color: '#3b2b22', roughness: 0.55 });
  const matBuckle = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.28, metalness: 0.82 });
  const matApronSkirt = new THREE.MeshStandardMaterial({
    map: getFabricTex('av_ap3_' + apronColor, apronColor, 3, 3),
    roughness: 0.90,
    side: THREE.DoubleSide
  });

  const mkPart = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    (parent || root).add(m);
    return m;
  };

  // Sauber ausgeformter Schuh (Sohle + rundes Oberleder + Ferse, steht exakt auf y = 0)
  const buildShoe = (parent, x, y, z) => {
    const sh = new THREE.Group();
    sh.position.set(x, y, z);
    parent.add(sh);
    if (isBarefoot) {
      mkPart(new THREE.SphereGeometry(0.040, 12, 8), matSkin, 0, 0.018, 0.04, sh).scale.set(0.92, 0.45, 2.0);
      return sh;
    }
    mkPart(new THREE.CylinderGeometry(0.044, 0.046, 0.016, 14), matSole, 0, 0.008, 0.038, sh).scale.set(0.94, 1, 2.15);
    mkPart(new THREE.SphereGeometry(0.045, 14, 10), matShoe, 0, 0.030, 0.052, sh).scale.set(0.92, 0.66, 1.92);
    mkPart(new THREE.CylinderGeometry(0.040, 0.043, 0.048, 12), matShoe, 0, 0.038, -0.014, sh);
    return sh;
  };

  // Geschlossene, abgerundete Bein-Geometrien (nahtlos an Hüfte & Knie)
  const thighGeo = makeAvatarLathe([
    [0.001, -0.015], [0.048, 0.0], [0.058, 0.11], [0.068, 0.27], [0.073, 0.38], [0.058, 0.42], [0.001, 0.435]
  ], 16);
  const calfGeo = makeAvatarLathe([
    [0.001, -0.005], [0.039, 0.0], [0.043, 0.10], [0.052, 0.24], [0.054, 0.35], [0.048, 0.40], [0.001, 0.415]
  ], 16);

  const hipY = seated ? 0.455 : 0.85;
  const hipSpacing = female ? 0.088 : 0.094;

  [-hipSpacing, hipSpacing].forEach(lx => {
    const hip = new THREE.Group();
    hip.position.set(lx, hipY, 0);
    root.add(hip);
    if (seated) {
      const th = mkPart(thighGeo, matPants, 0, 0, 0.39, hip);
      th.rotation.x = -Math.PI / 2;
      mkPart(new THREE.SphereGeometry(0.054, 12, 10), matPants, 0, -0.004, 0.385, hip);
      mkPart(calfGeo, matPants, 0, -0.39, 0.385, hip);
      mkPart(new THREE.CylinderGeometry(0.034, 0.036, 0.05, 10), matSkin, 0, -0.405, 0.385, hip);
      buildShoe(hip, 0, -0.455, 0.395);
    } else {
      mkPart(thighGeo, matPants, 0, -0.41, 0, hip);
      mkPart(new THREE.SphereGeometry(0.053, 12, 10), showerMode ? matSkin : matPants, 0, -0.41, 0.004, hip);
      mkPart(calfGeo, showerMode ? matSkin : matPants, 0, -0.79, -0.004, hip);
      mkPart(new THREE.CylinderGeometry(0.033, 0.035, 0.05, 10), matSkin, 0, -0.81, -0.004, hip);
      buildShoe(hip, 0, -0.85, 0.01);
    }
  });

  // Oberkörper-Gruppe (nahtlose Schulterbrücke + anatomischer Torso mit Textur)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, hipY, 0);
  root.add(upperBody);

  // Becken / Hose oben
  const pelvisGeo = makeAvatarLathe([
    [0.001, -0.055],
    [female ? 0.132 : 0.126, -0.035],
    [female ? 0.156 : 0.144, 0.025],
    [female ? 0.148 : 0.140, 0.095],
    [female ? 0.134 : 0.136, 0.130]
  ], 20);
  const pelvis = mkPart(pelvisGeo, matPants, 0, 0, 0, upperBody);
  pelvis.scale.set(1.04, 1, 0.72);

  // Gürtel (falls keine Schürze & kein Duschmodus)
  if (!hasApron && !showerMode) {
    const belt = mkPart(new THREE.CylinderGeometry(female ? 0.137 : 0.140, female ? 0.141 : 0.142, 0.026, 20), matBelt, 0, 0.105, 0, upperBody);
    belt.scale.set(1.04, 1, 0.73);
    mkPart(new THREE.BoxGeometry(0.034, 0.028, 0.012), matBuckle, 0, 0.105, (female ? 0.140 : 0.142) * 0.73 + 0.004, upperBody);
  }

  // Anatomischer Torso (vordere Textur bei u=0.5 über rotation.y = Math.PI exakt auf +Z!)
  const torsoGeo = makeAvatarLathe([
    [female ? 0.134 : 0.140, 0.09],
    [female ? 0.126 : 0.138, 0.17],
    [female ? 0.152 : 0.160, 0.30],
    [female ? 0.166 : 0.180, 0.43],
    [female ? 0.154 : 0.170, 0.495],
    [0.088, 0.535],
    [0.056, 0.555]
  ], 24);
  const torso = mkPart(torsoGeo, matTorso, 0, 0, 0, upperBody);
  torso.scale.set(1.05, 1, 0.70);
  torso.rotation.y = Math.PI;

  // Nahtlose Schulterbrücke (verbindet Torso ohne jede Lücke mit beiden Schultergelenken!)
  const shoulderBridge = mkPart(new THREE.SphereGeometry(0.11, 18, 12), matShirt, 0, 0.468, 0, upperBody);
  shoulderBridge.scale.set(female ? 1.72 : 1.88, 0.62, 0.92);

  // Schürzen-Unterteil über der Hüfte (weich anliegend)
  if (hasApron) {
    const skirt = mkPart(
      new THREE.CylinderGeometry(0.152, 0.172, 0.31, 20, 1, true, -Math.PI * 0.44, Math.PI * 0.88),
      matApronSkirt, 0, -0.015, 0.006, upperBody
    );
    skirt.scale.set(1.05, 1, 0.74);
  }

  // ==================== KOPF, 3D-GESICHT, FRISUR & OPTIONALER SCHNAUZER ====================
  const headGrp = new THREE.Group();
  headGrp.position.set(0, 0.54, 0.008);
  upperBody.add(headGrp);

  // Anatomischer Hals (LatheGeometry)
  const neckGeo = makeAvatarLathe([
    [0.062, -0.02], [0.047, 0.035], [0.044, 0.085], [0.048, 0.12]
  ], 16);
  mkPart(neckGeo, matSkin, 0, 0, 0, headGrp);

  // Natürlich geformter Kopf (Kinn → Kiefer → Wangen → Schläfen → runder Schädel)
  const headGeo = makeAvatarLathe([
    [0.001, 0.072],
    [0.042, 0.082],
    [0.076, 0.110],
    [0.094, 0.150],
    [0.098, 0.195],
    [0.094, 0.242],
    [0.076, 0.280],
    [0.044, 0.302],
    [0.001, 0.310]
  ], 24);
  const headMesh = mkPart(headGeo, matSkin, 0, 0, 0.006, headGrp);
  headMesh.scale.set(0.95, 1.0, 1.04);

  // Sanfte Wangenwärme
  [-0.048, 0.048].forEach(cx => {
    const ch = mkPart(new THREE.SphereGeometry(0.022, 10, 8), matCheek, cx, 0.168, 0.082, headGrp);
    ch.scale.set(1.1, 0.72, 0.32);
    ch.castShadow = false;
  });

  // Dezente, stilvolle 3D-Augen (kein gruseliger Aufkleber, fängt echtes Licht ein!)
  const eyelids = [];
  [-0.033, 0.033].forEach(ex => {
    const eye = mkPart(new THREE.SphereGeometry(0.0115, 12, 10), matEye, ex, 0.198, 0.093, headGrp);
    eye.scale.set(1.0, 1.05, 0.65);
    eye.castShadow = false;
    // Feiner Lichtreflex
    const glint = mkPart(new THREE.SphereGeometry(0.0032, 8, 6), matEyeGlint, ex - 0.003, 0.201, 0.100, headGrp);
    glint.castShadow = false;
    // Natürliches oberes Lid (für Blinzeln)
    const lid = mkPart(new THREE.SphereGeometry(0.013, 10, 8), matSkin, ex, 0.204, 0.094, headGrp);
    lid.scale.set(1.15, 0.12, 0.68);
    lid.castShadow = false;
    eyelids.push(lid);
    // Sauber gebogene 3D-Augenbraue
    const brow = mkPart(new THREE.TorusGeometry(0.018, 0.0042, 8, 12, Math.PI * 0.72), matHair, ex, 0.214, 0.093, headGrp);
    brow.rotation.z = Math.PI * 0.14;
    brow.scale.set(1.15, 0.55, 0.75);
    brow.castShadow = false;
  });

  // Feine 3D-Nase
  const nose = mkPart(new THREE.ConeGeometry(0.014, 0.038, 10), matSkin, 0, 0.175, 0.103, headGrp);
  nose.rotation.x = 0.28;
  nose.scale.set(0.85, 1.0, 0.85);
  mkPart(new THREE.SphereGeometry(0.012, 10, 8), matSkin, 0, 0.163, 0.108, headGrp).scale.set(1.05, 0.75, 0.85);

  // 3D-Ohren
  [-0.093, 0.093].forEach(ex => {
    const ear = mkPart(new THREE.SphereGeometry(0.020, 10, 8), matSkin, ex, 0.184, -0.002, headGrp);
    ear.scale.set(0.42, 1.15, 0.72);
  });

  // Dezenter freundlicher Mund (leicht gebogene Lippenlinie)
  const smile = mkPart(new THREE.TorusGeometry(0.022, 0.0046, 8, 14, Math.PI * 0.72), matLip, 0, 0.148, 0.091, headGrp);
  smile.rotation.z = Math.PI + Math.PI * 0.14;
  smile.rotation.x = -0.18;
  smile.scale.set(1.0, 0.58, 0.7);
  smile.castShadow = false;

  // ==================== KLASSISCHER BAYERISCHER SCHNAUZER (3D-SCHNURRBART) ====================
  if (hasMustache) {
    const stacheGrp = new THREE.Group();
    stacheGrp.position.set(0, 0.153, 0.104);
    headGrp.add(stacheGrp);
    // Zwei kräftige, sanft geschwungene Schnauzer-Flügel (nach außen leicht abfallend)
    [-1, 1].forEach(side => {
      const wing = new THREE.Group();
      wing.position.set(side * 0.004, 0, 0);
      stacheGrp.add(wing);
      // Innerer voller Ansatz unter der Nase
      const baseM = mkPart(new THREE.SphereGeometry(0.016, 12, 10), matHair, side * 0.014, 0.002, 0.002, wing);
      baseM.scale.set(1.35, 0.78, 0.75);
      // Mittlerer Bogen des Schnauzers
      const midM = mkPart(new THREE.SphereGeometry(0.015, 12, 10), matHair, side * 0.032, -0.004, -0.004, wing);
      midM.scale.set(1.35, 0.68, 0.70);
      midM.rotation.z = -side * 0.34;
      midM.rotation.y = -side * 0.28;
      // Auslaufende Schnauzer-Spitze an den Mundwinkeln
      const tipM = mkPart(new THREE.ConeGeometry(0.010, 0.026, 10), matHair, side * 0.047, -0.013, -0.013, wing);
      tipM.rotation.z = side * 2.28;
      tipM.rotation.y = -side * 0.45;
    });
  }

  // Optionale dezente Brille
  if (glasses) {
    const matFrame = new THREE.MeshStandardMaterial({ color: '#6b5740', roughness: 0.32, metalness: 0.72 });
    const matLens = new THREE.MeshStandardMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.20, roughness: 0.08, side: THREE.DoubleSide });
    [-0.034, 0.034].forEach(gx => {
      mkPart(new THREE.TorusGeometry(0.021, 0.0026, 8, 18), matFrame, gx, 0.197, 0.105, headGrp);
      const lens = mkPart(new THREE.CircleGeometry(0.019, 16), matLens, gx, 0.197, 0.105, headGrp);
      lens.castShadow = false;
      const temple = mkPart(new THREE.CylinderGeometry(0.0018, 0.0018, 0.105, 6), matFrame, gx * 2.65, 0.197, 0.055, headGrp);
      temple.rotation.x = Math.PI / 2;
    });
    mkPart(new THREE.BoxGeometry(0.024, 0.0028, 0.0028), matFrame, 0, 0.200, 0.107, headGrp);
  }

  // ==================== SAUBERE, GESICHTSFREIE FRISUREN (KEIN DURCHSCHIMMERN IM GESICHT) ====================
  const mkHairPart = (geo, x, y, z) => {
    const m = mkPart(geo, matHair, x, y, z, headGrp);
    m.name = 'avatar_hair';
    return m;
  };
  // Oberkopf-Kappe: endet sauber hoch an der Stirn (y >= 0.255, weit über Augenbrauen) und legt sich nach hinten über den Schädel
  const hairCap = mkHairPart(
    new THREE.SphereGeometry(0.106, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.43),
    0, 0.214, -0.010
  );
  hairCap.scale.set(0.98, 1.04, 1.04);
  hairCap.rotation.x = -0.34;

  // Hinterkopf-Schale: ausschließlich hintere Kopfhälfte (phi 1.06π..1.94π => z strikt negativ, nie im Gesicht!)
  const hairBackHem = mkHairPart(
    new THREE.SphereGeometry(0.105, 18, 14, Math.PI * 1.06, Math.PI * 0.88, Math.PI * 0.20, Math.PI * 0.62),
    0, 0.198, -0.006
  );
  hairBackHem.scale.set(0.98, 1.04, 1.04);

  if (hairStyle === 'bob') {
    // Offene, sauber außen um Hinterkopf & Nacken laufende Bob-Schale (hinter den Wangen/Ohren, z <= +0.015)
    const bobShell = mkHairPart(
      new THREE.CylinderGeometry(0.103, 0.112, 0.132, 22, 1, true, Math.PI * 0.45, Math.PI * 1.10),
      0, 0.155, -0.014
    );
    bobShell.scale.set(0.99, 1.0, 1.02);
    // Sanfte obere Pony-Welle hoch über der Stirn (y >= 0.255)
    const topWave = mkHairPart(new THREE.SphereGeometry(0.072, 16, 12), 0.010, 0.286, 0.006);
    topWave.scale.set(1.12, 0.36, 0.94);
  } else if (hairStyle === 'bun') {
    // Gepflegter Nackendutt (komplett am Hinterkopf)
    const bun = mkHairPart(new THREE.SphereGeometry(0.045, 16, 12), 0, 0.188, -0.126);
    bun.scale.set(1.06, 0.94, 0.84);
  } else {
    // Gepflegter Kurzhaarschnitt mit sauberem Scheitel-Volumen oben auf dem Kopf
    const sideWave = mkHairPart(new THREE.SphereGeometry(0.074, 16, 12), 0.010, 0.287, 0.002);
    sideWave.scale.set(1.08, 0.34, 0.96);
  }

  // ==================== NAHTLOSE ARME & NATÜRLICH GEFORMTE HÄNDE ====================
  const upperArmGeo = makeAvatarLathe([
    [0.001, -0.255], [0.036, -0.245], [0.040, -0.15], [0.045, -0.05], [0.047, 0.0], [0.032, 0.035], [0.001, 0.045]
  ], 14);
  const forearmGeo = makeAvatarLathe([
    [0.001, -0.235], [0.025, -0.225], [0.030, -0.14], [0.037, -0.04], [0.036, 0.0], [0.001, 0.015]
  ], 14);

  const shoulderX = female ? 0.172 : 0.186; // Sitzt nahtlos IN der Schulterbrücke!
  const buildArm = (sideSign) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideSign * shoulderX, 0.468, 0);
    upperBody.add(shoulder);
    mkPart(new THREE.SphereGeometry(0.048, 12, 10), matShirt, 0, 0, 0, shoulder);
    mkPart(upperArmGeo, matShirt, 0, 0, 0, shoulder);
    if (rolledSleeves) {
      mkPart(new THREE.TorusGeometry(0.039, 0.010, 8, 14), matShirt, 0, -0.228, 0, shoulder).rotation.x = Math.PI / 2;
    }

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.245, 0);
    shoulder.add(elbow);
    const forearmMat = (rolledSleeves || showerMode) ? matSkin : matShirt;
    mkPart(new THREE.SphereGeometry(0.036, 10, 8), forearmMat, 0, 0, 0, elbow);
    mkPart(forearmGeo, forearmMat, 0, 0, 0, elbow);
    if (!rolledSleeves && !showerMode) {
      mkPart(new THREE.CylinderGeometry(0.029, 0.028, 0.024, 12), matShirt, 0, -0.212, 0, elbow);
    }

    // Weich abgerundete Hand (kein Minecraft-Würfel!)
    const handGrp = new THREE.Group();
    handGrp.position.set(0, -0.232, 0);
    elbow.add(handGrp);
    mkPart(new THREE.SphereGeometry(0.032, 12, 10), matSkin, 0, -0.028, 0, handGrp).scale.set(0.82, 1.15, 0.52);
    const fingers = mkPart(new THREE.SphereGeometry(0.026, 10, 8), matSkin, 0, -0.064, 0.010, handGrp);
    fingers.scale.set(0.86, 1.05, 0.44);
    fingers.rotation.x = -0.38;
    const thumb = mkPart(new THREE.CylinderGeometry(0.008, 0.009, 0.038, 8), matSkin, -sideSign * 0.024, -0.028, 0.012, handGrp);
    thumb.rotation.z = sideSign * 0.52;
    thumb.rotation.x = -0.35;

    return { shoulder, elbow, hand: handGrp };
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const updateBlink = (t, seed = 0) => {
    const period = 4.2 + (seed % 1.3);
    const ph = (t + seed * 1.7) % period;
    const blink = ph < 0.15 ? Math.sin((ph / 0.15) * Math.PI) : 0;
    const sy = 0.12 + blink * 1.05;
    eyelids[0].scale.y = sy;
    eyelids[1].scale.y = sy;
  };

  return { root, upperBody, headGrp, leftArm, rightArm, updateBlink };
}

function build3DAvatars(room, objects, rw, rd, warm) {
  avatarsGroup3D = new THREE.Group();
  avatarsGroup3D.visible = !!state.showAvatars;
  avatarRoots3D = [];
  avatarAnimators3D = [];
  scene3D.add(avatarsGroup3D);

  const objC = (o) => ({
    x: (o.x + o.w / 2) / 100 - rw / 2,
    z: (o.y + o.d / 2) / 100 - rd / 2,
    w: o.w / 100,
    d: o.d / 100,
    h: (o.h || 85) / 100
  });

  const placeAvatar = (av, x, z, faceX, faceZ) => {
    const cx = Math.max(-rw / 2 + 0.28, Math.min(rw / 2 - 0.28, x));
    const cz = Math.max(-rd / 2 + 0.28, Math.min(rd / 2 - 0.28, z));
    av.root.position.set(cx, 0, cz);
    av.root.rotation.y = Math.atan2(faceX - cx, faceZ - cz);
    avatarsGroup3D.add(av.root);
    avatarRoots3D.push(av.root);
    return { x: cx, z: cz };
  };

  const matPot = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.24, metalness: 0.82 });
  const matBroth = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.35, metalness: 0.1 });
  const matSpoon = new THREE.MeshStandardMaterial({ color: '#b47b44', roughness: 0.72 });
  const matCup = new THREE.MeshStandardMaterial({ color: '#fafaf9', roughness: 0.18 });
  const matCoffee = new THREE.MeshStandardMaterial({ color: '#3e2723', roughness: 0.28 });
  const matBook = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.65 });
  const matPage = new THREE.MeshStandardMaterial({ color: '#fefce8', roughness: 0.90 });
  const matBasket = new THREE.MeshStandardMaterial({
    map: getFabricTex('av_basket', '#b59268', 5, 4),
    roughness: 0.88
  });
  const matTowelFold = new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.92 });
  const matTowelAccent = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.92 });
  const matSteam = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.30, depthWrite: false });
  const matDrop = new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.55, depthWrite: false });

  if (room.id === 'kueche') {
    // 1. Avatar: 🍳 Kochen an der Kochinsel oder Küchenzeile (mit Kochschürze, Topf & Holzlöffel)
    const insel = objects.find(o => o.type === 'insel');
    const zeile = objects.filter(o => o.type === 'zeile_top').sort((a, b) => (b.w * b.d) - (a.w * a.d))[0];
    const cookTarget = insel || zeile;
    if (cookTarget) {
      const c = objC(cookTarget);
      let ax, az, potX, potZ;
      if (insel) {
        ax = c.x;
        az = c.z - c.d / 2 - 0.34;
        potX = c.x + 0.14;
        potZ = c.z - 0.05;
      } else if (cookTarget.w >= cookTarget.d) {
        ax = c.x + 0.25;
        az = c.z + c.d / 2 + 0.34;
        potX = ax + 0.06;
        potZ = c.z;
      } else {
        const onRight = (cookTarget.x + cookTarget.w) > room.w - 30;
        ax = onRight ? (c.x - c.w / 2 - 0.34) : (c.x + c.w / 2 + 0.34);
        az = c.z + 0.20;
        potX = c.x;
        potZ = az;
      }

      const avCook = createAvatar3D({
        idKey: 'cook',
        shirtColor: '#4a7368',
        pantsColor: '#2c3038',
        hairColor: '#543828',
        skinColor: '#f0c4a5',
        hairStyle: 'bun',
        hasApron: true,
        apronColor: '#e9e2d6',
        rolledSleeves: true,
        female: true,
        scale: 0.98
      });
      placeAvatar(avCook, ax, az, potX, potZ);

      const potGrp = new THREE.Group();
      potGrp.position.set(potX, c.h + 0.016, potZ);
      const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.106, 0.115, 20), matPot);
      potBody.position.y = 0.058;
      potBody.castShadow = true;
      potGrp.add(potBody);
      const broth = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.104, 0.008, 18), matBroth);
      broth.position.y = 0.106;
      potGrp.add(broth);
      [-0.118, 0.118].forEach(hx => {
        const hdl = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0045, 8, 12, Math.PI), matPot);
        hdl.position.set(hx, 0.088, 0);
        hdl.rotation.z = hx < 0 ? Math.PI / 2 : -Math.PI / 2;
        potGrp.add(hdl);
      });
      avatarsGroup3D.add(potGrp);

      const steamPuffs = [];
      for (let i = 0; i < 4; i++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), matSteam);
        puff.position.set(potX, c.h + 0.15, potZ);
        avatarsGroup3D.add(puff);
        steamPuffs.push(puff);
      }

      const spoonGrp = new THREE.Group();
      spoonGrp.position.set(0, -0.03, 0.025);
      spoonGrp.rotation.x = 0.55;
      const spHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0075, 0.18, 8), matSpoon);
      spHandle.position.y = -0.04;
      const spBowl = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), matSpoon);
      spBowl.scale.set(0.85, 1.30, 0.35);
      spBowl.position.y = -0.135;
      spoonGrp.add(spHandle, spBowl);
      avCook.rightArm.hand.add(spoonGrp);

      avatarAnimators3D.push((t) => {
        avCook.updateBlink(t, 0.4);
        avCook.upperBody.rotation.x = 0.04 + Math.sin(t * 1.3) * 0.018;
        avCook.upperBody.rotation.y = Math.sin(t * 0.7) * 0.035;
        avCook.headGrp.rotation.x = 0.18 + Math.sin(t * 1.0) * 0.035;
        avCook.headGrp.rotation.y = Math.sin(t * 0.55) * 0.14 + Math.sin(t * 1.2) * 0.04;
        // Hände sauber ÜBER der 90 cm Arbeitsplatte (y >= 0.98 m) – kein Durchdringen von Insel/Zeile!
        avCook.rightArm.shoulder.rotation.x = -0.56 + Math.sin(t * 2.8) * 0.07;
        avCook.rightArm.shoulder.rotation.z = -0.10 + Math.cos(t * 2.8) * 0.05;
        avCook.rightArm.elbow.rotation.x = -1.16 + Math.cos(t * 2.8) * 0.08;
        avCook.leftArm.shoulder.rotation.x = -0.46 + Math.sin(t * 1.3) * 0.02;
        avCook.leftArm.elbow.rotation.x = -1.04;
        steamPuffs.forEach((p, idx) => {
          const phase = (t * 0.48 + idx / 4) % 1;
          p.position.y = c.h + 0.14 + phase * 0.38;
          p.position.x = potX + Math.sin(t * 2.0 + idx * 1.8) * 0.032;
          p.position.z = potZ + Math.cos(t * 1.6 + idx * 1.5) * 0.032;
          p.scale.setScalar(0.5 + phase * 0.95);
        });
      });
    }

    // 2. Avatar: ☕ Gemütlich Kaffee trinken am Esstisch / auf der Eckbank – MIT KLASSISCHEM SCHNAUZER!
    const table = objects.find(o => o.type === 'esstisch');
    const benches = objects.filter(o => o.type === 'eckbank');
    if (table) {
      const tc = objC(table);
      let sx, sz;
      if (benches.length) {
        const mainBench = [...benches].sort((a, b) => Math.max(b.w, b.d) - Math.max(a.w, a.d))[0];
        const bc = objC(mainBench);
        // Leicht nach vorn auf die Sitzfläche Richtung Tisch rücken
        const toTX = tc.x - bc.x, toTZ = tc.z - bc.z;
        const tLen = Math.hypot(toTX, toTZ) || 1;
        sx = bc.x + (toTX / tLen) * 0.06;
        sz = bc.z + (toTZ / tLen) * 0.06;
      } else {
        const alongX = table.w >= table.d;
        if (alongX) {
          const colsX = Math.max(1, Math.min(3, Math.floor(table.w / 62)));
          const pxCm = table.x + 0.5 * (table.w / colsX);
          const pyCm = table.y + table.d + 28;
          sx = pxCm / 100 - rw / 2;
          sz = pyCm / 100 - rd / 2;
        } else {
          const colsY = Math.max(1, Math.min(3, Math.floor(table.d / 62)));
          const pxCm = table.x - 28;
          const pyCm = table.y + 0.5 * (table.d / colsY);
          sx = pxCm / 100 - rw / 2;
          sz = pyCm / 100 - rd / 2;
        }
      }
      const avDine = createAvatar3D({
        idKey: 'dine_schnauzer',
        shirtColor: '#3f5a4a',
        innerShirtColor: '#f5f2ea',
        pantsColor: '#3f3f46',
        hairColor: '#7a7d85',
        skinColor: '#efc3a4',
        hairStyle: 'short',
        cardigan: true,
        glasses: true,
        hasMustache: true,
        female: false,
        seated: true,
        scale: 1.0
      });
      const placedDine = placeAvatar(avDine, sx, sz, tc.x, tc.z);

      const dirToTableX = tc.x - placedDine.x;
      const dirToTableZ = tc.z - placedDine.z;
      const dLen = Math.hypot(dirToTableX, dirToTableZ) || 1;
      const saucerX = placedDine.x + (dirToTableX / dLen) * 0.44;
      const saucerZ = placedDine.z + (dirToTableZ / dLen) * 0.44;
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.012, 18), matCup);
      saucer.position.set(saucerX, tc.h + 0.008, saucerZ);
      saucer.castShadow = true;
      avatarsGroup3D.add(saucer);

      const cupGrp = new THREE.Group();
      cupGrp.position.set(0, -0.04, 0.045);
      const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.030, 0.082, 16), matCup);
      cupBody.castShadow = true;
      cupGrp.add(cupBody);
      const cupHandle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 8, 14, Math.PI * 1.3), matCup);
      cupHandle.position.set(0.036, 0.004, 0);
      cupHandle.rotation.z = -Math.PI * 0.65;
      cupGrp.add(cupHandle);
      const coffeeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.006, 14), matCoffee);
      coffeeTop.position.y = 0.035;
      cupGrp.add(coffeeTop);
      avDine.rightArm.hand.add(cupGrp);

      avatarAnimators3D.push((t) => {
        avDine.updateBlink(t, 1.9);
        const cycle = (t % 6.8) / 6.8;
        const sip = cycle > 0.28 && cycle < 0.62 ? Math.sin(((cycle - 0.28) / 0.34) * Math.PI) : 0;
        avDine.upperBody.rotation.x = 0.02 + Math.sin(t * 1.0) * 0.015;
        avDine.headGrp.rotation.y = (Math.sin(t * 0.45) * 0.20 + Math.sin(t * 0.95) * 0.06) * (1 - sip);
        avDine.headGrp.rotation.x = 0.06 - sip * 0.12;
        // Beide Hände sauber ÜBER der 76 cm Tischplatte (y >= 0.78 m) – kein Durchdringen des Esstischs!
        avDine.rightArm.shoulder.rotation.x = -0.54 - sip * 0.34;
        avDine.rightArm.shoulder.rotation.z = 0.06 + sip * 0.08;
        avDine.rightArm.elbow.rotation.x = -1.52 - sip * 0.32;
        avDine.leftArm.shoulder.rotation.x = -0.48 + Math.sin(t * 0.8) * 0.015;
        avDine.leftArm.elbow.rotation.x = -1.68;
      });
    }

    // 3. Avatar: 📖 Entspannen & Lesen auf dem Sofa (sauber auf der Sitzfläche)
    const sofa = objects.find(o => o.type === 'sofa');
    if (sofa) {
      const sc = objC(sofa);
      const alongZ = sofa.d >= sofa.w;
      const onLeft = sofa.x < room.w / 2;
      const avSofa = createAvatar3D({
        idKey: 'sofa',
        shirtColor: '#b96952',
        innerShirtColor: '#f5f0e8',
        pantsColor: '#44403c',
        hairColor: '#c2c5cc',
        skinColor: '#f1c7aa',
        hairStyle: 'bob',
        cardigan: true,
        female: true,
        seated: true,
        scale: 0.96
      });
      // Genau vor der Rückenlehne auf dem Sitzkissen positionieren (kein Durchragen durch das Sofa!)
      const seatX = sc.x + (alongZ ? (onLeft ? 0.16 : -0.16) : 0);
      const seatZ = sc.z + (alongZ ? -0.18 : (sofa.y < room.d / 2 ? 0.16 : -0.16));
      const fx = alongZ ? (onLeft ? seatX + 1.5 : seatX - 1.5) : seatX;
      const fz = alongZ ? seatZ : (sofa.y < room.d / 2 ? seatZ + 1.5 : seatZ - 1.5);
      placeAvatar(avSofa, seatX, seatZ, fx, fz);

      const bookGrp = new THREE.Group();
      bookGrp.position.set(0, 0.27, 0.34);
      bookGrp.rotation.x = -0.48;
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.19), matBook);
      bookGrp.add(spine);
      [-1, 1].forEach(side => {
        const half = new THREE.Group();
        half.rotation.z = side * 0.26;
        const cov = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.008, 0.19), matBook);
        cov.position.x = side * 0.068;
        const pg = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.014, 0.18), matPage);
        pg.position.set(side * 0.065, 0.009, 0);
        half.add(cov, pg);
        bookGrp.add(half);
      });
      avSofa.upperBody.add(bookGrp);

      avatarAnimators3D.push((t) => {
        avSofa.updateBlink(t, 3.1);
        avSofa.upperBody.rotation.x = -0.07 + Math.sin(t * 0.85) * 0.018;
        avSofa.headGrp.rotation.x = 0.24 + Math.sin(t * 0.45) * 0.05;
        avSofa.headGrp.rotation.y = Math.sin(t * 0.32) * 0.14;
        avSofa.leftArm.shoulder.rotation.x = -0.58;
        avSofa.leftArm.shoulder.rotation.z = 0.12;
        avSofa.leftArm.elbow.rotation.x = -0.80;
        const pageTurn = Math.max(0, Math.sin(t * 0.85) - 0.80) * 3.4;
        avSofa.rightArm.shoulder.rotation.x = -0.58 - pageTurn * 0.15;
        avSofa.rightArm.shoulder.rotation.z = -0.12 - pageTurn * 0.09;
        avSofa.rightArm.elbow.rotation.x = -0.80 - pageTurn * 0.22;
      });
    }
  } else {
    // BAD EG & BAD OG
    const vanity = objects.find(o => o.type === 'waschtisch' || o.type === 'doppelwaschtisch');
    if (vanity) {
      const vc = objC(vanity);
      const againstLeft = vanity.x < 25;
      const againstRight = (vanity.x + vanity.w) > room.w - 25;
      const againstBottom = (vanity.y + vanity.d) > room.d - 25;
      let ax = vc.x, az = vc.z;
      if (againstLeft) ax = vc.x + vc.w / 2 + 0.34;
      else if (againstRight) ax = vc.x - vc.w / 2 - 0.34;
      else if (againstBottom) az = vc.z - vc.d / 2 - 0.34;
      else az = vc.z + vc.d / 2 + 0.34;

      const avBath = createAvatar3D({
        idKey: 'bath_' + room.id,
        shirtColor: '#4c657d',
        pantsColor: '#27303d',
        hairColor: '#5c4230',
        skinColor: '#f0c4a5',
        hairStyle: 'short',
        rolledSleeves: true,
        scale: 0.98
      });
      placeAvatar(avBath, ax, az, vc.x, vc.z);

      avatarAnimators3D.push((t) => {
        avBath.updateBlink(t, 0.9);
        avBath.upperBody.rotation.x = 0.04 + Math.sin(t * 1.4) * 0.018;
        avBath.headGrp.rotation.y = Math.sin(t * 0.7) * 0.14;
        avBath.headGrp.rotation.x = 0.05 + Math.sin(t * 1.4) * 0.04;
        // Hände sauber über dem 85 cm Waschtischbecken
        avBath.rightArm.shoulder.rotation.x = -0.52 + Math.sin(t * 3.4) * 0.06;
        avBath.rightArm.shoulder.rotation.z = -0.08;
        avBath.rightArm.elbow.rotation.x = -1.08 + Math.cos(t * 3.4) * 0.09;
        avBath.leftArm.shoulder.rotation.x = -0.48 + Math.cos(t * 2.9) * 0.04;
        avBath.leftArm.shoulder.rotation.z = 0.08;
        avBath.leftArm.elbow.rotation.x = -1.04;
      });
    }

    const wt = objects.find(o => o.type === 'waschturm');
    if (room.id === 'bad_eg' && wt) {
      const wc = objC(wt);
      // Ausreichend Abstand vor dem Waschturm (52 cm vor Gerätefront), damit Hände & Handtuch nie ins Gerät ragen
      const ax = wt.x < room.w / 2 ? wc.x + wc.w / 2 + 0.52 : wc.x - wc.w / 2 - 0.52;
      const az = wc.z + 0.08;
      const avLaundry = createAvatar3D({
        idKey: 'laundry',
        shirtColor: '#c18552',
        innerShirtColor: '#fafaf9',
        pantsColor: '#374151',
        hairColor: '#c4c7ce',
        skinColor: '#f1c7aa',
        hairStyle: 'bob',
        cardigan: true,
        glasses: true,
        female: true,
        scale: 0.95
      });
      placeAvatar(avLaundry, ax, az, wc.x, wc.z);

      const foldedTowel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.052, 0.16), matTowelFold);
      foldedTowel.position.set(0, 0.22, 0.24);
      foldedTowel.castShadow = true;
      avLaundry.upperBody.add(foldedTowel);

      const bskX = ax + (wt.x < room.w / 2 ? 0.18 : -0.18);
      const bskZ = az + 0.42;
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.135, 0.28, 16), matBasket);
      basket.position.set(bskX, 0.14, bskZ);
      basket.castShadow = true;
      avatarsGroup3D.add(basket);
      const topCloth = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 8), matTowelAccent);
      topCloth.scale.set(1, 0.42, 0.95);
      topCloth.position.set(bskX, 0.28, bskZ);
      avatarsGroup3D.add(topCloth);

      avatarAnimators3D.push((t) => {
        avLaundry.updateBlink(t, 2.5);
        const bend = 0.04 + Math.sin(t * 1.15) * 0.035;
        avLaundry.upperBody.rotation.x = bend;
        avLaundry.headGrp.rotation.x = 0.12;
        avLaundry.headGrp.rotation.y = Math.sin(t * 0.6) * 0.12;
        avLaundry.leftArm.shoulder.rotation.x = -0.34 - bend * 0.4;
        avLaundry.leftArm.shoulder.rotation.z = 0.14;
        avLaundry.leftArm.elbow.rotation.x = -1.10;
        avLaundry.rightArm.shoulder.rotation.x = -0.34 - bend * 0.4;
        avLaundry.rightArm.shoulder.rotation.z = -0.14;
        avLaundry.rightArm.elbow.rotation.x = -1.10;
        foldedTowel.position.y = 0.23 + Math.sin(t * 1.15) * 0.02;
      });
    }

    const shower = objects.find(o => o.type === 'dusche' || o.type === 'dusche_eck');
    if (shower) {
      const sc = objC(shower);
      // 1 Person unter der Dusche (mit Badehose, barfuß, kollisionsfrei unter dem Regenduschkopf)
      const sx = sc.x;
      const sz = Math.max(sc.z - sc.d / 2 + 0.40, Math.min(sc.z + sc.d / 2 - 0.36, sc.z - sc.d / 2 + 0.44));
      const avShower = createAvatar3D({
        idKey: 'shower_' + room.id,
        pantsColor: '#1d4ed8',
        hairColor: '#3b281c',
        skinColor: '#efc0a0',
        hairStyle: 'short',
        showerMode: true,
        scale: 0.96
      });
      // Blick leicht aus der Dusche heraus Richtung Raummitte
      const lookX = sx > 0 ? sx - 0.45 : sx + 0.45;
      const lookZ = sz + 0.45;
      placeAvatar(avShower, sx, sz, lookX, lookZ);
      avShower.root.position.y = 0.028; // Steht exakt auf der bodengleichen Duschfläche

      // Animierter Regendusch-Strahl rund um die duschende Person
      const drops = [];
      for (let i = 0; i < 12; i++) {
        const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6), matDrop);
        const angle = (i / 12) * Math.PI * 2;
        const rad = i < 4 ? 0.075 : 0.165;
        drop.position.set(sx + Math.cos(angle) * rad, 1.5, sz + Math.sin(angle) * rad);
        avatarsGroup3D.add(drop);
        drops.push({ mesh: drop, phaseOff: (i * 0.13) % 1 });
      }
      avatarAnimators3D.push((t) => {
        avShower.updateBlink(t, 1.7);
        avShower.upperBody.rotation.x = -0.04 + Math.sin(t * 1.2) * 0.025;
        avShower.headGrp.rotation.x = -0.14 + Math.sin(t * 1.3) * 0.05;
        avShower.headGrp.rotation.y = Math.sin(t * 0.85) * 0.16;
        // Kompakt angewinkelte Arme beim Haarewaschen (bleiben eng am Körper -> 0 Wand-/Duschmauer-Kollision auch bei 85×85 cm!)
        avShower.rightArm.shoulder.rotation.x = -1.62 + Math.sin(t * 3.1) * 0.11;
        avShower.rightArm.shoulder.rotation.z = 0.22;
        avShower.rightArm.elbow.rotation.x = -1.48 + Math.cos(t * 3.1) * 0.10;
        avShower.leftArm.shoulder.rotation.x = -1.46 + Math.cos(t * 2.7) * 0.10;
        avShower.leftArm.shoulder.rotation.z = -0.22;
        avShower.leftArm.elbow.rotation.x = -1.42 + Math.sin(t * 2.7) * 0.10;
        drops.forEach(d => {
          const p = (t * 1.75 + d.phaseOff) % 1;
          d.mesh.position.y = 2.08 - p * 1.96;
        });
      });
    }
  }
}
