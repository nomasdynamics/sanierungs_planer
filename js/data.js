// ==================== CORE DATA & CONFIGURATION ====================
const STORAGE_KEY = 'bauplaner_pfarrkirchen_v4';

function getDefaultRooms() {
  return {
    kueche: {
      id: 'kueche',
      name: 'Wohnküche & Nebenraum (EG)',
      shortName: 'Wohnküche EG',
      w: 400, d: 1000, area: 40.0,
      floorType: 'neu_stand_technik',
      floorLabel: 'Neuer Bodenaufbau (Stand d. Technik)',
      windows: [
        { wall: 'top', pos: 150, len: 100 },
        { wall: 'right', pos: 150, len: 100 },
        { wall: 'right', pos: 580, len: 100 },
        { wall: 'right', pos: 780, len: 100 },
        { wall: 'bottom', pos: 100, len: 100 }
      ],
      doors: [
        { wall: 'left', pos: 400, len: 90 }
      ],
      splitY: 550,
      splitDoor: { wall: 'split', pos: 155, len: 90 }
    },
    bad_eg: {
      id: 'bad_eg',
      name: 'Bad Erdgeschoss (EG)',
      shortName: 'Bad EG',
      w: 270, d: 310, area: 8.2,
      floorType: 'beton_keller',
      floorLabel: 'Betonplatte über Keller',
      windows: [
        { wall: 'top', pos: 85, len: 100 }
      ],
      doors: [
        { wall: 'bottom', pos: 30, len: 85 }
      ],
      chimney: { x: 225, y: 265, w: 45, d: 45 }
    },
    bad_og: {
      id: 'bad_og',
      name: 'Bad Obergeschoss (OG)',
      shortName: 'Bad OG',
      w: 180, d: 260, area: 4.7,
      floorType: 'holzbalken',
      floorLabel: 'Holzbalkendecke (OG)',
      windows: [
        { wall: 'left', pos: 50, len: 90 }
      ],
      doors: [
        { wall: 'right', pos: 105, len: 80 }
      ]
    }
  };
}

const ROOMS = getDefaultRooms();

function getSplitDoor(room) {
  if (!room || typeof room.splitY !== 'number') return null;
  if (!room.splitDoor || typeof room.splitDoor !== 'object') {
    room.splitDoor = { wall: 'split', pos: 155, len: 90 };
  }
  room.splitDoor.wall = 'split';
  const maxW = Math.max(40, Number(room.w) || 400);
  room.splitDoor.len = Math.max(40, Math.min(maxW, Math.round(Number(room.splitDoor.len) || 90)));
  room.splitDoor.pos = Math.max(0, Math.min(maxW - room.splitDoor.len, Math.round(Number(room.splitDoor.pos) || 0)));
  return room.splitDoor;
}

function syncRoomsFromState(st) {
  const defRooms = getDefaultRooms();
  const src = (st && st.rooms) ? st.rooms : defRooms;
  ['kueche', 'bad_eg', 'bad_og'].forEach(rid => {
    const r = src[rid] || defRooms[rid];
    ROOMS[rid] = r;
  });
}

const LAYERS = [
  { id: 'architektur', name: 'Architektur & Wände', color: '#18181b' },
  { id: 'moebel', name: 'Küche & Möbel', color: '#b45309' },
  { id: 'sanitaer', name: 'Sanitär & Leitungen (KW/WW/AW)', color: '#0284c7' },
  { id: 'elektro', name: 'Elektro & Geräte-Anschlüsse', color: '#ea580c' },
  { id: 'schutz', name: 'Schutzbereiche (VDE 0100-701)', color: '#3b82f6' },
  { id: 'fbh', name: 'Fußbodenheizung (Heizkreise)', color: '#dc2626' }
];

// Einrichtung & Zubehör, die im 2D/3D-Plan sichtbar bleiben, aber nicht in die Renovierungs-Kalkulation einfließen
const NON_RENOVATION_TYPES = new Set([
  'eckbank', 'esstisch', 'sofa', 'couchtisch', 'lowboard', 'sitzbank'
]);

const CATALOG = [
  // Küche & Möbel
  { type: 'zeile_top', cat: 'moebel', name: 'Küchenzeile (Unterschränke)', w: 240, d: 60, h: 90, cost: 3400, trade: 'schreiner' },
  { type: 'insel', cat: 'moebel', name: 'Kücheninsel / Kochinsel', w: 220, d: 95, h: 90, cost: 4200, trade: 'schreiner' },
  { type: 'hochschrank', cat: 'moebel', name: 'Hochschrankwand (BO/KS/Vorrat)', w: 60, d: 240, h: 220, cost: 4600, trade: 'schreiner' },
  { type: 'eckbank', cat: 'moebel', name: 'Eckbank (L-Schenkel)', w: 180, d: 60, h: 85, cost: 0, trade: 'schreiner', nonRenovation: true },
  { type: 'esstisch', cat: 'moebel', name: 'Esstisch Eiche (1,80 m)', w: 100, d: 180, h: 76, cost: 0, trade: 'schreiner', nonRenovation: true },
  { type: 'sofa', cat: 'moebel', name: 'Sofa 3-Sitzer', w: 95, d: 210, h: 82, cost: 0, trade: 'schreiner', nonRenovation: true },
  { type: 'couchtisch', cat: 'moebel', name: 'Couchtisch rund', w: 85, d: 85, h: 42, cost: 0, trade: 'schreiner', nonRenovation: true },
  { type: 'lowboard', cat: 'moebel', name: 'Lowboard / Sideboard', w: 160, d: 45, h: 48, cost: 0, trade: 'schreiner', nonRenovation: true },
  { type: 'einbauschrank', cat: 'moebel', name: 'Einbauschrank deckenhoch', w: 85, d: 55, h: 220, cost: 1650, trade: 'schreiner' },
  { type: 'hauswirtschaft', cat: 'moebel', name: 'Hauswirtschaftsschrank (WM/TR)', w: 120, d: 65, h: 220, cost: 1950, trade: 'schreiner' },
  { type: 'waschturm', cat: 'moebel', name: 'Waschturm (WM + Trockner)', w: 65, d: 65, h: 175, cost: 1250, trade: 'schreiner' },
  { type: 'sitzbank', cat: 'moebel', name: 'Bad-Sitzbank Eiche', w: 80, d: 40, h: 46, cost: 0, trade: 'schreiner', nonRenovation: true },

  // Sanitär
  { type: 'dusche', cat: 'sanitaer', name: 'Walk-In Dusche (bodengleich)', w: 120, d: 100, h: 215, cost: 2650, trade: 'sanitaer' },
  { type: 'dusche_eck', cat: 'sanitaer', name: 'Eckdusche (90×90 cm)', w: 90, d: 90, h: 210, cost: 1950, trade: 'sanitaer' },
  { type: 'halbhohe_mauer', cat: 'sanitaer', name: 'Halbhohe Duschwand + Glas', w: 115, d: 15, h: 205, cost: 980, trade: 'sanitaer' },
  { type: 'wanne', cat: 'sanitaer', name: 'Badewanne (170×75 cm)', w: 170, d: 75, h: 58, cost: 2200, trade: 'sanitaer' },
  { type: 'waschtisch', cat: 'sanitaer', name: 'Waschtisch + Unterschrank (90 cm)', w: 50, d: 90, h: 85, cost: 1450, trade: 'sanitaer' },
  { type: 'doppelwaschtisch', cat: 'sanitaer', name: 'Doppelwaschtisch (140 cm)', w: 50, d: 140, h: 85, cost: 2350, trade: 'sanitaer' },
  { type: 'wand_wc', cat: 'sanitaer', name: 'Wand-WC spülrandlos + Vorwand', w: 58, d: 45, h: 115, cost: 1150, trade: 'sanitaer' },
  { type: 'dusch_wc', cat: 'sanitaer', name: 'Dusch-WC (altersgerecht)', w: 60, d: 45, h: 115, cost: 2650, trade: 'sanitaer' },
  { type: 'hthk', cat: 'sanitaer', name: 'Handtuchheizkörper (elektr./WW)', w: 12, d: 60, h: 150, cost: 680, trade: 'sanitaer' },

  // Elektro
  { type: 'induktion', cat: 'elektro', name: 'Herdanschluss 400V (Induktion)', w: 30, d: 30, h: 10, cost: 280, trade: 'elektro' },
  { type: 'steckdose', cat: 'elektro', name: 'Doppelsteckdose (16A)', w: 20, d: 20, h: 10, cost: 110, trade: 'elektro' },
  { type: 'schalter', cat: 'elektro', name: 'Lichtschalter / Dimmer', w: 18, d: 18, h: 10, cost: 95, trade: 'elektro' },
  { type: 'led_spot', cat: 'elektro', name: 'LED-Deckenauslass / Spotgruppe', w: 24, d: 24, h: 10, cost: 190, trade: 'elektro' }
];

function getCatDef(type) {
  return CATALOG.find(c => c.type === type) || CATALOG[0];
}

let uidCounter = 1000;
function mkObj(type, x, y, overrides = {}) {
  const def = getCatDef(type);
  const isNonReno = NON_RENOVATION_TYPES.has(type);
  return {
    id: overrides.id || ('obj_' + (++uidCounter)),
    type,
    cat: def.cat,
    name: overrides.name || def.name,
    x, y,
    w: overrides.w !== undefined ? overrides.w : def.w,
    d: overrides.d !== undefined ? overrides.d : def.d,
    h: overrides.h !== undefined ? overrides.h : def.h,
    rot: overrides.rot || 0,
    cost: isNonReno ? 0 : (overrides.cost !== undefined ? overrides.cost : def.cost),
    trade: overrides.trade || def.trade
  };
}

