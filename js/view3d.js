// ==================== 3D VIEW (THREE.JS HIGH DETAIL) ====================
let scene3D, camera3D, renderer3D, anim3DId;
let orbitTheta = 0.72, orbitPhi = 0.92, orbitRadius = 7.2;
let orbitTarget = new THREE.Vector3(0, 0.8, 0);
let is3DDragging = false, last3DX = 0, last3DY = 0;
let texCache = {};

function makeCanvasTex(key, drawFn, repeatX = 1, repeatY = 1) {
  if (texCache[key]) {
    const t = texCache[key].clone();
    t.needsUpdate = true;
    t.repeat.set(repeatX, repeatY);
    return t;
  }
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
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
      const shade = (i % 3 - 1) * 8;
      g.fillStyle = `rgb(${196 + shade}, ${154 + shade}, ${108 + shade})`;
      g.fillRect(i * pw, 0, pw - 2, H);
      g.strokeStyle = 'rgba(92, 60, 28, 0.16)';
      g.lineWidth = 1.5;
      for (let k = 0; k < 14; k++) {
        g.beginPath();
        const x0 = i * pw + Math.random() * pw;
        g.moveTo(x0, 0);
        g.bezierCurveTo(x0 + 4, H * 0.3, x0 - 4, H * 0.7, x0 + 2, H);
        g.stroke();
      }
      g.fillStyle = 'rgba(70, 45, 20, 0.35)';
      g.fillRect((i + 1) * pw - 2, 0, 2, H);
      const jointY = ((i * 173) % (H - 80)) + 40;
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
        g.fillStyle = warm ? `rgb(${232 - d},${226 - d},${216 - d})` : `rgb(${228 - d},${232 - d},${236 - d})`;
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
    for (let i = 0; i < 4500; i++) {
      const v = 232 + Math.floor(Math.random() * 18);
      g.fillStyle = `rgba(${v},${v - 1},${v - 3},0.35)`;
      g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
  }, 3, 2);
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
    renderer3D.toneMappingExposure = 1.08;
    renderer3D.outputEncoding = THREE.sRGBEncoding;
    container.innerHTML = '';
    container.appendChild(renderer3D.domElement);

    camera3D = new THREE.PerspectiveCamera(44, container.clientWidth / container.clientHeight, 0.2, 45);

    const dom = renderer3D.domElement;
    dom.addEventListener('pointerdown', (e) => {
      is3DDragging = true; last3DX = e.clientX; last3DY = e.clientY;
      dom.setPointerCapture(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (!is3DDragging) return;
      const dx = e.clientX - last3DX;
      const dy = e.clientY - last3DY;
      last3DX = e.clientX; last3DY = e.clientY;
      orbitTheta -= dx * 0.0075;
      orbitPhi = Math.max(0.18, Math.min(1.48, orbitPhi - dy * 0.0075));
      update3DCameraPos();
    });
    dom.addEventListener('pointerup', () => { is3DDragging = false; });
    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      orbitRadius = Math.max(2.4, Math.min(16, orbitRadius + e.deltaY * 0.005));
      update3DCameraPos();
    }, { passive: false });

    const animate3D = () => {
      anim3DId = requestAnimationFrame(animate3D);
      if (state.activeTab === '3d' && scene3D && renderer3D) {
        renderer3D.render(scene3D, camera3D);
      }
    };
    animate3D();
  }

  // UI-Buttons mit gespeichertem 3D-Status synchronisieren
  sync3DControlButtons();
  resize3D();
  build3DScene();
  set3DCamera('iso');
}

