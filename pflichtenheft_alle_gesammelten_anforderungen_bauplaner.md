# Pflichtenheft: BauPlaner • Sanierung / Altersgerechter Umbau

Dieses Dokument bündelt **alle fachlichen Anforderungen, Design-Details und Fehlerbehebungen**, die im Verlauf des Projekts entstanden sind. Es dient als Checkliste, um ausgehend von einer stabilen älteren Basisversion sauber und ohne Regressionen weiterzuentwickeln.

---

## 1. Rahmenbedingungen, Architektur & Speicherung
- [ ] **Projektkontext:** Sanierung / altersgerechter Umbau (z. B. Standort Pfarrkirchen, geplanter Zeitraum Frühjahr 2027).
- [ ] **Technologie:** Lauffähig ohne Build-Zwang (HTML/CSS/JS, Tailwind CSS, Three.js) – in VS Code optional sauber in Module aufteilbar (`data.js`, `plan2d.js`, `view3d.js`, `costs.js`, `gantt.js`).
- [ ] **Automatisches lokales Speichern (`localStorage`):** Sofortiges Speichern bei jeder Änderung mit Uhrzeit-Status im Header.
- [ ] **iPad-Sicherung & Wiederherstellung:** Export/Import des kompletten Projektstands als `.json`-Datei (**💾 iPad Sichern** / **📂 Laden**) + Reset auf Werkseinstellungen mit Bestätigungs-Modal.
- [ ] **3 feste Räume mit korrekten Maßen & Baukonstruktionen:**
  1. **Wohnküche & Nebenraum EG (40 m²):** 400 × 1000 cm, Trennwand bei `y = 550 cm` (optionaler 2,80 m Wanddurchbruch), neuer Bodenaufbau nach Stand der Technik (DIN 18533 / GEG). 5 Fenster (1× Nord, 3× Ost, 1× Süd), 1 Tür (West, `y: 400–490 cm`).
  2. **Bad EG (8,2 m²):** 270 × 310 cm, Betonplatte über Keller, Kaminblock unten rechts (`x: 225–270, y: 265–310`), 1 Nordfenster, 1 Südtür (`x: 30–115 cm`).
  3. **Bad OG (4,7 m²):** 180 × 260 cm, Holzbalkendecke, 1 Westfenster (`y: 50–140 cm`), 1 Osttür (`y: 105–185 cm`).

---

## 2. Tab 1: 2D-Grundriss & Raumvarianten
- [ ] **Interaktiver 2D-Canvas (Maus & Touch):** Objekte verschieben (Raster-Snap), am Eckgriff skalieren, drehen (Button & Taste `R`), duplizieren und löschen.
- [ ] **Ebenen-Steuerung:**
  - Architektur & Wände (inkl. Bemaßung, Fenster, Türschwenkbereiche, HEB-Stahlträger, Kamin)
  - Küche & Möbel
  - Sanitär & Leitungen (KW DN 15, WW DN 15, Abwasser DN 50/100)
  - Elektro & Geräte-Anschlüsse (400V, 16A, Schaltleitung, Cat7/LAN)
  - Schutzbereiche im Bad nach VDE 0100-701 (Zone 1 & 2)
  - Fußbodenheizung (Heizkreise)
- [ ] **TGA-Planlegende** unter dem Grundriss.
- [ ] **Varianten-Verwaltung:** Auswählen, duplizieren, umbenennen, löschen + Toggle für **Wanddurchbruch (2,80 m)** in der Wohnküche EG.
- [ ] **Planerisch geprüfte Varianten (altersgerecht / DIN 18040):**
  - **Keine Planungsfehler:** Keine Möbel/Kaminöfen in Türschwenkbereichen, keine Hochschränke oder Duschen vor Fenstern, Durchgänge ≥ 120 cm (bzw. 150 cm Wendekreis in Rollstuhl-Varianten).
  - **Wohnküche EG (8 Varianten, V1–V8):** Insel-Wohnküche, L-Küche mit **L-Eckbank**, Wohnküche mit ebenerdiger Hauswirtschaft (WM/TR), U-Küche mit Halbinsel & **L-Eckbank**, rollstuhlgerechter Zweizeiler (DIN 18040), getrennte Räume **ohne Wanddurchbruch** + **L-Eckbank**, große Kochinsel + Kamin-Lounge, Kochinsel + große **L-Eckbank** & Kamin-Stube.
  - **Bad EG (6 Varianten, V1–V6):** Walk-In + halbhohe Wand, Altersgerecht Plus (Dusch-WC & Hochschrank), Doppelwaschtisch, Vollbad (Badewanne + Walk-In kollisionsfrei), rollstuhlgerecht nach DIN 18040 (150 cm Wendekreis), Bad mit Waschturm.
  - **Bad OG (6 Varianten, V1–V6):** Kompakt-Eckdusche, breite Walk-In Süd (fensterschonend), Walk-In mit weißer Trennwand & ESG-Glas, Komfort mit Dusch-WC & Wäscheschrank, Funktionsbad mit Waschturm, Gäste-/Komfortbad mit Eichen-Sitzbank unterm Fenster.