// ==================== DEFAULT VARIANTS (ALL 3 ROOMS) ====================
function getDefaultVariants() {
  return {
    kueche: [
      {
        id: 'k_v1',
        name: 'V1: Barrierefreie Insel-Wohnküche (Favorit)',
        breakthrough: true,
        bullets: [
          '120–125 cm breite Durchgänge rund um die Kochinsel – voll rollator- und rollstuhltauglich.',
          'Ergonomische Hochschränke (Backofen/Kühlschrank auf Griffhöhe) fernab von Fenstern & Eingangstür.',
          'Spüle am Nordfenster für optimales Tageslicht; offener, barrierefreier Übergang in den Wohnbereich.'
        ],
        objects: [
          mkObj('zeile_top', 70, 5, { w: 320, d: 60, name: 'Spül- & Arbeitszeile Nord' }),
          mkObj('hochschrank', 5, 70, { w: 60, d: 240, name: 'Hochschrankwand (BO/KS auf Griffhöhe)' }),
          mkObj('insel', 190, 185, { w: 190, d: 90, name: 'Kochinsel' }),
          mkObj('esstisch', 165, 375, { w: 180, d: 95, name: 'Esstisch Eiche (1,80 m)' }),
          mkObj('sofa', 15, 690, { w: 95, d: 215 }),
          mkObj('couchtisch', 155, 755),
          mkObj('lowboard', 130, 945, { w: 180, d: 45, name: 'Sideboard Süd' }),
          mkObj('induktion', 270, 215, { name: '400V Kochinsel' }),
          mkObj('led_spot', 275, 225, { name: 'Pendel-Auslass Insel' }),
          mkObj('led_spot', 245, 415, { name: 'Deckenauslass Esstisch' }),
          mkObj('steckdose', 10, 340, { name: 'Doppelsteckdose Wand' })
        ]
      },
      {
        id: 'k_v2',
        name: 'V2: L-Küche & barrierefreie L-Eckbank',
        breakthrough: true,
        bullets: [
          'Sehr großzügige Bewegungsfläche (> 150 cm Wendekreis) zwischen Küche, Tür und Essplatz.',
          'Gemütliche L-Eckbank mit freiem Zugang von zwei Seiten – ideal für Stühle oder Rollator am Tisch.',
          'Kurze, direkte Wasser- und 400V-Leitungswege an der Nordwand sparen Installationskosten.'
        ],
        objects: [
          mkObj('zeile_top', 70, 5, { w: 325, d: 60, name: 'Küchenzeile Nord (Spüle & Kochfeld)' }),
          mkObj('hochschrank', 5, 70, { w: 60, d: 220, name: 'Hochschrankwand (BO/KS ergonomisch)' }),
          mkObj('eckbank', 195, 205, { w: 145, d: 55, name: 'L-Eckbank (Schenkel Nord)' }),
          mkObj('eckbank', 340, 205, { w: 55, d: 210, name: 'L-Eckbank (Schenkel Ost)' }),
          mkObj('esstisch', 195, 270, { w: 135, d: 130, name: 'Esstisch Eiche' }),
          mkObj('sofa', 15, 690, { w: 95, d: 215 }),
          mkObj('couchtisch', 155, 755),
          mkObj('lowboard', 130, 945, { w: 175, d: 45 }),
          mkObj('induktion', 280, 20, { name: '400V Wandzeile' }),
          mkObj('led_spot', 255, 330, { name: 'Deckenauslass Esstisch' }),
          mkObj('steckdose', 10, 320)
        ]
      },
      {
        id: 'k_v3',
        name: 'V3: Wohnküche mit ebenerdiger Hauswirtschaft (EG)',
        breakthrough: true,
        bullets: [
          'Altersgerecht auf einer Ebene: Waschmaschine & Trockner hochgebaut im EG (kein Kellergang nötig).',
          'Türschwenkbereich (West) komplett frei; 125 cm breite Gänge rund um die Arbeitsinsel.',
          'Kurze Wasser-/Abwasser-Anbindung der Hauswirtschaft direkt an die Küchen-Nordwand.'
        ],
        objects: [
          mkObj('zeile_top', 70, 5, { w: 320, d: 60, name: 'Spül- & Arbeitszeile Nord' }),
          mkObj('hochschrank', 5, 70, { w: 60, d: 185, name: 'Hochschrankwand (BO/KS)' }),
          mkObj('hauswirtschaft', 5, 260, { w: 65, d: 120, name: 'Hauswirtschaftsschrank (WM/TR hochgebaut)' }),
          mkObj('insel', 195, 185, { w: 185, d: 90, name: 'Arbeits- & Kochinsel' }),
          mkObj('esstisch', 165, 375, { w: 180, d: 95, name: 'Esstisch Eiche' }),
          mkObj('sofa', 15, 660, { w: 95, d: 215 }),
          mkObj('couchtisch', 155, 725),
          mkObj('lowboard', 130, 945, { w: 175, d: 45 }),
          mkObj('induktion', 275, 215, { name: '400V Kochinsel' }),
          mkObj('led_spot', 245, 415, { name: 'Deckenauslass Esstisch' }),
          mkObj('steckdose', 15, 320, { name: 'Steckdosen WM/Trockner (2×16A)' })
        ]
      },
      {
        id: 'k_v4',
        name: 'V4: U-Küche mit Halbinsel & L-Eckbank',
        breakthrough: true,
        bullets: [
          'Extrem kurze Greif- und Drehwege im U (160 cm Innenfläche zum problemlosen Wenden mit Rollator).',
          'Halbinsel dient als praktische Durchreiche direkt zur geschützten L-Eckbank am Durchbruch.',
          'Alle 5 Fenster sowie der komplette Türbereich bleiben unverbaut für maximale Helligkeit.'
        ],
        objects: [
          mkObj('zeile_top', 70, 5, { w: 325, d: 60, name: 'Küchenzeile Nord' }),
          mkObj('hochschrank', 5, 70, { w: 60, d: 210, name: 'Hochschrankwand West' }),
          mkObj('zeile_top', 335, 65, { w: 60, d: 160, name: 'Arbeitszeile Ost' }),
          mkObj('insel', 190, 225, { w: 205, d: 85, name: 'Arbeits-Halbinsel' }),
          mkObj('eckbank', 340, 350, { w: 55, d: 180, name: 'L-Eckbank (Schenkel Ost)' }),
          mkObj('eckbank', 205, 475, { w: 135, d: 55, rot: 180, name: 'L-Eckbank (Schenkel Süd)' }),
          mkObj('esstisch', 205, 365, { w: 125, d: 100, name: 'Esstisch Eiche' }),
          mkObj('sofa', 15, 690, { w: 95, d: 215 }),
          mkObj('couchtisch', 155, 755),
          mkObj('lowboard', 130, 945, { w: 175, d: 45 }),
          mkObj('induktion', 275, 255, { name: '400V Halbinsel' }),
          mkObj('led_spot', 260, 410, { name: 'Deckenauslass Eckbank' })
        ]
      },
      {
        id: 'k_v5',
        name: 'V5: Rollstuhlgerechter Zweizeiler (DIN 18040)',
        breakthrough: true,
        bullets: [
          'Maximale Barrierefreiheit nach DIN 18040: 2,70 m freie Bewegungsfläche zwischen den Küchenzeilen.',
          'Unterfahrbare Spül- und Kochzeile an der Ostwand mit viel Tageslicht und ergonomischen Höhen.',
          'Freistehender Familientisch von allen vier Seiten mit Rollstuhl oder Rollator anfahrbar.'
        ],
        objects: [
          mkObj('hochschrank', 5, 20, { w: 60, d: 260, name: 'Hochschrankzeile West (BO/KS/Vorrat)' }),
          mkObj('zeile_top', 335, 20, { w: 60, d: 310, name: 'Arbeits- & Spülzeile Ost (unterfahrbar)' }),
          mkObj('esstisch', 135, 390, { w: 180, d: 100, name: 'Großer Familientisch (allseitig anfahrbar)' }),
          mkObj('sofa', 15, 675, { w: 95, d: 215 }),
          mkObj('couchtisch', 155, 740),
          mkObj('lowboard', 130, 945, { w: 175, d: 45 }),
          mkObj('induktion', 350, 175, { name: '400V Zeile Ost' }),
          mkObj('led_spot', 215, 435, { name: 'Deckenauslass Esstisch' }),
          mkObj('steckdose', 355, 90, { name: 'Arbeitssteckdosen barrierefrei' })
        ]
      },
      {
        id: 'k_v6',
        name: 'V6: Getrennte Räume (o. Durchbruch) + L-Eckbank',
        breakthrough: false,
        bullets: [
          'Wirtschaftlichste Variante: Spart den Wanddurchbruch inkl. Statik und HEB-Stahlträger (~3.400 €).',
          'Geruchs- und Schalltrennung zwischen Wohnküche und ruhigem Wohnzimmer (90 cm schwellenlose Tür).',
          'Klassische bayerische L-Eckbank, ebenerdige Hauswirtschaft und unverbaute Ostfenster.'
        ],
        objects: [
          mkObj('zeile_top', 70, 5, { w: 325, d: 60, name: 'Küchenzeile Nord' }),
          mkObj('hochschrank', 5, 70, { w: 60, d: 190, name: 'Hochschrankwand West' }),
          mkObj('hauswirtschaft', 5, 265, { w: 65, d: 115, name: 'Hauswirtschaftsschrank (WM/TR)' }),
          mkObj('eckbank', 340, 295, { w: 55, d: 235, name: 'L-Eckbank (Schenkel Ost)' }),
          mkObj('eckbank', 255, 475, { w: 85, d: 55, rot: 180, name: 'L-Eckbank (Schenkel Süd)' }),
          mkObj('esstisch', 215, 315, { w: 115, d: 145, name: 'Küchentisch Eiche' }),
          mkObj('einbauschrank', 15, 570, { w: 120, d: 50, name: 'Wohnzimmerschrank (Trennwand)' }),
          mkObj('sofa', 15, 655, { w: 95, d: 215 }),
          mkObj('couchtisch', 155, 720),
          mkObj('lowboard', 130, 945, { w: 180, d: 45 }),
          mkObj('induktion', 240, 20),
          mkObj('led_spot', 265, 385, { name: 'Deckenauslass Esstisch' })
        ]
      },
      {
        id: 'k_v7',
        name: 'V7: Große Koch- & Vorbereitungsinsel + Wohn-Lounge',
        breakthrough: true,
        bullets: [
          'Große 2,00 m Kochinsel als zentraler Treffpunkt mit freiem Blick in den offenen Wohnbereich.',
          'Hochschrankwand an der fensterlosen Westwand – alle 5 Fenster bleiben komplett unverbaut.',
          'Rundum breite Laufwege (≥ 115 cm) und komplett freier Türschwenkbereich.'
        ],
        objects: [
          mkObj('hochschrank', 5, 10, { w: 60, d: 280, name: 'Hochschrankwand West (BO/KS/Vorrat)' }),
          mkObj('zeile_top', 70, 5, { w: 320, d: 60, name: 'Spül- & Abstellzeile Nord (unterm Fenster)' }),
          mkObj('insel', 175, 185, { w: 200, d: 100, name: 'Große Koch- & Vorbereitungsinsel' }),
          mkObj('esstisch', 155, 375, { w: 190, d: 95, name: 'Esstisch Eiche' }),
          mkObj('sofa', 15, 690, { w: 95, d: 215 }),
          mkObj('couchtisch', 155, 755),
          mkObj('lowboard', 130, 945, { w: 175, d: 45 }),
          mkObj('induktion', 260, 220, { name: '400V Kochinsel' }),
          mkObj('led_spot', 265, 230, { name: 'Pendel-Auslass Insel' }),
          mkObj('led_spot', 240, 415, { name: 'Deckenauslass Esstisch' })
        ]
      },
      {
        id: 'k_v8',
        name: 'V8: Kochinsel, große L-Eckbank & Wohnstube',
        breakthrough: true,
        bullets: [
          'Vereint moderne Kochinsel mit bayerischer L-Eckbank und offener Wohnstube.',
          'Eingangsbereich (Westtür) und Durchbruch komplett hindernisfrei für sicheres Gehen im Alter.',
          'Klare Zonen-Gliederung: Kochen (Nord), geselliges Essen (Mitte) und Entspannen im Wohnbereich (Süd).'
        ],
        objects: [
          mkObj('zeile_top', 70, 5, { w: 320, d: 60, name: 'Spül- & Arbeitszeile Nord' }),
          mkObj('hochschrank', 5, 70, { w: 60, d: 220, name: 'Hochschrankwand (BO/KS/Vorrat)' }),
          mkObj('insel', 190, 165, { w: 195, d: 85, name: 'Kochinsel' }),
          mkObj('eckbank', 195, 320, { w: 145, d: 55, name: 'L-Eckbank (Schenkel Nord)' }),
          mkObj('eckbank', 340, 320, { w: 55, d: 205, name: 'L-Eckbank (Schenkel Ost)' }),
          mkObj('esstisch', 195, 385, { w: 135, d: 125, name: 'Großer Esstisch Eiche' }),
          mkObj('sofa', 15, 690, { w: 95, d: 215 }),
          mkObj('couchtisch', 155, 755),
          mkObj('lowboard', 130, 945, { w: 175, d: 45, name: 'Sideboard Süd' }),
          mkObj('induktion', 275, 195, { name: '400V Kochinsel' }),
          mkObj('led_spot', 280, 200, { name: 'Pendel-Auslass Insel' }),
          mkObj('led_spot', 255, 445, { name: 'Deckenauslass Eckbank' })
        ]
      }
    ],
    bad_eg: [
      {
        id: 'beg_v1',
        name: 'V1: Walk-In Dusche, halbhohe Wand & Waschturm (Favorit)',
        breakthrough: false,
        bullets: [
          'Bodengleiche Walk-In-Dusche (115×120 cm) ohne Stolperkante – weiße Trennwand parallel zum Nordfenster trennt Dusche & WC ab.',
          'Platzsparender Waschturm (WM + Trockner übereinander, 65×65 cm) direkt im EG-Bad – kein Wäschetragen in den Keller.',
          'Über 135 cm freie Bewegungsfläche in der Raummitte; Tür und Nordfenster bleiben komplett unverbaut.'
        ],
        objects: [
          mkObj('dusche', 150, 5, { w: 115, d: 120, name: 'Walk-In Dusche (bodengleich)' }),
          mkObj('halbhohe_mauer', 150, 125, { w: 115, d: 15, name: 'Halbhohe Duschwand + Glas (Trennwand zum WC)' }),
          mkObj('wand_wc', 207, 175, { w: 58, d: 45, rot: 0, name: 'Wand-WC (Vorwand Ost + OSB)' }),
          mkObj('waschturm', 5, 10, { w: 65, d: 65, name: 'Waschturm (WM + Trockner)' }),
          mkObj('waschtisch', 5, 105, { w: 50, d: 100, name: 'Waschtisch (100 cm, unterfahrbar)' }),
          mkObj('hthk', 140, 293, { w: 60, d: 12 }),
          mkObj('led_spot', 125, 150, { name: 'Decken-LED IP44' }),
          mkObj('schalter', 125, 285),
          mkObj('steckdose', 5, 145, { name: 'Doppelsteckdose Waschtisch' }),
          mkObj('steckdose', 10, 40, { name: 'Steckdosen Waschturm (2×16A)' })
        ]
      },
      {
        id: 'beg_v2',
        name: 'V2: Altersgerecht Plus (Dusch-WC, Waschturm & Stauraum)',
        breakthrough: false,
        bullets: [
          'Komfort-Dusch-WC (inkl. 230V-Anschluss) durch halbhohe Wand parallel zum Fenster sauber von der Dusche abgetrennt.',
          'Waschturm (WM + Trockner) in der Nord-West-Ecke und Bad-Hochschrank bündig neben dem Kamin.',
          'Alle Wege ebenerdig, kurze Sanitär-Anbindungen und komplett freier Türschwenkbereich.'
        ],
        objects: [
          mkObj('dusche', 150, 5, { w: 115, d: 120, name: 'Walk-In Dusche (bodengleich)' }),
          mkObj('halbhohe_mauer', 150, 125, { w: 115, d: 15, name: 'Halbhohe Duschwand + Glas (Trennwand zum WC)' }),
          mkObj('dusch_wc', 205, 175, { w: 60, d: 45, name: 'Dusch-WC (altersgerecht)' }),
          mkObj('waschturm', 5, 10, { w: 65, d: 65, name: 'Waschturm (WM + Trockner)' }),
          mkObj('waschtisch', 5, 105, { w: 50, d: 95 }),
          mkObj('einbauschrank', 180, 267, { w: 40, d: 38, name: 'Bad-Hochschrank (am Kamin)' }),
          mkObj('hthk', 125, 293, { w: 48, d: 12 }),
          mkObj('led_spot', 125, 150, { name: 'Decken-LED IP44' }),
          mkObj('steckdose', 5, 145, { name: 'Doppelsteckdose Waschtisch' }),
          mkObj('steckdose', 10, 40, { name: 'Steckdosen Waschturm (2×16A)' })
        ]
      },
      {
        id: 'beg_v3',
        name: 'V3: Doppelwaschtisch (1,25 m), Walk-In & Waschturm',
        breakthrough: false,
        bullets: [
          'Großzügiger 1,25 m Doppelwaschtisch plus platzsparender Waschturm (WM + Trockner) an der Westwand.',
          'Bodengleiche Walk-In-Dusche mit freiem Einstieg von Westen und Trennwand parallel zum Nordfenster zum WC.',
          'Klare Trennung von Nass- und Trockenzone bei vollständig freiem Türschwenkbereich.'
        ],
        objects: [
          mkObj('dusche', 150, 5, { w: 115, d: 120 }),
          mkObj('halbhohe_mauer', 150, 125, { w: 115, d: 15, name: 'Halbhohe Duschwand + Glas (Trennwand zum WC)' }),
          mkObj('wand_wc', 207, 175, { w: 58, d: 45 }),
          mkObj('waschturm', 5, 10, { w: 65, d: 65, name: 'Waschturm (WM + Trockner)' }),
          mkObj('doppelwaschtisch', 5, 90, { w: 50, d: 125, name: 'Doppelwaschtisch (125 cm)' }),
          mkObj('hthk', 140, 293, { w: 60, d: 12 }),
          mkObj('led_spot', 125, 155, { name: 'Decken-LED IP44' }),
          mkObj('steckdose', 5, 145, { name: '2× Doppelsteckdose Waschtisch' }),
          mkObj('steckdose', 10, 40, { name: 'Steckdosen Waschturm (2×16A)' })
        ]
      },
      {
        id: 'beg_v4',
        name: 'V4: Vollbad mit Badewanne & Walk-In-Dusche',
        breakthrough: false,
        bullets: [
          'Sowohl Badewanne (170×75 cm) als auch bodengleiche Dusche (105×105 cm) kollisionsfrei auf 8,2 m².',
          'Halbhohe Duschwand parallel zum Nordfenster trennt Dusche und WC sauber ab; Tür schwenkt komplett frei.',
          'Ohne Waschturm zugunsten der Badewanne (WM/Trockner dann z. B. in Wohnküche V3 oder Bad OG V5).'
        ],
        objects: [
          mkObj('wanne', 5, 5, { w: 75, d: 170, name: 'Badewanne (170×75 cm)' }),
          mkObj('dusche', 160, 5, { w: 105, d: 105, name: 'Walk-In Dusche (105×105)' }),
          mkObj('halbhohe_mauer', 160, 110, { w: 105, d: 15, name: 'Halbhohe Duschwand + Glas (Trennwand zum WC)' }),
          mkObj('wand_wc', 207, 175, { w: 58, d: 45 }),
          mkObj('waschtisch', 130, 255, { w: 80, d: 48, name: 'Waschtisch Süd-Nische (80 cm)' }),
          mkObj('hthk', 5, 185, { w: 12, d: 50 }),
          mkObj('led_spot', 125, 150, { name: 'Decken-LED IP44' }),
          mkObj('steckdose', 155, 285, { name: 'Doppelsteckdose Waschtisch' })
        ]
      },
      {
        id: 'beg_v5',
        name: 'V5: Rollstuhlgerecht (DIN 18040, 150 cm Wendekreis) + Waschturm',
        breakthrough: false,
        bullets: [
          'Konsequent nach DIN 18040 geplant: Voller 150 cm Rollstuhl-Wendekreis trotz Waschturm (WM + Trockner) im EG.',
          'Befahrbare 120×120 cm Dusche ohne starre Mauer (mit wegklappbarer Falt-Glaswand) & Dusch-WC.',
          'Unterfahrbarer Waschtisch (UP-Siphon) und verstärkte OSB-Vorwand für Stützklappgriffe.'
        ],
        objects: [
          mkObj('dusche', 145, 5, { w: 120, d: 120, name: 'Befahrbare Dusche (120×120, Faltwand)' }),
          mkObj('dusch_wc', 205, 175, { w: 60, d: 45, name: 'Dusch-WC barrierefrei (+ OSB)' }),
          mkObj('waschturm', 5, 10, { w: 65, d: 65, name: 'Waschturm (WM + Trockner)' }),
          mkObj('waschtisch', 5, 110, { w: 50, d: 90, name: 'Unterfahrbarer Waschtisch (UP-Siphon)' }),
          mkObj('hthk', 140, 293, { w: 60, d: 12 }),
          mkObj('led_spot', 125, 150, { name: 'Decken-LED IP44' }),
          mkObj('schalter', 125, 285),
          mkObj('steckdose', 5, 145, { name: 'Doppelsteckdose Waschtisch' }),
          mkObj('steckdose', 10, 40, { name: 'Steckdosen Waschturm (2×16A)' })
        ]
      },
      {
        id: 'beg_v6',
        name: 'V6: Bad EG mit Waschturm & Wäscheschrank',
        breakthrough: false,
        bullets: [
          'Wäschewaschen ohne Kellertreppe: Waschturm (WM + Trockner) direkt im EG-Bad plus eigener Wäscheschrank am Kamin.',
          'Kurze Wasser- und Abwasseranschlüsse; Duschwand parallel zum Nordfenster trennt Dusche & WC sauber ab.',
          'Volle Walk-In-Dusche (115×120 cm) und über 130 cm Bewegungsfläche bleiben erhalten.'
        ],
        objects: [
          mkObj('dusche', 150, 5, { w: 115, d: 120 }),
          mkObj('halbhohe_mauer', 150, 125, { w: 115, d: 15, name: 'Halbhohe Duschwand + Glas (Trennwand zum WC)' }),
          mkObj('wand_wc', 207, 175, { w: 58, d: 45 }),
          mkObj('waschtisch', 5, 115, { w: 50, d: 95 }),
          mkObj('waschturm', 5, 10, { w: 65, d: 65, name: 'Waschturm (WM + Trockner)' }),
          mkObj('einbauschrank', 180, 267, { w: 40, d: 38, name: 'Wäscheschrank (am Kamin)' }),
          mkObj('hthk', 125, 293, { w: 48, d: 12 }),
          mkObj('led_spot', 125, 150, { name: 'Decken-LED IP44' }),
          mkObj('steckdose', 5, 150, { name: 'Doppelsteckdose Waschtisch' }),
          mkObj('steckdose', 10, 40, { name: 'Steckdosen Waschturm (2×16A)' })
        ]
      }
    ],
    bad_og: [
      {
        id: 'bog_v1',
        name: 'V1: Duschbad mit Eckdusche (85×85), WC oben & Waschtisch unten',
        breakthrough: false,
        bullets: [
          '1 von 2 Dusch-Varianten im OG: Flache 85×85 cm Eckdusche oben rechts – komplett abseits vom Nord-Fenster und frei vom Türschwenkbereich.',
          'Geberit Wand-WC rechts vom Fenster (obere Wand) und 90 cm Waschtisch mit LED-Spiegel direkt gegenüber (untere Wand).',
          'Handtuchheizkörper griffbereit unterhalb des Fensters; kompakte Leitungsführung schont die Holzbalkendecke.'
        ],
        objects: [
          mkObj('wand_wc', 15, 5, { w: 45, d: 58, name: 'Wand-WC oben (+ OSB)' }),
          mkObj('dusche_eck', 90, 5, { w: 85, d: 85, name: 'Eckdusche flach (85×85 cm)' }),
          mkObj('waschtisch', 45, 207, { w: 90, d: 48, name: 'Waschtisch unten (90 cm)' }),
          mkObj('hthk', 5, 160, { w: 12, d: 55 }),
          mkObj('led_spot', 85, 130, { name: 'Decken-LED IP44' }),
          mkObj('steckdose', 90, 235, { name: 'Doppelsteckdose Waschtisch' })
        ]
      },
      {
        id: 'bog_v2',
        name: 'V2: Walk-In Dusche + weiße Trennwand, WC oben & Waschtisch unten',
        breakthrough: false,
        bullets: [
          '2 von 2 Dusch-Varianten im OG: Schwellenarme Walk-In-Dusche (85×85 cm) mit reinweißer halbhoher Trennwand + ESG-Glas neben der Tür.',
          'Geberit Wand-WC rechts vom Nord-Fenster (obere Wand) und 90 cm Waschtisch direkt gegenüber (untere Wand).',
          'Nord-Fenster bleibt komplett spritzwasserfrei; offener Einstieg von links mit großzügiger Raummitte.'
        ],
        objects: [
          mkObj('wand_wc', 15, 5, { w: 45, d: 58, name: 'Wand-WC oben (+ OSB)' }),
          mkObj('dusche', 90, 5, { w: 85, d: 85, name: 'Walk-In Dusche (85×85 cm)' }),
          mkObj('halbhohe_mauer', 110, 90, { w: 65, d: 12, name: 'Duschwand + ESG-Glas' }),
          mkObj('waschtisch', 45, 207, { w: 90, d: 48, name: 'Waschtisch unten (90 cm)' }),
          mkObj('hthk', 5, 160, { w: 12, d: 55 }),
          mkObj('led_spot', 85, 130, { name: 'Decken-LED IP44' }),
          mkObj('steckdose', 90, 235, { name: 'Doppelsteckdose Waschtisch' })
        ]
      },
      {
        id: 'bog_v3',
        name: 'V3: Komfort-WC & breiter Waschtisch (ohne Dusche)',
        breakthrough: false,
        bullets: [
          'Ohne Dusche: Maximal großzügige Bewegungsfreiheit und geringstes Feuchte-Risiko für die Holzbalkendecke im OG.',
          'Altersgerechtes Geberit AquaClean Dusch-WC rechts vom Nord-Fenster (obere Wand) mit viel Beinfreiheit und 110 cm Komfort-Waschtisch gegenüber.',
          'Eichen-Sitzbank direkt unterm Nord-Fenster und Handtuchheizkörper oberhalb der Tür.'
        ],
        objects: [
          mkObj('dusch_wc', 65, 5, { w: 45, d: 60, name: 'Dusch-WC oben (+ OSB)' }),
          mkObj('waschtisch', 35, 207, { w: 110, d: 48, name: 'Komfort-Waschtisch unten (110 cm)' }),
          mkObj('sitzbank', 5, 65, { w: 38, d: 65, name: 'Bad-Sitzbank unterm Fenster' }),
          mkObj('hthk', 163, 25, { w: 12, d: 60 }),
          mkObj('led_spot', 85, 130, { name: 'Decken-LED IP44' }),
          mkObj('steckdose', 90, 235, { name: 'Doppelsteckdose Waschtisch' })
        ]
      },
      {
        id: 'bog_v4',
        name: 'V4: WC, Doppelwaschtisch (1,40 m) & Wäscheschrank (ohne Dusche)',
        breakthrough: false,
        bullets: [
          'Ohne Dusche: Platz für einen großzügigen 1,40 m Doppelwaschtisch an der unteren Wand gegenüber dem WC.',
          'Geberit Wand-WC rechts vom Nord-Fenster (obere Wand) plus deckenhoher Wäsche- & Handtuchschrank oberhalb der Tür.',
          'Sehr pflegeleichte, wirtschaftliche Lösung für das Obergeschoss mit viel Stauraum.'
        ],
        objects: [
          mkObj('wand_wc', 25, 5, { w: 45, d: 58, name: 'Wand-WC oben (+ OSB)' }),
          mkObj('einbauschrank', 115, 5, { w: 60, d: 50, name: 'Wäsche- & Handtuchschrank OG' }),
          mkObj('doppelwaschtisch', 20, 207, { w: 140, d: 48, name: 'Doppelwaschtisch unten (140 cm)' }),
          mkObj('hthk', 5, 150, { w: 12, d: 50 }),
          mkObj('led_spot', 85, 130, { name: 'Decken-LED IP44' }),
          mkObj('steckdose', 90, 235, { name: '2× Doppelsteckdose Waschtisch' })
        ]
      },
      {
        id: 'bog_v5',
        name: 'V5: WC, Waschtisch & Waschturm OG (ohne Dusche)',
        breakthrough: false,
        bullets: [
          'Ohne Dusche: Integrierter Waschturm (WM + Trockner) direkt auf der Schlafzimmer-Etage – spart Wäschetragen über die Treppe.',
          'Geberit Wand-WC rechts vom Nord-Fenster (obere Wand) und 100 cm Waschtisch mit LED-Spiegel direkt gegenüber (untere Wand).',
          'Waschturm frei von vorne aus der Raummitte bedienbar; Tür und Nord-Fenster bleiben komplett frei.'
        ],
        objects: [
          mkObj('wand_wc', 20, 5, { w: 45, d: 58, name: 'Wand-WC oben (+ OSB)' }),
          mkObj('waschturm', 110, 5, { w: 65, d: 65, name: 'Waschturm OG (WM + Trockner)' }),
          mkObj('waschtisch', 40, 207, { w: 100, d: 48, name: 'Waschtisch unten (100 cm)' }),
          mkObj('hthk', 5, 155, { w: 12, d: 50 }),
          mkObj('led_spot', 85, 130, { name: 'Decken-LED IP44' }),
          mkObj('steckdose', 90, 235, { name: 'Doppelsteckdose Waschtisch' }),
          mkObj('steckdose', 140, 20, { name: 'Steckdosen Waschturm (2×16A)' })
        ]
      }
    ]
  };
}