function sync3DControlButtons() {
  const matMode = state.mat3d || 'warm';
  const lightMode = state.light3d || 'day';
  const mw = document.getElementById('matbtn-white');
  const mwa = document.getElementById('matbtn-warm');
  if (mw && mwa) {
    mw.className = matMode === 'white'
      ? 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-white text-zinc-900 shadow-sm'
      : 'px-2.5 py-1 rounded-lg text-xs font-semibold text-zinc-600';
    mwa.className = matMode === 'warm'
      ? 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-white text-zinc-900 shadow-sm'
      : 'px-2.5 py-1 rounded-lg text-xs font-semibold text-zinc-600';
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

function update3DCameraPos() {
  if (!camera3D) return;
  const x = orbitTarget.x + orbitRadius * Math.sin(orbitPhi) * Math.sin(orbitTheta);
  const y = orbitTarget.y + orbitRadius * Math.cos(orbitPhi);
  const z = orbitTarget.z + orbitRadius * Math.sin(orbitPhi) * Math.cos(orbitTheta);
  camera3D.position.set(x, Math.max(0.35, y), z);
  camera3D.lookAt(orbitTarget);
}

function set3DCamera(preset) {
  const room = ROOMS[state.activeRoom];
  const diag = Math.hypot(room.w / 100, room.d / 100);
  orbitTarget.set(0, 0.85, 0);
  if (preset === 'iso') { orbitTheta = 0.68; orbitPhi = 0.92; orbitRadius = Math.max(4.4, diag * 0.95); }
  if (preset === 'eye') { orbitTheta = 0.32; orbitPhi = 1.32; orbitRadius = Math.max(3.6, diag * 0.72); orbitTarget.set(0, 1.15, 0); }
  if (preset === 'top') { orbitTheta = 0.01; orbitPhi = 0.22; orbitRadius = Math.max(5.2, diag * 1.12); }
  if (preset === 'side') { orbitTheta = 1.48; orbitPhi = 1.12; orbitRadius = Math.max(4.5, diag * 0.9); }
  update3DCameraPos();
}

function set3DMaterial(mode) {
  state.mat3d = mode;
  sync3DControlButtons();
  build3DScene();
  saveState();
}

function set3DLighting(mode) {
  state.light3d = mode;
  sync3DControlButtons();
  build3DScene();
  saveState();
}

function toggleFrontWalls(show) {
  state.showFrontWalls = show;
  build3DScene();
  saveState();
}

function build3DScene() {
  const isNight = state.light3d === 'night';
  scene3D = new THREE.Scene();
  scene3D.background = new THREE.Color(isNight ? '#0f172a' : '#e4e4e7');
  if (renderer3D) {
    renderer3D.toneMappingExposure = isNight ? 1.15 : 1.06;
  }

  const room = ROOMS[state.activeRoom];
  const v = getActiveVariant();
  const rw = room.w / 100;
  const rd = room.d / 100;
  const rh = 2.55;
  const warm = state.mat3d === 'warm';

  // Lights (Tag vs. Nacht)
  const hemi = new THREE.HemisphereLight(
    isNight ? '#475569' : '#ffffff',
    isNight ? '#0f172a' : '#d6d3d1',
    isNight ? 0.28 : 0.85
  );
  scene3D.add(hemi);

  const dir = new THREE.DirectionalLight(isNight ? '#93c5fd' : '#fffbf0', isNight ? 0.22 : 0.95);
  dir.position.set(rw * 0.9, 6.5, rd * 0.65);
  dir.castShadow = true;
  dir.shadow.mapSize.set(2048, 2048);
  dir.shadow.camera.near = 1;
  dir.shadow.camera.far = 22;
  const sc = Math.max(rw, rd) * 0.85;
  dir.shadow.camera.left = -sc; dir.shadow.camera.right = sc;
  dir.shadow.camera.top = sc; dir.shadow.camera.bottom = -sc;
  dir.shadow.bias = -0.0004;
  dir.shadow.normalBias = 0.035;
  scene3D.add(dir);

  const fill = new THREE.DirectionalLight(isNight ? '#1e3a8a' : '#e0f2fe', isNight ? 0.14 : 0.35);
  fill.position.set(-rw, 3.5, -rd);
  scene3D.add(fill);

  // Shared materials
  const matPlaster = new THREE.MeshStandardMaterial({ map: getPlasterTex(), roughness: 0.88 });
  const matFloor = state.activeRoom === 'kueche'
    ? new THREE.MeshStandardMaterial({ map: getOakTex(Math.max(2, rw * 0.8), Math.max(3, rd * 0.6)), roughness: 0.55 })
    : new THREE.MeshStandardMaterial({ map: getTileTex(Math.max(2, rw * 1.4), Math.max(2, rd * 1.4), warm), roughness: 0.42 });
  const matWood = new THREE.MeshStandardMaterial({ map: getOakTex(1, 1), roughness: 0.5 });
  const matWhitePure = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.38 });
  const matCabinet = new THREE.MeshStandardMaterial({ color: warm ? '#f3efe9' : '#f8fafc', roughness: 0.42 });
  const matCounter = warm ? matWood : new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.35 });
  const matMetalDark = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.35, metalness: 0.55 });
  const matChrome = new THREE.MeshStandardMaterial({ color: '#d4d4d8', roughness: 0.2, metalness: 0.85 });
  const matGlass = new THREE.MeshPhysicalMaterial({ color: isNight ? '#1e293b' : '#e0f2fe', transparent: true, opacity: isNight ? 0.55 : 0.30, roughness: 0.08, metalness: 0.05, depthWrite: false });
  const matWindowGlass = new THREE.MeshStandardMaterial({
    color: isNight ? '#0f172a' : '#dbeafe',
    emissive: isNight ? '#1e293b' : '#bae6fd',
    emissiveIntensity: isNight ? 0.25 : 0.35,
    roughness: 0.12,
    metalness: 0.2
  });
  const matFabric = new THREE.MeshStandardMaterial({ color: warm ? '#a8a29e' : '#94a3b8', roughness: 0.92 });

  const addBox = (w, h, d, mat, x, y, z, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (shadow) { m.castShadow = true; m.receiveShadow = true; }
    scene3D.add(m);
    return m;
  };

  // Floor & Base slab (sauber vertikal getrennt gegen Z-Fighting / Flackern)
  addBox(rw + 0.24, 0.14, rd + 0.24, new THREE.MeshStandardMaterial({ color: isNight ? '#334155' : '#a1a1aa', roughness: 0.9 }), 0, -0.08, 0, false);
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), matFloor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0.002;
  floorMesh.receiveShadow = true;
  scene3D.add(floorMesh);

  // Walls (Back = -Z, Left = -X, Front = +Z, Right = +X)
  const wt = 0.14;
  addBox(rw + wt * 2, rh, wt, matPlaster, 0, rh / 2, -rd / 2 - wt / 2);
  addBox(wt, rh, rd + wt * 2, matPlaster, -rw / 2 - wt / 2, rh / 2, 0);
  if (state.showFrontWalls) {
    addBox(rw + wt * 2, rh, wt, matPlaster, 0, rh / 2, rd / 2 + wt / 2);
    addBox(wt, rh, rd + wt * 2, matPlaster, rw / 2 + wt / 2, rh / 2, 0);
  } else {
    // Niedrige Schnittkante für ausgeblendete Vorderwände
    const cutMat = new THREE.MeshStandardMaterial({ color: isNight ? '#475569' : '#d4d4d8', roughness: 0.85 });
    addBox(rw + wt * 2, 0.12, wt, cutMat, 0, 0.06, rd / 2 + wt / 2, false);
    addBox(wt, 0.12, rd + wt * 2, cutMat, rw / 2 + wt / 2, 0.06, 0, false);
  }

  // Sockelleisten an Rück- & Seitenwand
  const skMat = warm ? matWood : matWhitePure;
  addBox(rw, 0.07, 0.018, skMat, 0, 0.035, -rd / 2 + 0.01, false);
  addBox(0.018, 0.07, rd, skMat, -rw / 2 + 0.01, 0.035, 0, false);

  // Kamin im Bad EG
  if (room.chimney) {
    const ch = room.chimney;
    const chw = ch.w / 100, chd = ch.d / 100;
    const chx = (ch.x + ch.w / 2) / 100 - rw / 2;
    const chz = (ch.y + ch.d / 2) / 100 - rd / 2;
    addBox(chw, rh, chd, matPlaster, chx, rh / 2, chz);
  }

  // Trennwand bzw. HEB-Stahlträger am Wanddurchbruch in Wohnküche EG
  if (room.splitY) {
    const sz = room.splitY / 100 - rd / 2;
    if (v.breakthrough) {
      // Linker & rechter Wandpfeiler (je 60 cm)
      addBox(0.60, rh, 0.16, matPlaster, -rw / 2 + 0.30, rh / 2, sz);
      addBox(0.60, rh, 0.16, matPlaster, rw / 2 - 0.30, rh / 2, sz);
      // HEB-Doppel-T-Stahlträger (sichtbar unter der Decke)
      const span = rw - 1.10;
      const beamY = 2.24;
      const matSteel = new THREE.MeshStandardMaterial({ color: '#3f3f46', roughness: 0.35, metalness: 0.75 });
      addBox(span, 0.025, 0.20, matSteel, 0, beamY - 0.09, sz); // Unterflansch
      addBox(span, 0.16, 0.025, matSteel, 0, beamY, sz);        // Steg
      addBox(span, 0.025, 0.20, matSteel, 0, beamY + 0.09, sz); // Oberflansch
      // Deckensturz über Stahlträger
      addBox(rw - 1.20, rh - (beamY + 0.10), 0.16, matPlaster, 0, beamY + 0.10 + (rh - (beamY + 0.10)) / 2, sz);
    } else {
      // Geschlossene Trennwand mit Türdurchgang (90 cm)
      const doorStart = 1.55, doorEnd = 2.45;
      addBox(doorStart, rh, 0.16, matPlaster, -rw / 2 + doorStart / 2, rh / 2, sz);
      addBox(rw - doorEnd, rh, 0.16, matPlaster, -rw / 2 + doorEnd + (rw - doorEnd) / 2, rh / 2, sz);
      addBox(0.90, rh - 2.08, 0.16, matPlaster, -rw / 2 + 2.00, 2.08 + (rh - 2.08) / 2, sz);
      // Weiße Türzarge
      addBox(0.05, 2.08, 0.18, matWhitePure, -rw / 2 + doorStart + 0.025, 1.04, sz);
      addBox(0.05, 2.08, 0.18, matWhitePure, -rw / 2 + doorEnd - 0.025, 1.04, sz);
      addBox(0.90, 0.05, 0.18, matWhitePure, -rw / 2 + 2.00, 2.08, sz);
    }
  }

  // Windows (Nord & West voll plastisch; Ost & Süd voll bei Vorderwänden bzw. als Markierung im Schnitt)
  const matWinFrame = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 });
  (room.windows || []).forEach(win => {
    const len = win.len / 100;
    const pos = (win.pos + win.len / 2) / 100;
    const sillMat = warm ? matWood : matWinFrame;
    if (win.wall === 'top') {
      const wx = pos - rw / 2, wz = -rd / 2 + 0.035;
      addBox(len - 0.06, 1.22, 0.02, matWindowGlass, wx, 1.55, -rd / 2 + 0.018, false);
      addBox(len + 0.12, 0.05, 0.18, sillMat, wx, 0.91, -rd / 2 + 0.06);
      addBox(len + 0.04, 0.055, 0.065, matWinFrame, wx, 2.18, wz);
      addBox(len + 0.04, 0.055, 0.065, matWinFrame, wx, 0.955, wz);
      addBox(0.055, 1.28, 0.065, matWinFrame, wx - len / 2, 1.56, wz);
      addBox(0.055, 1.28, 0.065, matWinFrame, wx + len / 2, 1.56, wz);
      addBox(0.035, 1.22, 0.055, matWinFrame, wx, 1.56, wz + 0.008);
      addBox(0.02, 0.09, 0.03, matChrome, wx + 0.05, 1.48, wz + 0.04, false);
    } else if (win.wall === 'left') {
      const wz = pos - rd / 2, wx = -rw / 2 + 0.035;
      addBox(0.02, 1.22, len - 0.06, matWindowGlass, -rw / 2 + 0.018, 1.55, wz, false);
      addBox(0.18, 0.05, len + 0.12, sillMat, -rw / 2 + 0.06, 0.91, wz);
      addBox(0.065, 0.055, len + 0.04, matWinFrame, wx, 2.18, wz);
      addBox(0.065, 0.055, len + 0.04, matWinFrame, wx, 0.955, wz);
      addBox(0.065, 1.28, 0.055, matWinFrame, wx, 1.56, wz - len / 2);
      addBox(0.065, 1.28, 0.055, matWinFrame, wx, 1.56, wz + len / 2);
      addBox(0.055, 1.22, 0.035, matWinFrame, wx + 0.008, 1.56, wz);
      addBox(0.03, 0.09, 0.02, matChrome, wx + 0.04, 1.48, wz + 0.05, false);
    } else if (win.wall === 'right') {
      const wz = pos - rd / 2;
      if (state.showFrontWalls) {
        const wx = rw / 2 - 0.035;
        addBox(0.02, 1.22, len - 0.06, matWindowGlass, rw / 2 - 0.018, 1.55, wz, false);
        addBox(0.18, 0.05, len + 0.12, sillMat, rw / 2 - 0.06, 0.91, wz);
        addBox(0.065, 0.055, len + 0.04, matWinFrame, wx, 2.18, wz);
        addBox(0.065, 0.055, len + 0.04, matWinFrame, wx, 0.955, wz);
        addBox(0.065, 1.28, 0.055, matWinFrame, wx, 1.56, wz - len / 2);
        addBox(0.065, 1.28, 0.055, matWinFrame, wx, 1.56, wz + len / 2);
        addBox(0.055, 1.22, 0.035, matWinFrame, wx - 0.008, 1.56, wz);
      } else {
        addBox(wt + 0.02, 0.04, len, matWindowGlass, rw / 2 + wt / 2, 0.14, wz, false);
        addBox(0.04, 0.05, len + 0.06, matWinFrame, rw / 2 + wt / 2, 0.145, wz, false);
      }
    } else if (win.wall === 'bottom') {
      const wx = pos - rw / 2;
      if (state.showFrontWalls) {
        const wz = rd / 2 - 0.035;
        addBox(len - 0.06, 1.22, 0.02, matWindowGlass, wx, 1.55, rd / 2 - 0.018, false);
        addBox(len + 0.12, 0.05, 0.18, sillMat, wx, 0.91, rd / 2 - 0.06);
        addBox(len + 0.04, 0.055, 0.065, matWinFrame, wx, 2.18, wz);
        addBox(len + 0.04, 0.055, 0.065, matWinFrame, wx, 0.955, wz);
        addBox(0.055, 1.28, 0.065, matWinFrame, wx - len / 2, 1.56, wz);
        addBox(0.055, 1.28, 0.065, matWinFrame, wx + len / 2, 1.56, wz);
        addBox(0.035, 1.22, 0.055, matWinFrame, wx, 1.56, wz - 0.008);
      } else {
        addBox(len, 0.04, wt + 0.02, matWindowGlass, wx, 0.14, rd / 2 + wt / 2, false);
        addBox(len + 0.06, 0.05, 0.04, matWinFrame, wx, 0.145, rd / 2 + wt / 2, false);
      }
    }
  });

  // Doors
  const doorLeafMat = warm ? matWood : new THREE.MeshStandardMaterial({ color: '#f4f4f5', roughness: 0.4 });
  (room.doors || []).forEach(dr => {
    const len = dr.len / 100;
    const pos = (dr.pos + dr.len / 2) / 100;
    if (dr.wall === 'left') {
      const wz = pos - rd / 2, wx = -rw / 2 + 0.02;
      addBox(0.06, 2.08, len + 0.1, matWhitePure, wx, 1.04, wz);
      addBox(0.04, 2.02, len, doorLeafMat, wx + 0.025, 1.01, wz);
      addBox(0.08, 0.03, 0.12, matMetalDark, wx + 0.06, 1.02, wz + len * 0.36);
    } else if (dr.wall === 'right' && state.showFrontWalls) {
      const wz = pos - rd / 2, wx = rw / 2 - 0.02;
      addBox(0.06, 2.08, len + 0.1, matWhitePure, wx, 1.04, wz);
      addBox(0.04, 2.02, len, doorLeafMat, wx - 0.025, 1.01, wz);
      addBox(0.08, 0.03, 0.12, matMetalDark, wx - 0.06, 1.02, wz + len * 0.36);
    } else if (dr.wall === 'bottom' && state.showFrontWalls) {
      const wx = pos - rw / 2, wz = rd / 2 - 0.02;
      addBox(len + 0.1, 2.08, 0.06, matWhitePure, wx, 1.04, wz);
      addBox(len, 2.02, 0.04, doorLeafMat, wx, 1.01, wz - 0.025);
      addBox(0.12, 0.03, 0.08, matMetalDark, wx + len * 0.36, 1.02, wz - 0.06);
    }
  });

  // Objects in 3D
  let nightSpotCount = 0;
  (v.objects || []).forEach(o => {
    const ow = o.w / 100, od = o.d / 100, oh = (o.h || 85) / 100;
    const cx = (o.x + o.w / 2) / 100 - rw / 2;
    const cz = (o.y + o.d / 2) / 100 - rd / 2;

    // Deckenleuchten / Pendelleuchten (besonders wirkungsvoll in der Nacht-Ansicht)
    if (o.type === 'led_spot') {
      const isPendant = /pendel|esstisch|insel|eckbank/i.test(o.name || '');
      const lampY = isPendant ? 1.88 : (rh - 0.04);
      if (isPendant) {
        addBox(0.015, rh - lampY, 0.015, matMetalDark, cx, lampY + (rh - lampY) / 2, cz, false);
        const shade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.16, 0.14, 18),
          new THREE.MeshStandardMaterial({ color: isNight ? '#fef3c7' : '#27272a', emissive: isNight ? '#f59e0b' : '#000000', emissiveIntensity: isNight ? 0.95 : 0, roughness: 0.4 })
        );
        shade.position.set(cx, lampY, cz);
        scene3D.add(shade);
      } else {
        const spotMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16),
          new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: isNight ? '#fde68a' : '#ffffff', emissiveIntensity: isNight ? 1.3 : 0.15 })
        );
        spotMesh.position.set(cx, lampY, cz);
        scene3D.add(spotMesh);
      }
      if (isNight) {
        const pt = new THREE.PointLight('#ffdca8', 1.15, 6.2, 1.4);
        pt.position.set(cx, lampY - 0.12, cz);
        scene3D.add(pt);
        nightSpotCount++;
      }
      return;
    }

    if (o.cat === 'elektro') return;

    if (o.type === 'zeile_top' || o.type === 'insel') {
      // Toe-kick + cabinet body + countertop
      addBox(ow - 0.04, 0.1, od - 0.08, matMetalDark, cx, 0.05, cz);
      addBox(ow, oh - 0.14, od, matCabinet, cx, 0.1 + (oh - 0.14) / 2, cz);
      addBox(ow + 0.03, 0.04, od + 0.03, matCounter, cx, oh - 0.02, cz);
      if (o.type === 'zeile_top') {
        // Sink + faucet
        addBox(0.55, 0.02, 0.42, matMetalDark, cx - ow * 0.18, oh + 0.005, cz);
        addBox(0.03, 0.28, 0.03, matMetalDark, cx - ow * 0.18, oh + 0.14, cz - od * 0.32);
        addBox(0.03, 0.03, 0.14, matMetalDark, cx - ow * 0.18, oh + 0.27, cz - od * 0.25);
      } else {
        // Induction cooktop on island + barstools
        addBox(0.75, 0.015, 0.5, matMetalDark, cx, oh + 0.008, cz);
        const stools = Math.max(2, Math.floor(ow / 0.72));
        for (let s = 0; s < stools; s++) {
          const sx = cx - ow / 2 + (s + 0.5) * (ow / stools);
          const sz = cz + od / 2 + 0.22;
          addBox(0.34, 0.04, 0.34, warm ? matWood : matMetalDark, sx, 0.64, sz);
          addBox(0.04, 0.62, 0.04, matMetalDark, sx, 0.31, sz);
        }
      }
    } else if (o.type === 'hochschrank' || o.type === 'einbauschrank' || o.type === 'hauswirtschaft' || o.type === 'waschturm') {
      addBox(ow, oh, od, matCabinet, cx, oh / 2, cz);
      if (o.type === 'hochschrank') {
        // Built-in oven visual
        const faceOffset = ow < od ? ow / 2 + 0.01 : 0;
        const zOffset = ow < od ? 0 : od / 2 + 0.01;
        addBox(ow < od ? 0.02 : 0.58, 0.58, ow < od ? 0.58 : 0.02, matMetalDark, cx + faceOffset, 1.15, cz + zOffset);
      }
    } else if (o.type === 'esstisch') {
      // Top
      const topMat = warm ? matWood : matWhitePure;
      addBox(ow, 0.045, od, topMat, cx, oh - 0.022, cz);
      // Legs: Massive oak legs (8.5×8.5 cm) + wood apron/Zarge in Warm mode!
      const legMat = warm ? matWood : matMetalDark;
      const legSize = warm ? 0.085 : 0.05;
      const legH = oh - 0.045;
      const lx = ow / 2 - 0.1, lz = od / 2 - 0.1;
      addBox(legSize, legH, legSize, legMat, cx - lx, legH / 2, cz - lz);
      addBox(legSize, legH, legSize, legMat, cx + lx, legH / 2, cz - lz);
      addBox(legSize, legH, legSize, legMat, cx - lx, legH / 2, cz + lz);
      addBox(legSize, legH, legSize, legMat, cx + lx, legH / 2, cz + lz);
      if (warm) {
        // Wood apron (Zarge) under tabletop
        addBox(ow - 0.18, 0.075, 0.03, matWood, cx, oh - 0.08, cz - lz);
        addBox(ow - 0.18, 0.075, 0.03, matWood, cx, oh - 0.08, cz + lz);
        addBox(0.03, 0.075, od - 0.18, matWood, cx - lx, oh - 0.08, cz);
        addBox(0.03, 0.075, od - 0.18, matWood, cx + lx, oh - 0.08, cz);
      }
    } else if (o.type === 'couchtisch') {
      const topMat = warm ? matWood : matWhitePure;
      const legMat = warm ? matWood : matMetalDark;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(ow, od) / 2, Math.min(ow, od) / 2, 0.04, 28), topMat);
      cyl.position.set(cx, oh - 0.02, cz);
      cyl.castShadow = true; cyl.receiveShadow = true;
      scene3D.add(cyl);
      const r = Math.min(ow, od) * 0.28;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        addBox(0.045, oh - 0.04, 0.045, legMat, cx + Math.cos(a) * r, (oh - 0.04) / 2, cz + Math.sin(a) * r);
      }
    } else if (o.type === 'sofa') {
      addBox(ow, 0.42, od, matFabric, cx, 0.21, cz);
      if (od > ow) {
        addBox(0.22, 0.78, od, matFabric, cx - ow / 2 + 0.11, 0.39, cz);
        addBox(ow, 0.56, 0.18, matFabric, cx, 0.28, cz - od / 2 + 0.09);
        addBox(ow, 0.56, 0.18, matFabric, cx, 0.28, cz + od / 2 - 0.09);
      } else {
        addBox(ow, 0.78, 0.22, matFabric, cx, 0.39, cz - od / 2 + 0.11);
      }
    } else if (o.type === 'lowboard') {
      // Clean Lowboard / Sideboard — NO TV!
      addBox(ow, oh, od, warm ? matWood : matCabinet, cx, oh / 2, cz);
    } else if (o.type === 'kaminofen') {
      addBox(ow, oh, od, matMetalDark, cx, oh / 2, cz);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, rh - oh, 16), matMetalDark);
      pipe.position.set(cx, oh + (rh - oh) / 2, cz);
      scene3D.add(pipe);
      addBox(ow * 0.55, 0.34, 0.03, new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: isNight ? 1.6 : 0.7 }), cx, 0.62, cz + od / 2 + 0.015, false);
      if (isNight) {
        const fireLight = new THREE.PointLight('#fb923c', 1.25, 4.8, 1.5);
        fireLight.position.set(cx, 0.65, cz + od / 2 + 0.25);
        scene3D.add(fireLight);
      }
    } else if (o.type === 'eckbank' || o.type === 'sitzbank') {
      const bankMat = warm ? matWood : matCabinet;
      // Holz-Korpus & Sitzpolster (leicht getrennt gegen Z-Fighting)
      addBox(ow, 0.40, od, bankMat, cx, 0.20, cz);
      addBox(ow - 0.03, 0.06, od - 0.03, matFabric, cx, 0.432, cz);
      if (o.type === 'eckbank') {
        const backH = 0.46;
        const backY = 0.42 + backH / 2;
        if (od > ow) {
          // Hochkant-Schenkel: Rückenlehne automatisch zur näheren Seitenwand (Ost/West)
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
      // Shower floor tray + stainless drain + rain shower head
      addBox(ow, 0.03, od, new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.3 }), cx, 0.015, cz);
      addBox(ow * 0.65, 0.01, 0.07, matChrome, cx, 0.032, cz - od * 0.32, false);
      // Rain shower column
      const colZ = cz - od / 2 + 0.08;
      addBox(0.03, 1.35, 0.03, matMetalDark, cx, 1.55, colZ);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 20), matMetalDark);
      head.position.set(cx, 2.18, colZ + 0.28);
      scene3D.add(head);
    } else if (o.type === 'halbhohe_mauer') {
      // PURE WHITE half-height shower wall + ESG glass panel on top (Bad EG & OG)
      const wallH = 1.30;
      addBox(ow, wallH, od, matWhitePure, cx, wallH / 2, cz);
      const gW = ow < od ? 0.015 : ow - 0.04;
      const gD = ow < od ? od - 0.04 : 0.015;
      addBox(gW, 0.80, gD, matGlass, cx, wallH + 0.40, cz, false);
    } else if (o.type === 'wand_wc' || o.type === 'dusch_wc') {
      // PURE WHITE Vorwandkasten (Klokasten) + ceramic bowl (Bad EG & OG)
      const againstRight = (o.x + o.w) >= (room.w - 25);
      const againstTop = o.y <= 25;
      const againstLeft = o.x <= 25;
      if (againstRight) {
        addBox(0.20, 1.18, od + 0.22, matWhitePure, cx + ow / 2 - 0.10, 0.59, cz);
        addBox(0.36, 0.34, 0.36, matWhitePure, cx - 0.08, 0.42, cz);
      } else if (againstTop) {
        addBox(ow + 0.22, 1.18, 0.20, matWhitePure, cx, 0.59, cz - od / 2 + 0.10);
        addBox(0.36, 0.34, 0.36, matWhitePure, cx, 0.42, cz + 0.08);
      } else if (againstLeft) {
        addBox(0.20, 1.18, od + 0.22, matWhitePure, cx - ow / 2 + 0.10, 0.59, cz);
        addBox(0.36, 0.34, 0.36, matWhitePure, cx + 0.08, 0.42, cz);
      } else {
        addBox(ow + 0.20, 1.18, 0.20, matWhitePure, cx, 0.59, cz - od / 2 + 0.10);
        addBox(0.36, 0.34, 0.36, matWhitePure, cx, 0.42, cz + 0.08);
      }
    } else if (o.type === 'waschtisch' || o.type === 'doppelwaschtisch') {
      // Floating vanity + basin + backlit LED mirror
      addBox(ow, 0.50, od, warm ? matWood : matCabinet, cx, 0.60, cz);
      addBox(ow * 0.72, 0.12, od * 0.78, matWhitePure, cx, 0.90, cz);
      const againstLeft = o.x <= 25;
      const againstRight = (o.x + o.w) >= (room.w - 25);
      const mirrorMat = new THREE.MeshStandardMaterial({
        color: '#dbeafe',
        emissive: isNight ? '#fde68a' : '#000000',
        emissiveIntensity: isNight ? 0.35 : 0,
        roughness: 0.12,
        metalness: 0.65
      });
      const glowMat = new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: '#fcd34d',
        emissiveIntensity: isNight ? 1.5 : 0.2
      });
      if (againstLeft) {
        if (isNight) addBox(0.015, 0.84, od * 0.96, glowMat, cx - ow / 2 + 0.01, 1.55, cz, false);
        addBox(0.03, 0.78, od * 0.9, mirrorMat, cx - ow / 2 + 0.032, 1.55, cz, false);
        if (isNight) { const ml = new THREE.PointLight('#fef3c7', 0.85, 3.2, 1.6); ml.position.set(cx - ow / 2 + 0.28, 1.55, cz); scene3D.add(ml); }
      } else if (againstRight) {
        if (isNight) addBox(0.015, 0.84, od * 0.96, glowMat, cx + ow / 2 - 0.01, 1.55, cz, false);
        addBox(0.03, 0.78, od * 0.9, mirrorMat, cx + ow / 2 - 0.032, 1.55, cz, false);
        if (isNight) { const ml = new THREE.PointLight('#fef3c7', 0.85, 3.2, 1.6); ml.position.set(cx + ow / 2 - 0.28, 1.55, cz); scene3D.add(ml); }
      } else {
        if (isNight) addBox(ow * 0.96, 0.84, 0.015, glowMat, cx, 1.55, cz - od / 2 + 0.01, false);
        addBox(ow * 0.9, 0.78, 0.03, mirrorMat, cx, 1.55, cz - od / 2 + 0.032, false);
        if (isNight) { const ml = new THREE.PointLight('#fef3c7', 0.85, 3.2, 1.6); ml.position.set(cx, 1.55, cz - od / 2 + 0.28); scene3D.add(ml); }
      }
    } else if (o.type === 'wanne') {
      addBox(ow, oh, od, matWhitePure, cx, oh / 2, cz);
      addBox(ow - 0.16, 0.04, od - 0.16, new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.2 }), cx, oh - 0.03, cz, false);
    } else if (o.type === 'hthk') {
      addBox(ow, oh, od, matMetalDark, cx, 0.45 + oh / 2, cz);
    }
  });

  // Fallback-Grundbeleuchtung im Nacht-Modus, falls kein Deckenauslass platziert ist
  if (isNight && nightSpotCount === 0) {
    const fallbackPt = new THREE.PointLight('#ffdca8', 1.1, Math.max(rw, rd) * 1.4, 1.4);
    fallbackPt.position.set(0, rh - 0.25, 0);
    scene3D.add(fallbackPt);
  }
}