- [ ] **Planungs-Steckbrief (Stichpunkte):** Zu jeder Variante ein kurzer 3-Punkte-Steckbrief, der die planerischen und altersgerechten Vorteile erklärt (angezeigt in Tab 1 und Tab 2).

---

## 3. Tab 2: 3D-Ansicht (Three.js – hohe Detailtreue)
- [ ] **Kamera & Bedienung:** Frei drehbar & zoombar (Maus + Touch/Pinch), feste Presets (*Isometrie*, *Andere Seite*, *Raumperspektive*, *Vogelperspektive*, *Ost-Fenster*).
- [ ] **Flackerfreie Darstellung (kein Z-Fighting):** Saubere vertikale Trennung von Bodenplatte, Bodenbelag und Teppich, `near >= 0.2`, `depthWrite: false` für Glas, optimierte Schatten-Parameter (`shadow.normalBias`, `PCFSoftShadowMap`, 2K-Shadowmap).
- [ ] **Licht- & Stil-Modi:**
  - **Tag- & Nacht-Ansicht (`☀️ Tag` / `🌙 Nacht`):** Tageslicht vs. Abendstimmung mit warmen Pendel-/Deckenleuchten, LED-Unterbaulicht, hinterleuchteten Badspiegeln, Tischleuchte und Kaminofen-Gluteffekt.
  - **Material-Stile:** *„Minimalistisch Weiß“* vs. *„Warm mit Eiche“* (Holzoptik) mit detaillierten Texturen (Eichenparkett mit Dielenstößen, 60×60-Fliesen, Kalkputz, Webstoff).
- [ ] **Architektur-Details:**
  - **Echte durchbrochene Fenster- & Türöffnungen** in allen Wänden (Rahmen, Mittelpfosten, Fensterbank, Griff, transparentes Glas; Türen mit Zarge & angelehntem Blatt).
  - **Automatisches Cutaway der Vorderwände beim Drehen:** Küche lässt sich auch von der anderen Seite (Ostfenster-Seite) offen einsehen + Checkbox **„Alle 4 Wände zeigen“**.
  - **HEB-Doppel-T-Stahlträger** am Wanddurchbruch (mit Wandpfeilern) bzw. geschlossene Trennwand mit Türzarge, wenn Durchbruch deaktiviert ist.
  - Umlaufende Sockelleisten und Kaminblock im Bad EG.
- [ ] **Zwingende Einzel-Wünsche (oft von Regressionen betroffen!):**
  - [ ] **Bad EG & Bad OG – Duschwand:** Halbhohe Duschwand inkl. oberer Ablage in **reinem Weiß (`#ffffff`)** (auch im Holzoptik-Modus) + ESG-Glasaufsatz.
  - [ ] **Bad EG & Bad OG – WC-Vorwandkasten („Klokasten“):** Ebenfalls in **reinem Weiß (`#ffffff`)** inkl. Ablage und 2-Tasten-Drückerplatte.
  - [ ] **Wohnküche – KEIN Fernseher:** Lowboard / Sideboard ohne TV (z. B. Vase, Bücher, Tischleuchte).
  - [ ] **Holzoptik („Warm mit Eiche“) – Holztisch:** Großer Esstisch (und Couchtisch) mit **massiven Eichenholz-Beinen** (und Holz-Zarge) statt schwarzer Metallbeine.
  - [ ] **Eckbänke:** Gepolsterte L-Eckbänke mit automatisch zur Wand ausgerichteter Rückenlehne; Stühle am Esstisch dürfen nicht in die Eckbank ragen.
  - [ ] **Hoher Objekt-Detailgrad:** Küchenzeile mit Sockel, Schrankfugen, Griffen, Spüle & Schwanenhals-Armatur, fensterschonenden Oberschränken, Induktionskochfeld mit Muldenlüfter, Barhockern, Backofen; Sofa mit Kissen & Webteppich; Kaminofen mit Funkenschutzplatte & Brennholz; Walk-In-Dusche mit Regendusche, Duschrinne & beleuchteter Nische; hohl ausgearbeitete Badewanne; schwebender Waschtisch mit LED-Spiegel; Sprossen-Handtuchheizkörper mit Handtuch.

---

## 4. Tab 3: Live-Kostenschätzung & Drucken / PDF
- [ ] **Reine Renovierungs- & Ausbau-Kalkulation:**
  - **Ausgeschlossen aus den Kosten (bleiben aber in 2D/3D):** Alle losen Möbel (*Sofa, Esstisch, Eckbank, Couchtisch, Lowboard, Bad-Sitzbank*), **Kaminofen** sowie **Pendelleuchten, Bad-Accessoires, Föhn etc.**
  - Klare Elektro-Bezeichnungen (z. B. *„Doppelsteckdose Waschtisch“*).