// ==================== TRADE DEFINITIONS ====================
const TRADE_DEFINITIONS = [
  {
    id: 'schadstoff',
    name: 'Schadstoffuntersuchung (Gutachter / Labor)',
    shortName: 'Schadstoffgutachter',
    color: '#be123c',
    laborShare: 0.70,
    baseItems: [
      { id: 'schad_erkund', desc: 'Schadstoffuntersuchung vor Rückbau: Vor-Ort-Begehung, Material-Probenahme (Fliesenkleber, Putz/Spachtel, Altbelag/Bitumen, Dämmung) & akkreditierte Laboranalyse (Asbest, PAK, KMF) inkl. Bericht nach GefStoffV / TRGS 519', cost: 950 }
    ],
    checklist: [
      'Sachverständigen / Fachbüro mit Sachkunde nach TRGS 519 & TRGS 521 beauftragen (Bauherren-Erkundungspflicht nach GefStoffV)',
      'Repräsentative Materialproben aus allen betroffenen Bereichen entnehmen lassen (Fliesenkleber Bäder EG/OG, Putz/Spachtelmasse Wohnküche, alter Bodenaufbau/Bitumen, Rohrdämmung)',
      'Laboranalyse durch ein akkreditiertes Prüflabor (REM/EDX für Asbest, PAK, KMF) inkl. schriftlichem Prüf- und Freigabebericht',
      'Ergebnisbericht rechtzeitig vor Abbruch an Rohbauer, SHK, Elektro & Fliesenleger übergeben (Arbeitsschutz & Entsorgungsnachweis)'
    ],
    defects: [
      { title: 'Rückbau ohne vorherige Schadstoffuntersuchung (Asbest/PAK/KMF)', desc: 'Fehlende Probenahme vor Abbruch führt zu Baustopp, Gesundheitsrisiken, Bußgeldern und hohen Entsorgungs-Mehrkosten als Sondermüll.' },
      { title: 'Unvollständige Beprobung (nur Sichtprüfung statt Laborprobe)', desc: 'Asbest in Fliesenkleber oder Spachtelmasse ist mit bloßem Auge nicht erkennbar – nur eine Laboranalyse schafft Rechtssicherheit.' }
    ],
    requestNote: 'Wichtig: Wir benötigen vor Beginn der Entkernung eine rechtssichere Schadstofferkundung (Asbest/PAK/KMF nach GefStoffV / TRGS 519) für Küche/Nebenraum EG sowie Bad EG und Bad OG inkl. Probenahme vor Ort, Laboranalyse und schriftlichem Freigabebericht für die ausführenden Handwerker.'
  },
  {
    id: 'fachplanung',
    name: 'Statik, Bauphysik & Lüftungskonzept (Fachplanung)',
    shortName: 'Statik / Bauphysik',
    color: '#7c3aed',
    laborShare: 0.90,
    baseItems: [
      { id: 'fp_statik', desc: 'Statik & Tragwerksplanung: Berechnung Wanddurchbruch Wohnküche (HEB-Stahlträger, Auflagerpressung), Prüfung 4× Kernbohrung Betondecke Bad EG sowie Tragfähigkeitsnachweis Holzbalkendecke Bad OG (Nass- vs. Trockenestrich, Lasten Dusche/Waschturm)', cost: 1850 },
      { id: 'fp_bauphysik', desc: 'Bauphysik, GEG-Nachweis & Lüftungskonzept nach DIN 1946-6 (alle 3 Räume): Taupunkt-/Wärmebrückenprüfung (Sockel EG, Laibungen, Holzbalkenköpfe OG, Kellerdeckendämmung), Dampfbremsenkonzept & Feuchteschutz-Lüftungskonzept für Wohnküche/Nebenraum EG, Bad EG & Bad OG', cost: 1150 }
    ],
    checklist: [
      'Statischen Nachweis für Wanddurchbruch (HEB-Träger, Auflagerlängen/-polster) & 4 Kernbohrungen (Bewehrungslage Bad EG) VOR Abbruch schriftlich freigeben lassen',
      'Tragfähigkeit & Durchbiegung der Holzbalkendecke im Bad OG statisch prüfen (ggf. leichten Trockenestrich/Entkopplungsplatte statt schwerem Nassestrich festlegen)',
      'Lüftungskonzept nach DIN 1946-6 für alle 3 Räume erstellen (Wohnküche & Nebenraum EG, Bad EG, Bad OG: feuchtegesteuerte Abluft + definierte Nachströmung/WRG + Abstimmung Muldenlüfter)',
      'Bauphysik & Wärmebrücken im Altbau prüfen: kapillarbrechender Bodenaufbau EG (DIN 18533 / GEG), Kellerdeckendämmung (U ≤ 0,30 W/(m²·K) inkl. Flankendämmung), Sockel-/Fensterlaibungs-Details sowie feuchtevariable Dampfbremse an der Holzbalkendecke OG',
      'Schallschutz-Details festlegen (Trittschall-Entkopplung Bad OG, Randdämmstreifen Estrich, schallentkoppelte Vorwand- & Abwasserbefestigungen)'
    ],
    defects: [
      { title: 'Wanddurchbruch oder Kernbohrungen ohne Statik-Nachweis', desc: 'Führt zu Rissen im Obergeschoss, unzulässiger Deckendurchbiegung oder Beschädigung tragender Bewehrung.' },
      { title: 'Fehlendes Lüftungskonzept (DIN 1946-6) & ungelöste Wärmebrücken', desc: 'Nach luftdichter Sanierung bildet sich Tauwasser und Schimmel an kühlen Altbau-Außenwänden, Fensterlaibungen oder in der Holzbalkendecke.' },
      { title: 'Überlastung oder Durchfeuchtung der Holzbalkendecke im Bad OG', desc: 'Zu schwerer Bodenaufbau oder fehlende feuchtevariable Dampfbremse/Abdichtung verursacht Risse in Fliesen und Fäulnis an Balkenköpfen.' }
    ],
    requestNote: 'Wichtig: Wir benötigen vor Baubeginn eine koordinierte Fachplanung für Statik (2,80 m Wanddurchbruch EG, 4 Kernbohrungen Betondecke Bad EG, Tragfähigkeit Holzbalkendecke Bad OG) sowie Bauphysik & Lüftungskonzept nach DIN 1946-6 / GEG (Wärmebrücken, Feuchteschutz Bäder, Kaminofen-Sicherheitsschaltung).'
  },
  {
    id: 'rohbau',
    name: 'Rohbau, Abbruch & Estrich',
    shortName: 'Rohbau/Estrich',
    color: '#52525b',
    laborShare: 0.62,
    baseItems: [
      { id: 'rb_entkern', desc: 'Entkernung, Rückbau Altbäder/Küche & Entsorgung (Bauschutt-/Baumisch-Container)', cost: 2600 },
      { id: 'rb_einr', desc: 'Baustelleneinrichtung, Staubschutztüren, Schutzvlies & Bautrockner-Miete', cost: 1150 },
      { id: 'rb_boden_eg', desc: 'Neuer Bodenaufbau Wohnküche EG (22 m²) nach Stand d. Technik: Rückbau Altbestand, Schaumglasschotter, neue Stahlbeton-Bodenplatte, Abdichtung DIN 18533, GEG-Dämmung & Zementestrich', cost: 5900 },
      { id: 'rb_boden_nr', desc: 'Neuer Bodenaufbau Nebenraum EG (18 m²) nach Stand d. Technik (DIN 18533 / GEG) inkl. Zementestrich', cost: 4200, onlyIfNebenraum: true },
      { id: 'rb_durchbruch', desc: 'Ausführung Wanddurchbruch (2,80 m) nach Statik: Abstützung, Auflagerpolster & Einbau HEB-Stahlträger', cost: 3400, onlyIfBreakthrough: true },
      { id: 'rb_kern', desc: '4× Kernbohrung Betondecke Bad EG in Keller (Abwasser DN 100 / Duschrinne / Steigstrang)', cost: 1200 }
    ],
    checklist: [
      'Schadstoff-Freigabebericht (Gewerk Schadstoffgutachter) vor Beginn des Rückbaus einsehen und beachten',
      'Schürfloch im Küchenboden vor Baubeginn zur Prüfung Fundamenttiefe & Feuchte',
      'Statik-Nachweis und Auflagerlänge für HEB-Stahlträger am Wanddurchbruch prüfen',
      'Abdichtung gegen Bodenfeuchte nach DIN 18533 vollflächig & an aufgehende Wände hochgezogen',
      'Randdämmstreifen umlaufend und Dehnungsfugen zwischen Wohnküche/Nebenraum eingeplant',
      'Belegreife Estrich vor Bodenbelag per CM-Messung dokumentieren (Zementestrich ≤ 1,8 CM-% bei FBH)'
    ],
    defects: [
      { title: 'Fehlende oder beschädigte Bodenabdichtung (DIN 18533)', desc: 'Aufsteigende Feuchte im EG führt später zu Parkettschäden und Schimmel am Wandsockel.' },
      { title: 'Schallbrücken am Estrich', desc: 'Fehlender Randdämmstreifen oder Mörtelbrücken übertragen Trittschall ins gesamte Gebäude.' }
    ],
    requestNote: 'Wichtig: Eine separate Schadstoffuntersuchung vor Rückbau wird vorab durch einen Sachverständigen beauftragt; der Freigabebericht liegt vor Baustart vor. Kein gestampfter Boden – wir benötigen einen kompletten Neuaufbau nach Stand der Technik (DIN 18533 & GEG) mit kapillarbrechender Schicht, neuer Bodenplatte, Abdichtung, Dämmung und Zementestrich für Fußbodenheizung.'
  },
  {
    id: 'sanitaer',
    name: 'Sanitär, Heizung, FBH & Lüftung',
    shortName: 'Sanitär/Lüftung',
    color: '#0284c7',
    laborShare: 0.48,
    baseItems: [
      { id: 'shk_roh', desc: 'Sanitär-Rohmontage (KW/WW/Zirkulation, Abwasser DN 50/100, Vorwandgestelle EG+OG, Druckprüfung)', cost: 7600 },
      { id: 'shk_fbh', desc: 'Fußbodenheizung-Fläche ca. 48 m² (Noppen-/Tackerplatten, Heizrohre, Heizkreisverteiler, Stellmotoren & hydraulischer Abgleich)', cost: 3850 },
      { id: 'shk_lueftung', desc: 'Kontrollierte Belüftung für alle 3 Räume nach DIN 1946-6 / DIN 18017-3: feuchtegesteuerte Bad-Abluft in Bad EG & Bad OG (gedämmte Rohre, Nachlauf) sowie Wohnraum-/Küchenlüftung in Wohnküche & Nebenraum EG (dezentrale WRG / geregelte Nachströmung & Abstimmung Muldenlüfter) inkl. Überströmöffnungen', cost: 2650 }
    ],
    checklist: [
      'Druckprüfung (Kalt-/Warmwasser & FBH) mit schriftlichem Protokoll VOR dem Schließen der Vorwände/Estrich',
      'Gefälle der Abwasserleitungen (1–2 %) und bodengleiche Duschrinne im Bad EG über Kernbohrung prüfen (inkl. werkseitiger Dichtmanschette für DIN 18534)',
      'Kontrollierte Belüftung in allen 3 Räumen umsetzen: feuchtegesteuerte Abluft (gedämmte Rohre gegen Kondensat) in Bad EG & Bad OG + geregelte Wohnraum-/Küchenlüftung (WRG / Nachströmung + Türunterschnitt) in Wohnküche & Nebenraum EG nach DIN 1946-6',
      'Schnittstelle Trockenbau klären: SHK stellt Vorwandgestelle, Trockenbauer beplankt doppelt mit GKBI + OSB',
      'Hydraulischer Abgleich und Aufheizprotokoll (Funktions- & Belegreifheizen) für Estrich schriftlich vereinbaren'
    ],
    defects: [
      { title: 'Zu geringes Abwassergefälle bei bodengleicher Dusche', desc: 'Führt zu stehendem Wasser in der Duschrinne und regelmäßigen Verstopfungen.' },
      { title: 'Fehlende/unzureichende Belüftung in Wohnküche oder Bädern / ungedämmte Abluftrohre', desc: 'Führt zu Feuchtestau, Kochdunst-Kondensat und Schimmelbildung in allen 3 Räumen – besonders kritisch über der Holzbalkendecke im Bad OG.' },
      { title: 'Fehlendes Aufheizprotokoll der FBH', desc: 'Ohne dokumentiertes Aufheizprotokoll lehnen Parkett- und Fliesenleger häufig die Gewährleistung ab.' }
    ],
    requestNote: 'Schnittstellen-Hinweis: Bitte die Metall-Vorwandelemente (2× WC, Dusch-UP, Waschtisch) präzise ausrichten und vor Beplankung abdrücken sowie die kontrollierte Belüftung für alle 3 Räume (feuchtegesteuerte Bad-Abluft EG & OG + Wohnküchen-Lüftung/Nachströmung nach DIN 1946-6) anbieten.'
  },
  {
    id: 'elektro',
    name: 'Elektroinstallation',
    shortName: 'Elektro',
    color: '#ea580c',
    laborShare: 0.55,
    baseItems: [
      { id: 'el_roh', desc: 'Elektro-Rohinstallation (Leitungen, Unterverteilung, FI/LS-Schalter, Potenzialausgleich)', cost: 4200 },
      { id: 'el_zaehler', desc: 'Neuer Zählerschrank nach aktueller VDE-AR-N 4100 + Tiefenerder', cost: 4800, onlyIfZaehler: true }
    ],
    checklist: [
      'Schutzbereiche nach VDE 0100-701 in beiden Bädern strikt einhalten (Schutzart IP44/IPX4)',
      'Separate Absicherung für Induktionskochfeld (3×16A / 400V), Backofen, Geschirrspüler, WM & Trockner',
      'Stromanschluss (230V) in der WC-Vorwand für späteres Dusch-WC vorsorglich vorsehen',
      'Steuerleitung für feuchtegesteuerte Badlüfter (Nachlauf/Feuchtesensor) & ggf. dezentrale Wohnraumlüftung vorsehen',
      'Messprotokoll nach DIN VDE 0100-600 (Erstprüfung) bei Fertigstellung aushändigen lassen'
    ],
    defects: [
      { title: 'Steckdosen im Schutzbereich 1 oder 2 im Bad', desc: 'Verstoß gegen VDE 0100-701 – akute Lebensgefahr und Abnahmeverweigerung.' },
      { title: 'Fehlende Leitungsdokumentation (Fotos vor Putz)', desc: 'Spätere Bohrungen für Spiegel oder Haltegriffe treffen sonst leicht Stromleitungen.' }
    ],
    requestNote: 'Bitte alle reinen Installations- und Anschlussleistungen (ohne lose Leuchten/Accessoires) sowie die VDE-Erstprüfung anbieten.'
  },
  {
    id: 'trockenbau',
    name: 'Putz, Trockenbau, Dämmung & Maler',
    shortName: 'Putz/Trockenbau',
    color: '#0d9488',
    laborShare: 0.65,
    baseItems: [
      { id: 'tb_putz', desc: 'Kalk-/Sanierputz Wohnküche EG (Wände) & abgehängte Feuchtraum-Trockenbaudecken (Bad EG & OG)', cost: 5400 },
      { id: 'tb_vorwand', desc: 'Trockenbau-Vorwände Bäder: 2× WC-Vorwand (2×12,5 mm GKBI), Dusch-Vorwand/halbhohe Trennwand mit verstärkten UA-Profilen (Bad EG), Waschtisch-Vorwand (OG) inkl. altersgerechter OSB-Verstärkung für Haltegriffe/Duschsitz', cost: 1850 },
      { id: 'tb_kellerdecke', desc: 'Kellerdeckendämmung unter Bad EG & unterkellerten EG-Bereichen (GEG U ≤ 0,30 W/(m²·K)): 10–12 cm Dämmplatten (WLG 032/035) fugenfrei verklebt/gedübelt inkl. Rohranschlüssen & Wärmebrücken-Flankendämmung', cost: 1950 },
      { id: 'tb_fb', desc: 'Innenfensterbänke (Eiche Wohnküche, Stein/Feuchtraum Bäder) inkl. Fensterlaibungen beiputzen', cost: 1350 },
      { id: 'tb_maler', desc: 'Malerarbeiten (Q3-Spachtelung, diffusionsoffene Silikatfarbe EG & Bäder)', cost: 2600 }
    ],
    checklist: [
      'WC- und Dusch-Vorwände erst NACH Sanitär-Druckprüfung doppelt mit 12,5 mm GKBI beplanken',
      'Verstärkte UA-Profile in der halbhohen Duschwand (Bad EG) für sichere Befestigung der Glaswand',
      'OSB-/Holz-Verstärkungsplatten hinter GKBI neben WC und in der Dusche für spätere Haltegriffe/Klappsitz',
      'Kellerdeckendämmung nach GEG (U ≤ 0,30 W/(m²·K), mind. 10–12 cm WLG 032/035): Dämmplatten dicht gestoßen verkleben/dübeln, Rohrleitungen sauber dämmen & ca. 30 cm Flankendämmung an kalten Kellerwänden mitführen',
      'Bauphysik: feuchtevariable Dampfbremse luftdicht an der Holzbalkendecke Bad OG anschließen; im EG ausschließlich diffusionsoffenen Kalk-/Sanierputz & Silikatfarbe verwenden',
      'Brüstungshöhe Küchenfenster prüfen, damit 90–92 cm Arbeitsplatte sauber unter das Fenster passt'
    ],
    defects: [
      { title: 'Einfach beplankte oder instabile WC-/Dusch-Vorwand', desc: 'Führt zu Rissen in den Fliesenfugen und wackelnden Glasabtrennungen.' },
      { title: 'Fugen, Lücken oder fehlende Flankendämmung bei der Kellerdeckendämmung', desc: 'Hinterströmung mit kalter Kellerluft verursacht Wärmebrücken, Fußkälte im Bad EG und Kondensat-/Schimmelgefahr an der Kellerdecke.' },
      { title: 'Gipsputz auf feuchtegefährdetem Altbau-Mauerwerk im EG', desc: 'Gips zieht Feuchtigkeit und quillt auf – im EG zwingend Kalk- oder Kalkzementputz verwenden.' }
    ],
    requestNote: 'Wichtig: Im Umfang sind ausdrücklich die Bad-Vorwände (2× WC, halbhohe Duschwand mit UA-Profilen, OSB-Verstärkungen), die luftdichte feuchtevariable Dampfbremse im Bad OG sowie die GEG-konforme Kellerdeckendämmung (10–12 cm WLG 032/035 inkl. Flankendämmung) enthalten.'
  },
  {
    id: 'fliesen',
    name: 'Fliesen & Abdichtung',
    shortName: 'Fliesenleger',
    color: '#6366f1',
    laborShare: 0.58,
    baseItems: [
      { id: 'fl_abdicht', desc: 'Fachgerechte Verbundabdichtung nach DIN 18534 (Bad EG + Bad OG): W0-I bis W3-I (bodengleiche Dusche), 2-lagige Kontrastabdichtung, bahnenförmige AIV-B-Abdichtung & Entkopplung auf Holzbalkendecke (Bad OG), Werksmanschette Duschrinne, Eck-/Wand-Dichtbänder & Rohrmanschetten', cost: 1850 },
      { id: 'fl_bader', desc: 'Fliesenarbeiten Bad EG + Bad OG: Großformat-Feinsteinzeug (60×60 cm, rutschhemmend R10/B in Duschen) im Buttering-Floating-Verfahren inkl. Gefällespachtelung & dauerelastischer Silikon-Wartungsfugen', cost: 4950 }
    ],
    checklist: [
      'DIN 18534 Wassereinwirkungsklassen strikt einhalten: W3-I in bodengleichen Duschen (Wandflächen bis ≥ 2,00 m), W2-I auf gesamten Badböden inkl. Sockelaufkantung (≥ 5–10 cm), W1-I an Waschtisch & WC',
      'Bad OG (Holzbalkendecke): zwingend vollflächige bahnenförmige Verbundabdichtung (AIV-B) + Entkopplungsmatte über schwingungsarmem Trockenestrich statt rissanfälligem Dünnanstrich auf Holz',
      'Bad EG & bodengleiche Duschrinne: werkseitige Dichtmanschette lückenlos in die Verbundabdichtung einbinden; Dichtbänder in allen Wand-/Boden-Ecken, Schnittschutzbänder & elastische Rohrmanschetten an allen Durchdringungen',
      '2-lagige Abdichtung in Kontrastfarben mit geprüfter Trockenschichtdicke vor dem Fliesenlegen per Fotodokumentation abnehmen',
      'Rutschhemmung mind. R10/B im bodengleichen Duschbereich & 1,5–2 % Gefälle sauber zur Duschrinne; dauerelastische Silikonfugen in allen Innenecken (kein Zementmörtel)'
    ],
    defects: [
      { title: 'Lückenhafte Abdichtung nach DIN 18534 (fehlende Dichtbänder/Manschetten/Schichtdicke)', desc: 'Wasser wandert hinter die Fliesen – besonders auf der Holzbalkendecke im Bad OG drohen unbemerkte Durchfeuchtung und schwere Fäulnisschäden.' },
      { title: 'Fehlende bahnenförmige Entkopplung/Abdichtung (AIV-B) auf Holzbalkendecke im Bad OG', desc: 'Minimale Balkenbewegungen lassen starre Flüssigabdichtungen und Fliesenfugen reißen.' },
      { title: 'Hohlliegende Großformatfliesen', desc: 'Unzureichendes Buttering-Floating-Verfahren führt zu Rissen bei Belastung.' }
    ],
    requestNote: 'Bitte die fachgerechte Verbundabdichtung nach DIN 18534 (W2-I / W3-I, 2-lagig mit Dichtbändern, Rohrmanschetten, Duschrinne-Werksmanschette sowie bahnenförmiger AIV-B-Abdichtung & Entkopplung auf der Holzbalkendecke im Bad OG) und rutschhemmende Bodenfliesen (R10/B) separat ausweisen.'
  },
  {
    id: 'schreiner',
    name: 'Küche, Böden & Türen (Schreiner)',
    shortName: 'Küche/Schreiner',
    color: '#b45309',
    laborShare: 0.32,
    baseItems: [
      { id: 'sch_parkett', desc: 'Eichenparkett Wohnküche & Nebenraum (40 m²) vollflächig verklebt auf FBH inkl. Sockelleisten', cost: 4400 },
      { id: 'sch_tueren', desc: '3× neue Innentüren inkl. Zargen & Drückergarnitur (altersgerecht ≥ 86 cm lichte Breite, schwellenlos)', cost: 2250 },
      { id: 'sch_egeraete', desc: 'Küchen-Elektrogeräte-Paket (Induktion mit Muldenlüfter, Backofen, Geschirrspüler, Kühlschrank)', cost: 5800 }
    ],
    checklist: [
      'Eichenparkett für Fußbodenheizung zugelassen und vollflächig elastisch verkleben (geringer Wärmedurchlasswiderstand)',
      'Alle 3 Innentüren schwellenlos und mit mind. 86 cm lichter Durchgangsbreite (altersgerecht)',
      'Küchen-Aufmaß erst nach Fertigstellung von Putz und Estrich durchführen'
    ],
    defects: [
      { title: 'Parkettverlegung ohne dokumentierte CM-Messung', desc: 'Restfeuchte im Estrich führt zu Schüsseln und Fugenbildung.' },
      { title: 'Zu schmale Badtür (< 80 cm)', desc: 'Erschwert später die Nutzung mit Rollator oder Pflegehilfe.' }
    ],
    requestNote: 'Bitte reine Renovierungs-/Einbauleistungen anbieten (Einbauküche, E-Geräte, Parkett vollflächig verklebt, 3 schwellenlose Innentüren). Lose Möbel sind nicht Teil der Anfrage.'
  }
];

// ==================== DEFAULT RISKS ====================
function getDefaultRisks() {
  return [
    { id: 'r0', trade: 'schadstoff', title: 'Schadstofffund vor Rückbau (Asbest im Fliesenkleber, PAK oder alte KMF)', desc: 'Falls die Schadstoffuntersuchung belastete Baustoffe ergibt, wird eine Fachsanierung & Sondermüll-Entsorgung nach TRGS 519/521 erforderlich.', prob: 35, cost: 3200, status: 'offen' },
    { id: 'r_statik', trade: 'fachplanung', title: 'Statik-Auflagen Holzbalkendecke Bad OG oder Fundament-Unterfangung EG', desc: 'Statik-Prüfung erfordert ggf. leichten Trockenestrich, Balkenverstärkung im OG oder zusätzliche Fundament-Unterfangung im EG.', prob: 35, cost: 2600, status: 'offen' },
    { id: 'r_lueftung', trade: 'fachplanung', title: 'Zusätzliche Lüftungstechnik / Wärmerückgewinnung (DIN 1946-6)', desc: 'Falls das Lüftungskonzept über reine Bad-Abluft hinaus dezentrale WRG-Geräte oder zusätzliche Nachströmöffnungen in der Wohnküche fordert.', prob: 35, cost: 1100, status: 'offen' },
    { id: 'r1', trade: 'rohbau', title: 'Feuchte / mangelnde Fundamenttiefe im Küchen-Altboden', desc: 'Beim Auskoffern zeigt sich ggf. Bedarf an Unterfangung oder tieferer Schotterschicht.', prob: 40, cost: 2800, status: 'offen' },
    { id: 'r2', trade: 'rohbau', title: 'Aufwendigere Stahlträger-Auflager am Wanddurchbruch', desc: 'Mauerwerk an den Auflagern muss evtl. mit Betonpolstern verstärkt werden.', prob: 35, cost: 1600, status: 'offen' },
    { id: 'r3', trade: 'sanitaer', title: 'Alter Fallstrang / Gussrohr muss bis in den Keller getauscht werden', desc: 'Korrodierte Altbau-Abflussrohre im Schacht erfordern Komplettaustausch.', prob: 50, cost: 2200, status: 'offen' },
    { id: 'r4', trade: 'elektro', title: 'Altbestand-Leitungen (klassische Nullung) im Nebenraum', desc: 'Zusätzliche Stemmarbeiten und Neuverlegung in angrenzenden Wandbereichen.', prob: 45, cost: 1500, status: 'offen' },
    { id: 'r5', trade: 'trockenbau', title: 'Lose Putzschichten / schiefe Altbauwände (Mehrverbrauch Kalkputz)', desc: 'Höhere Putzstärken zum Ausgleich unebener Ziegelwände im EG.', prob: 60, cost: 1400, status: 'offen' },
    { id: 'r_kellerdecke', trade: 'trockenbau', title: 'Unebene Kellerdecke / dichte Bestandsleitungen erschweren Kellerdeckendämmung', desc: 'Zusätzlicher Aufwand für Ausgleich, Dübelung, Einblas-/Flexdämmung und Rohrdämmung an der Kellerdecke.', prob: 35, cost: 850, status: 'offen' },
    { id: 'r6', trade: 'fliesen', title: 'Schadhafte Holzbalken / Fehlboden im Bad OG', desc: 'Nach Öffnen des alten Badbodens im OG müssen ggf. Balkenköpfe oder OSB-Lagen verstärkt werden.', prob: 40, cost: 2400, status: 'offen' },
    { id: 'r7', trade: 'schreiner', title: 'Lieferzeit-Verzögerung Küche / Sondermaße Türzargen', desc: 'Altbau-Wandstärken erfordern ggf. Sonder-Zargenbreiten.', prob: 30, cost: 900, status: 'offen' }
  ];
}