- [ ] **6 Gewerke:** Rohbau/Abbruch/Estrich, Sanitär/Heizung/FBH, Elektro, Putz/Trockenbau/Maler (inkl. WC-/Dusch-Vorwände mit UA-Profilen & OSB-Verstärkungen), Fliesen/Abdichtung (DIN 18534), Küche/Böden/Türen (Schreiner).
- [ ] **Volle Bearbeitbarkeit:** Jede Position einzeln an-/abwählbar, Text & Betrag direkt editierbar, eigene Positionen hinzufügbar, Reset auf Standardpreise.
- [ ] **Steuerung:** Eigenleistungs-Anteil (Lohn %) je Gewerk, Brutto/Netto (19%), Altbau-Puffer (0–25%) *oder* Kopplung an gewichteten Risikopuffer (Tab 5), Optionen für Nebenraum-Boden (18 m²) & neuen Zählerschrank (+4.800 €).
- [ ] **Funktionierendes Drucken / PDF & CSV-Export:**
  - Dedizierte, aufgeräumte Druckvorschau ohne abgeschnittene `<input>`-Felder (inkl. Projektkopf, aktiver Varianten, KPIs und aktiver Positionen).
  - Drucken per eigenem Fenster / `window.print()` **plus** Fallback **„Druckdatei (.html) laden“** (wichtig für iPad & eingebettete Browser-Vorschauen).

---

## 5. Tab 4: Handwerker & Anfragen
- [ ] Absenderdaten des Bauherrn (Name, Ort, Telefon, Zeitraum).
- [ ] Vorgefertigte, kopierbare Angebots-Anfragetexte je Gewerk, die automatisch die aktiven Kostenpositionen & fachlichen Schnittstellenhinweise übernehmen.
- [ ] Angebots-Erfassung & -Vergleich je Gewerk (Firma, Betrag, Notiz, Status *offen / beauftragt / abgelehnt*) inkl. Abweichung zum Planbudget.

---

## 6. Tab 5: Risiken, Ausführung & Baumängel
- [ ] Risikomatrix je Gewerk mit Eintrittswahrscheinlichkeit (%), Kosten bei Eintritt, gewichtetem Erwartungswert, Status (*offen / geklärt*) und eigenen Risiken.
- [ ] Option: Gewichteten Risikopuffer automatisch als Puffer in Tab 3 übernehmen.
- [ ] Abhakbare Qualitäts- & Ausführungs-Checklisten sowie typische Baumängel/Abnahmefallen je Gewerk.

---

## 7. Tab 6: Kostennachverfolgung
- [ ] KPI-Übersicht (Planbudget inkl. Puffer, bereits bezahlt, offen, beauftragt, Restbudget).
- [ ] Visueller Soll-Ist-Balken pro Gewerk (Warnfarbe bei Überschreitung).
- [ ] Erfassung von Rechnungen, Abschlägen & Materialkäufen inkl. Filter (Gewerk/Status), Status-Wechsel und CSV-Export.

---

## 8. Tab 7: Ablaufplan / Interaktives Gantt-Chart
- [ ] Realistischer Standard-Bauzeitenplan (14 Phasen ab Frühjahr 2027, inkl. 21 Tage Estrich-Trocknung & paralleler Eigenleistungsphasen).
- [ ] Globales Baubeginn-Datum verschiebt den gesamten Ablaufplan synchron.
- [ ] **Direkte Interaktion im Gantt-Chart (Maus & Touch):**
  - Balken ziehen → Startdatum verschieben
  - Linken/rechten Rand ziehen → Dauer verlängern/verkürzen
  - Griff `⠿` ziehen → Reihenfolge der Phasen ändern
- [ ] Bearbeitbare Phasen-Tabelle, neue Phasen anlegen, CSV-Export und Reset auf Standard-Ablauf.

---

## 9. Anti-Regressions-Regeln für VS Code (Lessons Learned)
1. **Keine literalen `</head>`- oder `</body>`-Tags in JavaScript-Strings** (z. B. beim HTML-Druckexport) – immer aufteilen wie `'<' + '/body>'`, sonst brechen HTML-Parser oder Live-Reload-Skripte den `<script>`-Block ab.
2. **Code in VS Code aufteilen:** Statt einer 1.600-Zeilen-Monolithdatei am besten in `index.html` + separate Dateien (`js/data.js`, `js/plan2d.js`, `js/view3d.js`, `js/costs.js`, `js/gantt.js`) splitten – dann zerstört eine 3D-Änderung nie wieder den 2D-Editor oder die Druckfunktion.
3. **Git-Commits nach jedem abgehakten Abschnitt:** Zuerst die stabile alte Basisversion committen, dann Abschnitt für Abschnitt aus diesem Pflichtenheft abarbeiten und nach jedem erfolgreichen Test im Browser committen.