// ==================== DEFAULT SCHEDULE (FRÜHJAHR 2027) ====================
function getDefaultSchedule() {
  return [
    { id: 't0', name: '0. Schadstoffuntersuchung vor Rückbau (Probenahme, Laboranalyse & Freigabe)', trade: 'schadstoff', start: '2027-02-15', duration: 10, status: 'geplant', diy: false },
    { id: 't0b', name: '0b. Statik, Bauphysik & Lüftungskonzept (DIN 1946-6, Durchbruch, Holzbalkendecke OG)', trade: 'fachplanung', start: '2027-02-18', duration: 9, status: 'geplant', diy: false },
    { id: 't1', name: '1. Baustelleneinrichtung, Entkernung & Schürfloch EG', trade: 'rohbau', start: '2027-03-01', duration: 6, status: 'geplant', diy: true },
    { id: 't2', name: '2. Wanddurchbruch Wohnküche & HEB-Stahlträger', trade: 'rohbau', start: '2027-03-08', duration: 5, status: 'geplant', diy: false },
    { id: 't3', name: '3. Neuer Bodenaufbau EG (Stand d. Technik) & 4× Kernbohrung Bad EG', trade: 'rohbau', start: '2027-03-15', duration: 7, status: 'geplant', diy: false },
    { id: 't4', name: '4. Rohinstallation Sanitär (KW/WW/Abwasser & Vorwandgestelle)', trade: 'sanitaer', start: '2027-03-24', duration: 8, status: 'geplant', diy: false },
    { id: 't5', name: '5. Rohinstallation Elektro & ggf. neuer Zählerschrank', trade: 'elektro', start: '2027-03-29', duration: 7, status: 'geplant', diy: false },
    { id: 't6', name: '6. Kalkputz EG, Trockenbaudecken & Bad-Vorwände (WCs/Dusche/OSB)', trade: 'trockenbau', start: '2027-04-07', duration: 8, status: 'geplant', diy: false },
    { id: 't7', name: '7. Fußbodenheizung verlegen & Zementestrich einbringen', trade: 'sanitaer', start: '2027-04-19', duration: 5, status: 'geplant', diy: false },
    { id: 't8', name: '8. Estrich-Trocknungszeit & FBH-Aufheizprotokoll (21 Tage)', trade: 'rohbau', start: '2027-04-26', duration: 21, status: 'geplant', diy: false },
    { id: 't9', name: '9. Kellerdeckendämmung (GEG, 10–12 cm WLG 032/035) & Vorarbeiten (parallel Eigenleistung)', trade: 'trockenbau', start: '2027-05-03', duration: 10, status: 'geplant', diy: true },
    { id: 't10', name: '10. Verbundabdichtung DIN 18534 (Bad EG + Holzbalkendecke OG) & Fliesenarbeiten', trade: 'fliesen', start: '2027-05-18', duration: 10, status: 'geplant', diy: false },
    { id: 't11', name: '11. Malerarbeiten (Silikatfarbe) & Fensterbänke', trade: 'trockenbau', start: '2027-05-26', duration: 6, status: 'geplant', diy: true },
    { id: 't12', name: '12. Eichenparkett Wohnküche & Nebenraum (nach CM-Messung)', trade: 'schreiner', start: '2027-06-03', duration: 5, status: 'geplant', diy: false },
    { id: 't13', name: '13. Feinmontage Sanitär, Elektro & 3 schwellenlose Innentüren', trade: 'sanitaer', start: '2027-06-10', duration: 6, status: 'geplant', diy: false },
    { id: 't14', name: '14. Küchenmontage, E-Geräte & Endabnahme', trade: 'schreiner', start: '2027-06-18', duration: 5, status: 'geplant', diy: false }
  ];
}

// ==================== REGIONALE HANDWERKER & ANBIETER (RAUM PFARRKIRCHEN / ROTTAL-INN) ====================
function getDefaultContacts() {
  return {
    schadstoff: [
      { id: 'c_schad_1', name: 'IGUTEC Ingenieurgemeinschaft für Umwelttechnologien GmbH', focus: 'Gebäudeschadstoffe, Asbestanalysen (TRGS 519), Raumluftmessungen & Sanierungsplanung', address: 'Keplerring 13, 84030 Ergolding (Einsatzgebiet Niederbayern)', phone: '0871 97319-0', email: 'info@igutec.de', web: 'https://www.igutec.de' },
      { id: 'c_schad_2', name: 'AGROLAB Labor GmbH (Standort Bruckberg)', focus: 'Akkreditiertes Umweltlabor für Materialproben (Asbest, KMF, PAK)', address: 'Dr.-Pauling-Straße 3, 84079 Bruckberg (Niederbayern)', phone: '08765 93996-0', web: 'https://www.agrolab.com' },
      { id: 'c_schad_3', name: 'Ingenieur- & Sachverständigenbüro Dipl.-Ing. (FH) Jürgen Koskowski', focus: 'Ö.b.u.v. Sachverständiger für Schäden an Gebäuden & Baubegleitung', address: 'Bürgerwaldstraße 1 1/2, 84330 Eggenfelden (Rottal-Inn)', web: 'https://www.koskowski.com' },
      { id: 'c_schad_4', name: 'Landratsamt Rottal-Inn (Bautechnik / Altlasten)', focus: 'Behördliche Auskunft zu Sachverständigen & Entsorgung im Landkreis', address: 'Ringstraße 4–7, 84347 Pfarrkirchen', phone: '08561 20-0', email: 'info@rottal-inn.de', web: 'https://www.rottal-inn.de' }
    ],
    fachplanung: [
      { id: 'c_fp_1', name: 'IGK Ingenieurgesellschaft Klein mbH', focus: 'Tragwerksplanung, Baustatik & Konstruktiver Ingenieurbau', address: 'Passauer Str. 101, 84347 Pfarrkirchen', phone: '08561 2388-0', web: 'https://www.igk-klein.de' },
      { id: 'c_fp_2', name: 'Seeberger Friedl Planungsgesellschaft mbH (Büro Pfarrkirchen)', focus: 'Tragwerksplanung & Baustatik', address: 'Innere Simbacher Str. 6, 84347 Pfarrkirchen', phone: '08561 9647-0', web: 'https://www.sfp-ingenieure.de' },
      { id: 'c_fp_3', name: 'Ingenieurbüro Herbert Göbl', focus: 'Baustatik & Tragwerksplanung', address: 'Sonnenstr. 35, 84347 Pfarrkirchen', phone: '08561 4127', web: 'https://www.ib-goebl.de' },
      { id: 'c_fp_4', name: 'Ingenieurbüro Martin Huber', focus: 'Tragwerksplanung & Statik', address: 'Stadtplatz 14, 84347 Pfarrkirchen', phone: '08561 9892134', web: 'https://www.statik-huber.de' },
      { id: 'c_fp_5', name: 'Energie Beratung Planung (EBP) – Florian Surner', focus: 'Energieberater (HWK), Bauphysik, GEG & Wärmeschutz', address: 'Oberham 25b, 84347 Pfarrkirchen', phone: '08561 919800', email: 'info@ebp-surner.de', web: 'https://www.ebp-surner.de' },
      { id: 'c_fp_6', name: 'FS Energieberater (Dennis Fleischmann)', focus: 'Energieberatung vor Ort, Sanierungsfahrpläne & KfW/BAFA', address: '84347 Pfarrkirchen', phone: '0158 88652420', email: 'anfrage@fs-energieberater.de', web: 'https://www.fs-energieberater.de' }
    ],
    rohbau: [
      { id: 'c_roh_1', name: 'Dierl Bau', focus: 'Hochbau, Putz- & Estricharbeiten', address: 'Haberbach 7a, 84347 Pfarrkirchen', phone: '08561 911485', web: 'https://www.dierl-bau.de' },
      { id: 'c_roh_2', name: 'Karl Gehringer GmbH (Gehringer Bau)', focus: 'Hoch- & Tiefbau, Maurerarbeiten', address: 'Industriestr. 5, 84347 Pfarrkirchen', phone: '08561 98560', web: 'https://www.karl-gehringer-gmbh.de' },
      { id: 'c_roh_3', name: 'Bauunternehmen Herbert Rießer GmbH', focus: 'Hochbau & Maurerarbeiten', address: 'Franz-Stelzenberger-Str. 21, 84347 Pfarrkirchen', phone: '08561 2455', web: 'https://www.riesser-bau.de' },
      { id: 'c_roh_4', name: 'Thomas Stockinger GmbH (Estrich-Meisterbetrieb)', focus: 'Estricharbeiten aller Art', address: 'Region Pfarrkirchen / Niederbayern', phone: '08581 4129', web: 'https://estrich-stockinger-pfarrkirchen.de' },
      { id: 'c_roh_5', name: 'STEINIG JANETZKO Bodenkonzept GmbH', focus: 'Estrich, Schalldämmung & Bodenbau', address: 'Benk 10, 84347 Pfarrkirchen', phone: '08561 984049' }
    ],
    sanitaer: [
      { id: 'c_san_1', name: 'Harrer Heizung & Sanitär GmbH & Co. KG', focus: 'Heizung, FBH, Sanitär & Lüftung', address: 'Christanger Str. 10, 84347 Pfarrkirchen', phone: '08561 9625-0', web: 'https://harrer-heizung.de' },
      { id: 'c_san_2', name: 'BayWa Haustechnik GmbH (NL Pfarrkirchen)', focus: 'Heizung, Wärmepumpen & Sanitär', address: 'Rennbahnstraße 14, 84347 Pfarrkirchen', phone: '08561 30466', email: 'pfarrkirchen@baywa-ht.de', web: 'https://www.baywa-haustechnik.de' },
      { id: 'c_san_3', name: 'Spenglerei & Sanitär Erich Moosbauer', focus: 'Sanitärinstallation & Badmodernisierung', address: 'Lindnerstr. 6, 84347 Pfarrkirchen', phone: '08561 1410', web: 'https://www.moosbauer-spenglerei.de' },
      { id: 'c_san_4', name: 'ELEMENTS Pfarrkirchen', focus: 'Badausstellung & Fachhandwerker-Kooperation', address: 'Passauer Str. 90, 84347 Pfarrkirchen', phone: '08561 4809692', web: 'https://www.elements-show.de' }
    ],
    elektro: [
      { id: 'c_ele_1', name: 'Elektro Niedermeier GmbH', focus: 'Elektroinstallation, PV & Hausgeräte', address: 'Schellberg 4, 84347 Pfarrkirchen', phone: '08561 2581', web: 'https://elektroniedermeier.de' },
      { id: 'c_ele_2', name: 'Michael Oswald Elektro', focus: 'Elektroinstallation & Gebäudetechnik', address: 'Äußere Simbacher Str. 30, 84347 Pfarrkirchen', phone: '08561 987870', web: 'https://m-oswald.de' },
      { id: 'c_ele_3', name: 'Markus Füllmeier Elektro Meisterbetrieb', focus: 'Elektrotechnik & Elektroinstallation', address: 'Simon-Münich-Str. 13, 84347 Pfarrkirchen', phone: '08561 3557', web: 'https://www.elektro-fuellmeier.de' },
      { id: 'c_ele_4', name: 'HKE-tec GmbH & Co. KG', focus: 'Elektroinstallation', address: 'Stöckl 1, 84347 Pfarrkirchen', phone: '08561 983984', web: 'https://www.hke-tec.de' }
    ],
    trockenbau: [
      { id: 'c_tro_1', name: 'Seiler Stuck- und Trockenbau GmbH', focus: 'Stuck, Trockenbau, Putz & Wärmedämmung', address: 'Bahnhofstraße 20, 84347 Pfarrkirchen', phone: '08561 71909', web: 'https://www.seiler-trockenbau.de' },
      { id: 'c_tro_2', name: 'Trockenbau Würtinger', focus: 'Trockenbau & Vorwände', address: 'Graf-von-Geldern-Str. 4, 84347 Pfarrkirchen', phone: '08561 919542', web: 'https://www.trockenbau-wuertinger.de' },
      { id: 'c_tro_3', name: 'Maier Akustik- & Trockenbau (Rudi Maier)', focus: 'Trocken- & Akustikbau', address: 'Sonnenstraße 9, 84347 Pfarrkirchen', phone: '08561 1043', web: 'https://maier-trockenbau.de' },
      { id: 'c_tro_4', name: 'Meister Maler (Stefan Meister)', focus: 'Maler-, Lackier- & Verputzarbeiten', address: 'Kelchham 4, 84347 Pfarrkirchen', phone: '08561 3389', web: 'https://meister-maler.eu' },
      { id: 'c_tro_5', name: 'Gress GmbH Malerbetrieb', focus: 'Malerarbeiten, Verputz & Fassade', address: 'Postmünsterer Str. 31, 84347 Pfarrkirchen', phone: '08561 1233', web: 'https://www.gress-maler.de' }
    ],
    fliesen: [
      { id: 'c_fli_1', name: 'Fliesen Marmor Mosaik Jäger (Karl Jäger)', focus: 'Fliesen-, Platten- & Mosaikverlegung', address: 'Moosäckerstraße 13, 84347 Pfarrkirchen', phone: '08561 9121091', email: 'info@fliesen-jaeger-pfarrkirchen.de', web: 'https://www.fliesen-jaeger-pfarrkirchen.de' },
      { id: 'c_fli_2', name: 'Martin Bobek – Fliesen & Platten', focus: 'Fliesenverlegung & Badsanierung', address: 'Pflegstraße 9, 84347 Pfarrkirchen', phone: '01590 3181446', email: 'info@bobek-fliesen.de', web: 'https://www.bobek-fliesen.de' },
      { id: 'c_fli_3', name: 'Alexander Sommer (Fliesenlegermeister)', focus: 'Fliesenleger-Meisterbetrieb', address: 'Peter-Adam-Str. 16, 84347 Pfarrkirchen', phone: '08561 985934' },
      { id: 'c_fli_4', name: 'Müller Baukeramik GmbH', focus: 'Fliesen, Naturstein & Ausstellung', address: 'Emil-Schwate-Str. 16, 84364 Bad Birnbach', phone: '08563 96150' },
      { id: 'c_fli_5', name: 'Fliesen Kollmer (Tobias Kollmer)', focus: 'Fliesenfachbetrieb', address: 'Mooswiesenstraße 20, 84364 Bad Birnbach', phone: '08563 6132821' }
    ],
    schreiner: [
      { id: 'c_sch_1', name: 'Schreinerei Kapsreiter', focus: 'Maßküchen, Böden/Parkett, Türen & Innenausbau', address: 'Oberham 18, 84347 Pfarrkirchen', phone: '08561 1515', web: 'https://www.schreinerei-kapsreiter.de' },
      { id: 'c_sch_2', name: 'Schreinerei Edmaier', focus: 'Küchen, Türen, Möbel & Innenausbau', address: 'Loh 4, 84347 Pfarrkirchen', phone: '08561 1508', web: 'https://www.schreinerei-edmaier.de' },
      { id: 'c_sch_3', name: 'Schreinerei Manfred Matzeder', focus: 'Türen, Küchen & Möbelbau', address: 'Lanzing 7, 84347 Pfarrkirchen', phone: '08561 1073', web: 'https://matzeder-schreinerei.de' },
      { id: 'c_sch_4', name: 'Möbelschreinerei Liedl', focus: 'Küchen, Einbauschränke & Badmöbel', address: 'Franz-Stelzenberger-Str. 19, 84347 Pfarrkirchen', phone: '08561 5500', web: 'https://www.moebel-liedl.de' },
      { id: 'c_sch_5', name: 'WEKO Wohnen GmbH (Küchenstudio)', focus: 'Küchenplanung & -montage', address: 'Südeinfahrt 1, 84347 Pfarrkirchen', phone: '08561 900-0', web: 'https://www.weko.com' },
      { id: 'c_sch_6', name: 'TTL Pfarrkirchen', focus: 'Parkett, Bodenbeläge & Verlegeservice', address: 'Franz-Stelzenberger-Str. 7b, 84347 Pfarrkirchen', phone: '08561 71845', email: 'pfarrkirchen@ttl-ttm.de', web: 'https://www.ttl-ttm.de' }
    ]
  };
}

function getTradeContacts(tradeId) {
  const hidden = new Set(Array.isArray(state.hiddenContactIds) ? state.hiddenContactIds : []);
  const defaults = (getDefaultContacts()[tradeId] || []).filter(c => !hidden.has(c.id));
  const custom = (state.customContacts && Array.isArray(state.customContacts[tradeId])) ? state.customContacts[tradeId] : [];
  return [...defaults, ...custom];
}

// ==================== APPLICATION STATE ====================
function getDefaultState() {
  return {
    activeTab: '2d',
    activeRoom: 'kueche',
    rooms: getDefaultRooms(),
    variants: getDefaultVariants(),
    activeVariantId: { kueche: 'k_v1', bad_eg: 'beg_v1', bad_og: 'bog_v1' },
    layers: { architektur: true, moebel: true, sanitaer: true, elektro: true, schutz: false, fbh: false },
    brutto: true,
    puffer: 10,
    useRiskBuffer: false,
    nebenraumBoden: true,
    zaehlerschrank: true,
    diy: { schadstoff: 0, fachplanung: 0, rohbau: 15, sanitaer: 0, elektro: 0, trockenbau: 20, fliesen: 0, schreiner: 0 },
    costOverrides: {},
    customCostItems: [],
    owner: { name: '', city: 'Pfarrkirchen', phone: '', timeline: 'Frühjahr 2027' },
    activeTrade: 'rohbau',
    activeRiskTrade: 'rohbau',
    quotes: {},
    customContacts: {},
    hiddenContactIds: [],
    checkedItems: {},
    risks: getDefaultRisks(),
    expenses: [],
    trackingFilter: { trade: 'alle', status: 'alle' },
    schedule: getDefaultSchedule(),
    mat3d: 'warm',
    light3d: 'day',
    sunHour: 13.0,
    sunSeason: 'spring',
    showFrontWalls: false,
    showAvatars: true
  };
}

let state = loadState();
syncRoomsFromState(state);
let selectedObjId = null;
let selectedOpening = null;
let activeCatalogCat = 'moebel';
let modalConfirmCb = null;

function loadState() {
  const def = getDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw);
    const merged = { ...def, ...parsed };
    // Merge persisted custom room dimensions, windows & doors
    const defRooms = getDefaultRooms();
    merged.rooms = merged.rooms || {};
    ['kueche', 'bad_eg', 'bad_og'].forEach(rid => {
      const pr = parsed.rooms && parsed.rooms[rid];
      if (pr && typeof pr.w === 'number' && typeof pr.d === 'number') {
        merged.rooms[rid] = {
          ...defRooms[rid],
          ...pr,
          windows: Array.isArray(pr.windows) ? pr.windows : defRooms[rid].windows,
          doors: Array.isArray(pr.doors) ? pr.doors : defRooms[rid].doors,
          ...(defRooms[rid].splitY ? {
            splitDoor: (pr.splitDoor && typeof pr.splitDoor.pos === 'number')
              ? { wall: 'split', pos: pr.splitDoor.pos, len: Number(pr.splitDoor.len) || 90 }
              : { ...defRooms[rid].splitDoor }
          } : {})
        };
      } else {
        merged.rooms[rid] = defRooms[rid];
      }
    });
    merged.layers = { ...def.layers, ...(parsed.layers || {}) };
    if (typeof parsed.sunHour !== 'number') {
      merged.sunHour = merged.light3d === 'night' ? 21.5 : 13.0;
    }
    if (!['spring', 'summer', 'winter'].includes(merged.sunSeason)) {
      merged.sunSeason = 'spring';
    }
    if (typeof merged.showAvatars !== 'boolean') {
      merged.showAvatars = true;
    }
    merged.diy = { ...def.diy, ...(parsed.diy || {}) };
    merged.owner = { ...def.owner, ...(parsed.owner || {}) };
    merged.customContacts = (parsed.customContacts && typeof parsed.customContacts === 'object') ? parsed.customContacts : {};
    merged.hiddenContactIds = Array.isArray(parsed.hiddenContactIds) ? parsed.hiddenContactIds : [];
    if (!merged.owner.timeline || merged.owner.timeline.includes('2026')) {
      merged.owner.timeline = 'Frühjahr 2027';
    }
    // Ensure all rooms exist and append any newly added default variants (V4-V8 / V3-V6)
    const defVars = getDefaultVariants();
    merged.variants = merged.variants || {};
    ['kueche', 'bad_eg', 'bad_og'].forEach(rid => {
      if (!Array.isArray(merged.variants[rid]) || !merged.variants[rid].length) {
        merged.variants[rid] = defVars[rid];
      } else {
        const existingIds = new Set(merged.variants[rid].map(v => v.id));
        defVars[rid].forEach(dv => {
          if (!existingIds.has(dv.id)) merged.variants[rid].push(dv);
        });
      }
      if (!merged.activeVariantId || !merged.variants[rid].some(v => v.id === merged.activeVariantId[rid])) {
        merged.activeVariantId = merged.activeVariantId || {};
        merged.activeVariantId[rid] = merged.variants[rid][0].id;
      }
    });
    // Einmaliges Update der Eckbank-Varianten V2, V4 und V6 bei bestehendem localStorage
    if (!merged._eckbankMigV1) {
      ['k_v2', 'k_v4', 'k_v6'].forEach(vid => {
        const defV = defVars.kueche.find(v => v.id === vid);
        const idx = merged.variants.kueche.findIndex(v => v.id === vid);
        if (defV && idx !== -1) merged.variants.kueche[idx] = defV;
      });
      merged._eckbankMigV1 = true;
    }
    // Einmaliges Planungs- & Barrierefreiheits-Update aller Standard-Varianten inkl. Stichpunkt-Steckbriefen
    if (!merged._variantsPlanCheckV2) {
      ['kueche', 'bad_eg', 'bad_og'].forEach(rid => {
        defVars[rid].forEach(defV => {
          const idx = merged.variants[rid].findIndex(v => v.id === defV.id);
          if (idx !== -1) merged.variants[rid][idx] = defV;
          else merged.variants[rid].push(defV);
        });
      });
      merged._variantsPlanCheckV2 = true;
    }
    // Einmaliges Update der Duschwand-Ausrichtung im Bad EG (parallel zum Nordfenster, trennt Dusche vom WC)
    if (!merged._badEgShowerWallV3) {
      defVars.bad_eg.forEach(defV => {
        const idx = merged.variants.bad_eg.findIndex(v => v.id === defV.id);
        if (idx !== -1) merged.variants.bad_eg[idx] = defV;
      });
      merged._badEgShowerWallV3 = true;
    }
    // Einmaliges Update: Waschturm (WM + Trockner) in allen Bad-EG-Varianten (außer Vollbad V4)
    if (!merged._badEgWaschturmV4) {
      defVars.bad_eg.forEach(defV => {
        const idx = merged.variants.bad_eg.findIndex(v => v.id === defV.id);
        if (idx !== -1) merged.variants.bad_eg[idx] = defV;
      });
      merged._badEgWaschturmV4 = true;
    }
    // Einmaliges Update: Alle LAN/Netzwerkdosen entfernen (kein LAN gewünscht)
    if (!merged._noLanMigV5) {
      ['kueche', 'bad_eg', 'bad_og'].forEach(rid => {
        (merged.variants[rid] || []).forEach(v => {
          v.objects = (v.objects || []).filter(o => o.type !== 'lan_dose');
        });
      });
      merged._noLanMigV5 = true;
    }
    // Einmaliges Update: Bad OG auf 5 Varianten (2× mit Dusche, 3× ohne Dusche; WC oben, Waschtisch unten)
    if (!merged._badOgReworkV6) {
      const customBog = (merged.variants.bad_og || []).filter(v => String(v.id || '').includes('_custom_'));
      merged.variants.bad_og = [...defVars.bad_og, ...customBog];
      if (!merged.variants.bad_og.some(v => v.id === merged.activeVariantId.bad_og)) {
        merged.activeVariantId.bad_og = merged.variants.bad_og[0].id;
      }
      merged._badOgReworkV6 = true;
    }
    // Einmaliges Update: Keine Barhocker in keiner Variante (Bezeichnungen bereinigen)
    if (!merged._noBarhockerMigV7) {
      ['kueche', 'bad_eg', 'bad_og'].forEach(rid => {
        (merged.variants[rid] || []).forEach(v => {
          (v.objects || []).forEach(o => {
            if (typeof o.name === 'string' && /barhocker/i.test(o.name)) {
              o.name = o.name.replace(/\s*mit\s+Barhockern/i, '').trim() || 'Kochinsel';
            }
          });
        });
      });
      merged._noBarhockerMigV7 = true;
    }
    // Einmaliges Update: Schadstoffuntersuchung vor Rückbau in Risiken & Ablaufplan ergänzen
    if (!merged._schadstoffMigV8) {
      if (Array.isArray(merged.risks) && !merged.risks.some(r => r.id === 'r0')) {
        merged.risks.unshift(getDefaultRisks()[0]);
      }
      if (Array.isArray(merged.schedule) && !merged.schedule.some(t => t.id === 't0')) {
        const defT0 = { ...getDefaultSchedule()[0] };
        const firstStart = merged.schedule[0] && merged.schedule[0].start;
        if (firstStart) {
          const d = new Date(firstStart + 'T12:00:00Z');
          if (!Number.isNaN(d.getTime())) {
            d.setUTCDate(d.getUTCDate() - 14);
            defT0.start = d.toISOString().slice(0, 10);
          }
        }
        merged.schedule.unshift(defT0);
      }
      merged._schadstoffMigV8 = true;
    }
    // Einmaliges Update: Schadstoffuntersuchung als eigenes Gewerk (schadstoff) zuordnen
    if (!merged._schadstoffTradeMigV9) {
      if (Array.isArray(merged.risks)) {
        const r0 = merged.risks.find(r => r.id === 'r0');
        if (r0) r0.trade = 'schadstoff';
      }
      if (Array.isArray(merged.schedule)) {
        const t0 = merged.schedule.find(t => t.id === 't0');
        if (t0) t0.trade = 'schadstoff';
      }
      merged._schadstoffTradeMigV9 = true;
    }
    // Einmaliges Update: Gewerk Statik, Bauphysik & Lüftungskonzept (fachplanung) in Risiken & Ablaufplan ergänzen
    if (!merged._bauphysikStatikMigV10) {
      const defRisks = getDefaultRisks();
      if (Array.isArray(merged.risks)) {
        ['r_lueftung', 'r_statik'].forEach(rid => {
          if (!merged.risks.some(r => r.id === rid)) {
            const defR = defRisks.find(r => r.id === rid);
            if (defR) {
              const r0Idx = merged.risks.findIndex(r => r.id === 'r0');
              merged.risks.splice(r0Idx >= 0 ? r0Idx + 1 : 0, 0, { ...defR });
            }
          }
        });
      }
      if (Array.isArray(merged.schedule) && !merged.schedule.some(t => t.id === 't0b')) {
        const defT0b = { ...getDefaultSchedule().find(t => t.id === 't0b') };
        const t1 = merged.schedule.find(t => t.id === 't1') || merged.schedule[0];
        if (t1 && t1.start) {
          const d = new Date(t1.start + 'T12:00:00Z');
          if (!Number.isNaN(d.getTime())) {
            d.setUTCDate(d.getUTCDate() - 11);
            defT0b.start = d.toISOString().slice(0, 10);
          }
        }
        const t0Idx = merged.schedule.findIndex(t => t.id === 't0');
        merged.schedule.splice(t0Idx >= 0 ? t0Idx + 1 : 0, 0, defT0b);
      }
      merged._bauphysikStatikMigV10 = true;
    }
    // Einmaliges Update: Kellerdeckendämmungs-Risiko & präzisierte Gantt-Bezeichnungen ergänzen
    if (!merged._abdichtLueftKellerMigV11) {
      if (Array.isArray(merged.risks) && !merged.risks.some(r => r.id === 'r_kellerdecke')) {
        const defRk = getDefaultRisks().find(r => r.id === 'r_kellerdecke');
        if (defRk) merged.risks.push({ ...defRk });
      }
      if (Array.isArray(merged.schedule)) {
        const t9 = merged.schedule.find(t => t.id === 't9');
        if (t9 && t9.name === '9. Kellerdeckendämmung & Vorarbeiten (parallel in Eigenleistung)') {
          t9.name = '9. Kellerdeckendämmung (GEG, 10–12 cm WLG 032/035) & Vorarbeiten (parallel Eigenleistung)';
        }
        const t10 = merged.schedule.find(t => t.id === 't10');
        if (t10 && t10.name === '10. Abdichtung DIN 18534 & Fliesenarbeiten Bad EG + OG') {
          t10.name = '10. Verbundabdichtung DIN 18534 (Bad EG + Holzbalkendecke OG) & Fliesenarbeiten';
        }
      }
      merged._abdichtLueftKellerMigV11 = true;
    }
    // Einmaliges Update: Kaminofen aus allen Varianten entfernen & Bezeichnungen bereinigen
    if (!merged._noKaminofenMigV12) {
      ['kueche', 'bad_eg', 'bad_og'].forEach(rid => {
        (merged.variants[rid] || []).forEach(v => {
          v.objects = (v.objects || []).filter(o => o.type !== 'kaminofen');
          if (v.id === 'k_v1' || v.id === 'k_v7' || v.id === 'k_v8') {
            const defV = defVars.kueche.find(dv => dv.id === v.id);
            if (defV) {
              if (typeof v.name === 'string' && /kamin/i.test(v.name)) v.name = defV.name;
              if (Array.isArray(v.bullets) && v.bullets.some(b => /kamin/i.test(b))) v.bullets = [...defV.bullets];
            }
          }
        });
      });
      if (Array.isArray(merged.risks)) {
        const rl = merged.risks.find(r => r.id === 'r_lueftung');
        const defRl = getDefaultRisks().find(r => r.id === 'r_lueftung');
        if (rl && defRl && /kaminofen/i.test(rl.title || '')) {
          rl.title = defRl.title;
          rl.desc = defRl.desc;
        }
      }
      merged._noKaminofenMigV12 = true;
    }
    return merged;
  } catch (e) {
    console.warn('Fehler beim Laden aus localStorage, nutze Standard:', e);
    return def;
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    const el = document.getElementById('autosave-status');
    if (el) {
      const now = new Date();
      el.textContent = 'Lokal gespeichert • ' + now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    }
  } catch (e) {
    console.warn('localStorage speichern fehlgeschlagen:', e);
  }
}

// ==================== HELPERS & MODAL ====================
function escHTML(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtEUR(val) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(Math.round(Number(val) || 0));
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.opacity = '0'; }, 2400);
}

function openModal({ title, body, inputVal, okText, onConfirm }) {
  document.getElementById('modal-title').textContent = title || 'Hinweis';
  document.getElementById('modal-body').textContent = body || '';
  const inp = document.getElementById('modal-input');
  if (inputVal !== undefined) {
    inp.value = inputVal;
    inp.classList.remove('hidden');
  } else {
    inp.classList.add('hidden');
  }
  document.getElementById('modal-ok').textContent = okText || 'OK';
  modalConfirmCb = onConfirm || null;
  document.getElementById('modal-backdrop').classList.remove('hidden');
  if (inputVal !== undefined) setTimeout(() => inp.focus(), 50);
}

function closeModal() {
  document.getElementById('modal-backdrop').classList.add('hidden');
  modalConfirmCb = null;
}

function confirmModal() {
  const inp = document.getElementById('modal-input');
  const val = !inp.classList.contains('hidden') ? inp.value : undefined;
  const cb = modalConfirmCb;
  closeModal();
  if (typeof cb === 'function') cb(val);
}

function getActiveVariant(roomId) {
  const rid = roomId || state.activeRoom;
  const list = state.variants[rid] || [];
  const activeId = state.activeVariantId[rid];
  return list.find(v => v.id === activeId) || list[0];
}

function getTradeDef(id) {
  return TRADE_DEFINITIONS.find(t => t.id === id) || TRADE_DEFINITIONS[0];
}

