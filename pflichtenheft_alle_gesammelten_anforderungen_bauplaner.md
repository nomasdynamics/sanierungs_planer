# Pflichtenheft: BauPlaner • Sanierung / Altersgerechter Umbau

Dieses Dokument bündelt **alle fachlichen Anforderungen, Design-Details und Fehlerbehebungen**, die im Verlauf des Projekts entstanden sind. Es dient als Checkliste, um ausgehend von einer stabilen älteren Basisversion sauber und ohne Regressionen weiterzuentwickeln.

---

## 1. Rahmenbedingungen, Architektur & Speicherung
- [x] **Projektkontext:** Sanierung / altersgerechter Umbau (z. B. Standort Pfarrkirchen, geplanter Zeitraum Frühjahr 2027).
- [x] **Technologie:** Lauffähig ohne Build-Zwang (HTML/CSS/JS, Tailwind CSS, Three.js) – in VS Code optional sauber in Module aufteilbar (`data.js`, `plan2d.js`, `view3d.js`, `costs.js`, `gantt.js`).
- [x] **Automatisches lokales Speichern (`localStorage`):** Sofortiges Speichern bei jeder Änderung mit Uhrzeit-Status im Header.
- [x] **iPad-Sicherung & Wiederherstellung:** Export/Import des kompletten Projektstands als `.json`-Datei (**💾 iPad Sichern** / **📂 Laden**) + Reset auf Werkseinstellungen mit Bestätigungs-Modal.
- [x] **Deutsches Recht (Impressum, Datenschutz & Offline-Self-Hosting):** 100 % frei von externen Drittanbieter-Abrufen – Google Fonts entfernt (lokale Systemschriften) und **Tailwind CSS** (`vendor/tailwindcss.js`) sowie **Three.js** (`vendor/three.min.js`) lokal im Projekt eingebunden (vollständig offline-fähig); dezente, ständig erreichbare Fußzeile (ohne Scrollen auf iPad Air 13") mit Modal für **Impressum (§ 5 DDG)** (inkl. Betreiber-Platzhalter & MIT-Lizenzhinweisen), **Datenschutzerklärung (DSGVO & § 25 Abs. 2 Nr. 2 TDDDG)** (inkl. `localStorage`-Löschbutton & BayLDA-Hinweis) sowie **Haftungsausschluss & Fachhinweisen**.
- [x] **iPad Air 13" Viewport- & Touch-Bedienbarkeit (kein Scrollen):** Kompaktes `100dvh`-Layout für Tab 1 & 2, Apple-Web-App-Meta-Tags + Safe-Area-Support, größere Touch-Slider-Regler (`24 px`) & Touch-Trefferzonen (2D-Griffe, Fenster/Türen, Gantt-Ränder), Live-Koordinaten-HUD beim Ziehen, 25-stufiges **↶ Rückgängig** im 2D-Editor, numerische iPad-Tastatur (`inputmode="numeric"`), `−1h`/`+1h`-Tippbuttons im Tagesverlauf sowie **2-Finger-Zoom & -Verschieben (Pan)** + **Doppeltipp-Zentrieren** in der 3D-Ansicht.
- [x] **3 feste Räume mit korrekten Maßen & Baukonstruktionen:**
  1. **Wohnküche & Nebenraum EG (40 m²):** 400 × 1000 cm, Trennwand bei `y = 550 cm` (optionaler 2,80 m Wanddurchbruch), neuer Bodenaufbau nach Stand der Technik (DIN 18533 / GEG). 5 Fenster (1× Nord, 3× Ost, 1× Süd), 1 Tür (West, `y: 400–490 cm`).
  2. **Bad EG (8,2 m²):** 270 × 310 cm, Betonplatte über Keller, Kaminblock unten rechts (`x: 225–270, y: 265–310`), 1 Nordfenster, 1 Südtür (`x: 30–115 cm`).
  3. **Bad OG (4,7 m²):** 180 × 260 cm, Holzbalkendecke, 1 Nordfenster links (`y: 50–140 cm`), 1 Südtür rechts (`y: 105–185 cm`).

---

## 2. Tab 1: 2D-Grundriss & Raumvarianten
- [x] **Interaktiver 2D-Canvas (Maus & Touch):** Objekte verschieben (Raster-Snap), am Eckgriff skalieren, drehen (Button & Taste `R`), duplizieren und löschen.
- [x] **Editierbare Raum-Außenmaße, Fenster & Türen (inkl. Maße im 2D-Plan):** Breite/Tiefe (cm) & Trennwand-Position pro Raum direkt editierbar (inkl. automatischer m²-Berechnung, `localStorage`/iPad-Backup & Reset); Fenster und Türen im 2D-Grundriss direkt anklickbar, entlang der Wand verschiebbar, an beiden Endgriffen skalierbar sowie im Seitenpanel mit Wand, Abstand ab Ecke (cm), Breite (cm), `+ Fenster`/`+ Tür` und Maßketten (F/T + Abstände) bearbeitbar – live synchronisiert mit der 3D-Ansicht. **Ohne Wanddurchbruch** ist zudem die **innere Trennwand-Tür** (`IT`, Standard 90 cm) entlang der Trennwand per Drag/Touch sowie numerisch (Position & Breite) verschieb- und skalierbar und wird live in 2D und 3D übernommen.
- [x] **Ebenen-Steuerung:**
  - Architektur & Wände (inkl. Bemaßung, Fenster, Türschwenkbereiche, HEB-Stahlträger, Kamin)
  - Küche & Möbel
  - Sanitär & Leitungen (KW DN 15, WW DN 15, Abwasser DN 50/100)
  - Elektro & Geräte-Anschlüsse (400V, 16A, Schaltleitung – **kein LAN/Cat7**)
  - Schutzbereiche im Bad nach VDE 0100-701 (Zone 1 & 2)
  - Fußbodenheizung (Heizkreise)
- [x] **TGA-Planlegende** unter dem Grundriss.
- [x] **Varianten-Verwaltung:** Auswählen, duplizieren, umbenennen, löschen + Toggle für **Wanddurchbruch (2,80 m)** in der Wohnküche EG.
- [x] **Planerisch geprüfte Varianten (altersgerecht / DIN 18040):**
  - **Keine Planungsfehler:** Keine Möbel/Kaminöfen in Türschwenkbereichen, keine Hochschränke oder Duschen vor Fenstern, Durchgänge ≥ 120 cm (bzw. 150 cm Wendekreis in Rollstuhl-Varianten).
  - **Wohnküche EG (3 Varianten, V1–V3):** V1 Offene Insel-Wohnküche (2,00 m Kochinsel), V2 Offene **L-Küche ohne Hochschrank** mit durchgängiger **L-förmiger Arbeitsplatte** (Spüle Nord + Kochfeld West) & **L-Eckbank** (> 150 cm Bewegungsfläche), V3 Getrennte Räume **ohne Wanddurchbruch** + **L-Eckbank** & Hauswirtschaft (**ohne Kaminofen** und **ohne Barhocker** in allen Varianten).
  - **Bad EG (3 Varianten, V1–V3 – alle ohne Badewanne):** V1 Komfort-Walk-In + weiße halbhohe Duschmauer (ohne Glas) parallel zum Nordfenster + Dusch-WC + Waschturm + Stauraum, V2 Großzügiger 135 cm Doppelwaschtisch + Walk-In + weiße halbhohe Duschmauer (ohne Glas) + Waschturm, V3 Rollstuhlgerecht nach DIN 18040 (150 cm Wendekreis) + Waschturm.
  - [x] **Bad EG – Waschmaschinen (Waschturm):** Waschmaschine + Trockner übereinander als Waschturm (65 × 65 cm, inkl. 2×16A-Anschluss und detaillierter 2D-/3D-Darstellung beider Geräte) in **allen 3 Bad-EG-Varianten (V1–V3)** sowie im Objekt-Katalog; **keine Variante in Bad EG oder Bad OG hat eine Badewanne**.
  - [x] **Bad OG (3 Varianten, V1–V3 – feste Grundanordnung, alle ohne Badewanne):** Fenster bleibt links (= **Norden**), in **jeder** Variante sitzt das **Geberit Wand-WC / Dusch-WC an der oberen Wand (rechts vom Fenster)** und der **Waschtisch direkt gegenüber an der unteren Wand**. **1 Variante mit Dusche** (V1 Walk-In 85×85 + weiße halbhohe Duschmauer **ohne Glasaufsatz**) und **2 Varianten ohne Dusche** (V2 Komfort-Dusch-WC + 110 cm Waschtisch + Sitzbank, V3 Waschturm WM/Trockner + 100 cm Waschtisch).
- [x] **Planungs-Steckbrief (Stichpunkte):** Zu jeder Variante ein kurzer 3-Punkte-Steckbrief, der die planerischen und altersgerechten Vorteile erklärt (angezeigt in Tab 1 und Tab 2).

---

## 3. Tab 2: 3D-Ansicht (Three.js – hohe Detailtreue)
- [x] **Kamera & Bedienung:** Frei drehbar & zoombar (Maus + Touch/Pinch/2-Finger-Pan), raum- und variantenabhängige Alltags-Kamerablicke (**Wohnküche:** 🚪 Blick von der Tür herein, ☕ Am Esstisch / auf der Eckbank, 🍳 Beim Kochen an der Zeile; **Bäder:** 🚪 Blick von der Tür herein, 🚿 Blick in die Dusche & 🚿 Blick aus der Dusche nur bei Varianten mit Dusche, 🚽 Blick vom Klo, 🪞 Blick vom Waschbecken), Ego-Perspektiven-Ausblendung direkt überlappender Avatare sowie **Übersicht** & **Vogelperspektive**.
- [x] **Realistische animierte Avatare (mit Option zum Ausschalten):** Sauber proportionierte, nahtlose 3D-Personen (`LatheGeometry`-Körper/Kopf/Gliedmaßen mit nahtloser Schulterbrücke, auf den Torso gemappte Stoff-/Strick-/Schürzen-Texturen statt klobiger Kästen, stilvolle 3D-Augen mit Lichtreflex & Blinzeln, 3D-Augenbrauen, Nase, Ohren, sanftes Lächeln, eng anliegende Frisuren Bob/Dutt/Kurzhaar, abgerundete Hände/Schuhe sowie ein **klassischer 3D-Schnauzer** beim Herrn am Esstisch/auf der Eckbank) bei typischen Alltagstätigkeiten (Wohnküche: Kochen mit Kochschürze, Topf mit Griffen, Holzlöffel & Dampf; Kaffee mit Porzellantasse/Henkel & Untertasse; Lesen mit aufgeschlagenem Buch auf dem Sofa; Bad EG & OG: Frischmachen am Waschtisch, Wäsche mit gefaltetem Handtuch & Wäschekorb am Waschturm sowie animierter Regendusch-Strahl) – **standardmäßig deaktiviert**, jederzeit über Checkbox **👤 Avatare** ein- und ausschaltbar.
- [x] **Flackerfreie Darstellung (kein Z-Fighting):** Saubere vertikale Trennung von Bodenplatte, Bodenbelag und Teppich, `near >= 0.2`, `depthWrite: false` für Glas, optimierte Schatten-Parameter (`shadow.normalBias`, `PCFSoftShadowMap`, 2K-Shadowmap).
- [x] **Licht- & Stil-Modi:**
  - **Tagesverlauf- & Sonnenstands-Simulation (`☀️ Tag` / `🌙 Nacht` + Uhrzeit-Slider 0–24 Uhr + `▶ Tagesverlauf` + Jahreszeit):** Astronomisch korrekter Sonnenverlauf für Pfarrkirchen (48,4° N) mit automatischem Ein-/Ausblenden der warmen Innenbeleuchtung (Pendel-/Deckenleuchten, LED-Unterbaulicht, Badspiegel, Tischleuchte, Duschnische, Kaminofen-Gluteffekt) und mittelhellem Blau-Grau (`#9fb2c7`) als Tag-Hintergrund.
    - **Exakte Himmelsrichtungen (inkl. 3D-Kompassmarkierungen N/O/S/W & HUD):**
      - **Wohnküche EG:** Oberes Fenster = **Süden**, 3 Seitenfenster rechts = **Westen**, unteres Fenster = **Norden**, Türseite links = **Osten**.
      - **Bad EG:** Oberes Fenster = **Norden**, rechts = **Osten**, unten = **Süden**, links = **Westen**.
      - **Bad OG:** Linkes Fenster = **Norden**, oben (WC) = **Osten**, unten (Waschtisch) = **Westen**, rechts (Tür) = **Süden**.
    - **Physikalisch korrekter Lichteinfall (nur durch Fenster, nicht durch Decke/Wände – auch in den kompakten Bädern):** Unsichtbare, aber 100 % schattenwerfende Geschossdecke (fugenlos in Wandkronen greifend mit Überstand), Schatten-Proxys für ausgeblendete Cutaway-Wände & Innentüren, ein aus der 3D-Raumdiagonale zentriert auf halbe Raumhöhe berechnetes Shadow-Frustum (`dir.target` bei `y = rh/2`, damit die Decke in Bad EG & Bad OG zu keiner Tages-/Jahreszeit abgeschnitten wird) sowie Verzicht auf unbeschattetes Decken-Fülllicht stellen sicher, dass direktes Sonnenlicht und indirektes Himmelslicht ausschließlich durch die realen Fensteröffnungen einfallen (inkl. Fensterkreuz-Schatten) – bei gleichzeitig freiem Einblick von oben.
  - **Material-Stile:** *„Minimalistisch Weiß“*, *„Warm mit Eiche“* (Holzoptik) und *„Modern Schwarz“* (mattschwarze Möbel, Küchenfronten, Arbeitsplatten, Esstisch/Couchtisch, Waschtisch-Unterschrank, Türen & anthrazitfarbene Polster mit Chromgriffen und hellem Kontrastteppich; Duschwand & WC-Vorwandkasten bleiben streng reinweiß `#ffffff`) mit detaillierten Texturen (Eichenparkett mit Dielenstößen, 60×60-Fliesen, Kalkputz, Webstoff).
- [x] **Architektur-Details:**
  - **Echte durchbrochene Fenster- & Türöffnungen** in allen Wänden (Rahmen, Mittelpfosten, Fensterbank, Griff, transparentes Glas; Türen mit Zarge & angelehntem Blatt).
  - **Automatisches Cutaway der Vorderwände beim Drehen:** Küche lässt sich auch von der anderen Seite (Ostfenster-Seite) offen einsehen + Checkbox **„Alle 4 Wände zeigen“**.
  - **HEB-Doppel-T-Stahlträger** am Wanddurchbruch (mit Wandpfeilern) bzw. geschlossene Trennwand mit Türzarge, wenn Durchbruch deaktiviert ist.
  - Umlaufende Sockelleisten und Kaminblock im Bad EG.
- [x] **Zwingende Einzel-Wünsche (oft von Regressionen betroffen!):**
  - [x] **Bad EG & Bad OG – Duschmauer (ohne Glas), bündige Abdeckplatten & keine Badewanne:** Halbhohe Duschmauer (1,28 m, **ohne Glasaufsatz**) und WC-Vorwandkasten immer mit **reinweißem Korpus (`#ffffff`)**. Im Modus **„Warm mit Eiche“** sitzen **bündige Abdeckplatten** (0 mm Überstand, in Eiche) auf Duschmauer und WC-Vorwandkasten; in **„Minimalistisch Weiß“** und **„Modern Schwarz“** entfallen die Abdeckplatten komplett (glatter, monolithischer weißer Abschluss). Im **Bad EG (UG)** verläuft die Duschmauer – falls vorhanden – zwingend **parallel zum Nordfenster (West–Ost)** und trennt die Dusche vom WC ab. Keine Bad-Variante enthält eine Badewanne.
  - [x] **Bad EG & Bad OG – Geberit Wand-WC & Vorwandkasten („Klokasten“):** Realistisches Geberit-Design – reinweißer Duofix-Vorwandkasten (`#ffffff`, in „Warm mit Eiche“ mit bündiger Abdeckplatte, in Weiß/Schwarz ohne Abdeckplatte), **Geberit Sigma20** 2-Tasten-Drückerplatte (2 runde Tasten mit Chromringen), schwebende geschlossene D-Form-Keramik mit glänzendem Sanitärporzellan, Slim-WC-Sitz & SoftClose-Deckel inkl. Chrom-Scharnieren (beim Dusch-WC zusätzlich Geberit-AquaClean-Chromleiste, Drehregler & Orientierungslicht).
  - [x] **Wohnküche – KEIN Fernseher:** Lowboard / Sideboard ohne TV (z. B. Vase, Bücher, Tischleuchte).
  - [x] **Wohnküche – KEINE Barhocker & KEIN Kaminofen:** Küchen- und Halbinseln komplett ohne Barhocker; kein Kaminofen in keiner Variante und nicht im Katalog.
  - [x] **Holzoptik („Warm mit Eiche“) – Holztisch:** Großer Esstisch (und Couchtisch) mit **massiven Eichenholz-Beinen** (und Holz-Zarge) statt schwarzer Metallbeine.
  - [x] **Eckbänke:** Gepolsterte L-Eckbänke mit automatisch zur Wand ausgerichteter Rückenlehne; Stühle am Esstisch dürfen nicht in die Eckbank ragen.
  - [x] **Hoher Objekt-Detailgrad:** Küchenzeile mit Sockel, Schrankfugen, Griffen, Spüle & Schwanenhals-Armatur, fensterschonenden Oberschränken, Induktionskochfeld mit Muldenlüfter (ohne Barhocker), Backofen; Sofa mit Kissen & Webteppich; Kaminofen mit Funkenschutzplatte & Brennholz; Walk-In-Dusche mit Regendusche, Duschrinne & beleuchteter Nische; hohl ausgearbeitete Badewanne; schwebender Waschtisch mit LED-Spiegel; Sprossen-Handtuchheizkörper mit Handtuch.

---

## 4. Tab 3: Live-Kostenschätzung & Drucken / PDF
- [x] **Reine Renovierungs- & Ausbau-Kalkulation:**
  - **Ausgeschlossen aus den Kosten (bleiben aber in 2D/3D):** Alle losen Möbel (*Sofa, Esstisch, Eckbank, Couchtisch, Lowboard, Bad-Sitzbank*), **Kaminofen** sowie **Pendelleuchten, Bad-Accessoires, Föhn etc.**
  - Klare Elektro-Bezeichnungen (z. B. *„Doppelsteckdose Waschtisch“*).
- [x] **8 Gewerke:** **Schadstoffuntersuchung (Gutachter / Labor)** (vor dem Rückbau nach TRGS 519 / GefStoffV), **Statik, Bauphysik & Lüftungskonzept (Fachplanung)** (Wanddurchbruch/HEB-Träger, Kernbohrungen, Holzbalkendecke OG, GEG/Wärmebrücken, DIN 1946-6 für alle 3 Räume), Rohbau/Abbruch/Estrich, Sanitär/Heizung/FBH/**Lüftung** (**kontrollierte Belüftung in allen 3 Räumen**: feuchtegesteuerte Bad-Abluft EG & OG + Wohnküchen-Lüftung/WRG/Nachströmung nach DIN 1946-6), Elektro (inkl. Unterdruckwächter/Fensterkontakt bei Kaminofen), Putz/Trockenbau/**Dämmung**/Maler (inkl. WC-/Dusch-Vorwände mit UA-Profilen, OSB-Verstärkungen, feuchtevariabler Dampfbremse Bad OG & **GEG-konformer Kellerdeckendämmung 10–12 cm**), Fliesen/**Abdichtung** (separat ausgewiesene **Verbundabdichtung nach DIN 18534 W0-I bis W3-I** inkl. Dichtbändern, Rohrmanschetten, Duschrinne-Werksmanschette & bahnenförmiger AIV-B-Abdichtung/Entkopplung auf der Holzbalkendecke im Bad OG), Küche/Böden/Türen (Schreiner).
- [x] **Volle Bearbeitbarkeit:** Jede Position einzeln an-/abwählbar, Text & Betrag direkt editierbar, eigene Positionen hinzufügbar, Reset auf Standardpreise.
- [x] **Steuerung:** Eigenleistungs-Anteil (Lohn %) je Gewerk, Brutto/Netto (19%), Altbau-Puffer (0–25%) *oder* Kopplung an gewichteten Risikopuffer (Tab 5), Optionen für Nebenraum-Boden (18 m²) & neuen Zählerschrank (+4.800 €).
- [x] **Funktionierendes Drucken / PDF & CSV-Export:**
  - Dedizierte, aufgeräumte Druckvorschau ohne abgeschnittene `<input>`-Felder (inkl. Projektkopf, aktiver Varianten, KPIs und aktiver Positionen).
  - Drucken per eigenem Fenster / `window.print()` **plus** Fallback **„Druckdatei (.html) laden“** (wichtig für iPad & eingebettete Browser-Vorschauen).

---

## 5. Tab 4: Handwerker & Anfragen
- [x] Absenderdaten des Bauherrn (Name, Ort, Telefon, Zeitraum).
- [x] **Regionales Handwerker- & Anbieter-Verzeichnis (Raum Pfarrkirchen / Rottal-Inn – alle 8 Gewerke):** 39 verifizierte Fachbetriebe, Ingenieurbüros, Energieberater, Gutachter & Labore für alle 8 Gewerke (`Schadstoffgutachter`, `Statik / Bauphysik`, `Rohbau/Estrich`, `Sanitär/Lüftung`, `Elektro`, `Putz/Trockenbau`, `Fliesenleger`, `Küche/Schreiner`) mit Adresse, Direkt-Anruf (`tel:`), E-Mail-Anfrage (`mailto:` inkl. vorbefülltem Anfragetext), Website-Link, 1-Klick-Übernahme ins Angebotsformular (`+ Ins Angebot`) sowie lokalen eigenen Kontakten (`+ Eigener Kontakt`, Ausblenden & Wiederherstellen).
- [x] Vorgefertigte, kopierbare Angebots-Anfragetexte je Gewerk, die automatisch die aktiven Kostenpositionen übernehmen (ohne separaten Abschnitt „Wichtiger Hinweis“).
- [x] Angebots-Erfassung & -Vergleich je Gewerk (Firma, Betrag, Notiz, Status *offen / beauftragt / abgelehnt*) inkl. Abweichung zum Planbudget.

---

## 6. Tab 5: Risiken, Ausführung & Baumängel
- [x] Risikomatrix je Gewerk mit Eintrittswahrscheinlichkeit (%), Kosten bei Eintritt, gewichtetem Erwartungswert, Status (*offen / geklärt*) und eigenen Risiken.
- [x] Option: Gewichteten Risikopuffer automatisch als Puffer in Tab 3 übernehmen.
- [x] Abhakbare Qualitäts- & Ausführungs-Checklisten sowie typische Baumängel/Abnahmefallen je Gewerk.

---

## 7. Tab 6: Kostennachverfolgung
- [x] KPI-Übersicht (Planbudget inkl. Puffer, bereits bezahlt, offen, beauftragt, Restbudget).
- [x] Visueller Soll-Ist-Balken pro Gewerk (Warnfarbe bei Überschreitung).
- [x] Erfassung von Rechnungen, Abschlägen & Materialkäufen inkl. Filter (Gewerk/Status), Status-Wechsel und CSV-Export.

---

## 8. Tab 7: Ablaufplan / Interaktives Gantt-Chart
- [x] Realistischer Standard-Bauzeitenplan (16 Phasen inkl. vorgelagerter **Phase 0: Schadstoffuntersuchung vor Rückbau** und **Phase 0b: Statik, Bauphysik & Lüftungskonzept**, ab Frühjahr 2027, inkl. 21 Tage Estrich-Trocknung & paralleler Eigenleistungsphasen).
- [x] Globales Baubeginn-Datum verschiebt den gesamten Ablaufplan synchron.
- [x] **Direkte Interaktion im Gantt-Chart (Maus & Touch):**
  - Balken ziehen → Startdatum verschieben
  - Linken/rechten Rand ziehen → Dauer verlängern/verkürzen
  - Griff `⠿` ziehen → Reihenfolge der Phasen ändern
- [x] Bearbeitbare Phasen-Tabelle, neue Phasen anlegen, CSV-Export und Reset auf Standard-Ablauf.

---

## 9. Anti-Regressions-Regeln für VS Code (Lessons Learned)
1. **Keine literalen `</head>`- oder `</body>`-Tags in JavaScript-Strings** (z. B. beim HTML-Druckexport) – immer aufteilen wie `'<' + '/body>'`, sonst brechen HTML-Parser oder Live-Reload-Skripte den `<script>`-Block ab.
2. **Code in VS Code aufteilen:** Statt einer 1.600-Zeilen-Monolithdatei am besten in `index.html` + separate Dateien (`js/data.js`, `js/plan2d.js`, `js/view3d.js`, `js/costs.js`, `js/gantt.js`) splitten – dann zerstört eine 3D-Änderung nie wieder den 2D-Editor oder die Druckfunktion.
3. **Git-Commits nach jedem abgehakten Abschnitt:** Zuerst die stabile alte Basisversion committen, dann Abschnitt für Abschnitt aus diesem Pflichtenheft abarbeiten und nach jedem erfolgreichen Test im Browser committen.

---

## 10. Änderungs- & Anforderungsprotokoll

Neue oder geänderte Anforderungen aus dem Chat werden automatisch sowohl in den obigen Abschnitten als auch chronologisch in dieser Tabelle festgehalten (gesteuert über `AGENTS.md`).

| Datum | Bereich | Anforderung / Entscheidung | Status |
| :--- | :--- | :--- | :--- |
| 2026-12-29 | Architektur | Projekt in modulare Struktur (`index.html`, `css/styles.css`, `js/*.js`) ohne Build-Zwang überführt und alle offenen Pflichtenheft-Punkte umgesetzt. | Umgesetzt |
| 2026-12-29 | Prozess | Automatische textuelle Dokumentation aller künftigen Chat-Anforderungen im Pflichtenheft inkl. Änderungsprotokoll über `AGENTS.md` eingerichtet. | Umgesetzt |
| 2026-12-29 | 2D / 3D | Bad EG (UG): Falls eine Dusche eine Trennwand hat, verläuft diese parallel zum Nordfenster (West–Ost) und trennt die Dusche vom WC ab (umgesetzt in V1, V2, V3, V4, V6 inkl. localStorage-Migration). | Umgesetzt |
| 2026-12-29 | 3D | Hintergrund der 3D-Umgebung (Tag-Ansicht & Container) auf mittelhelles Blau-Grau (`#9fb2c7`) umgestellt. | Umgesetzt |
| 2026-12-29 | 2D / 3D | Bad EG (unten): Waschturm (Waschmaschine + Trockner übereinander, 65×65 cm) in allen Bad-EG-Varianten außer Vollbad V4 ergänzt inkl. 2D-Trommelsymbol, detaillierter 3D-Doppelgeräte-Darstellung & localStorage-Migration. | Umgesetzt |
| 2026-12-29 | 2D / 3D | Bad OG: 2 neue Varianten mit Dusche oben (Nord-Ost) ergänzt – V7 (Walk-In Nord-Ost + weiße Trennwand + Waschtisch Süd) & V8 (Eckdusche Nord-Ost + Dusch-WC Süd + Sitzbank unterm Fenster) inkl. Süd-Wand-Ausrichtung für WC/Waschtisch in 3D. | Umgesetzt |
| 2026-12-29 | 2D / 3D | Raum-Außenmaße (Breite/Tiefe/Trennwand) sowie Position, Wand & Breite von Fenstern und Türen inkl. sichtbarer Maßangaben direkt im 2D-Plan (per Maus/Touch-Ziehen & numerischem Editor) editierbar – live synchronisiert mit 3D, `localStorage` & JSON-Backup. | Umgesetzt |
| 2026-12-29 | 2D / Elektro / Kosten | Kein LAN/Cat7 gewünscht: Netzwerkdosen aus Katalog, allen Raumvarianten, TGA-Legende und Bestandsdaten (`localStorage`-Migration) entfernt. | Geändert / Umgesetzt |
| 2026-12-29 | 3D | Tagesverlauf-Lichtsimulation (0–24 Uhr Slider, `▶ Tagesverlauf`-Animation, Frühjahr/Sommer/Winter, 3D-Sonne, N/O/S/W-Kompass) eingebaut; Ausrichtung: Wohnküche oberes Fenster = Süden (Seitenfenster = Westen), Bäder oberes Fenster = Norden. | Umgesetzt |
| 2026-12-29 | 3D | Lichteinfall physikalisch auf reale Fensteröffnungen beschränkt: unsichtbare schattenwerfende Decke sowie Schatten-Proxys für Cutaway-Wände und Innentüren verhindern Lichteinfall durch Decke oder ausgeblendete Wände. | Umgesetzt |
| 2026-12-29 | Layout / iPad | Größenverhältnisse auf iPad Air 13" (`100dvh`, kompakte Leisten, getabbte rechte Seitenleiste `Auswahl` / `Raum & Öffnungen`, dynamisches Flex-Canvas für 2D & 3D, Apple-Web-App-Meta-Tags) optimiert, sodass kein Seiten-Scrollen nötig ist. | Umgesetzt |
| 2026-12-29 | UX / iPad | Touch-Bedienbarkeit fürs iPad Air 13" optimiert: große Touch-Slider & Trefferflächen (2D/Gantt), Live-Zieh-HUD, 25-stufiges `↶ Rückgängig`, `inputmode="numeric"`, `−1h`/`+1h`-Sonnen-Stepper, 2-Finger-Pan + Doppeltipp-Zentrieren in 3D, Anti-Textmarkierung & Safe-Areas. | Umgesetzt |
| 2026-12-29 | 2D / 3D | WC realistisch im Geberit-Stil modelliert: reinweißer Duofix-Vorwandkasten inkl. Ablage, Geberit Sigma20 Betätigungsplatte (2 runde Tasten mit Chromringen), schwebende D-Form-Keramik mit glänzendem Porzellan, Slim-Sitz/SoftClose-Deckel & AquaClean-Dusch-WC-Details (Chromleiste, Drehregler, Orientierungslicht) + verfeinertes 2D-Symbol. | Umgesetzt |
| 2026-12-29 | 2D / 3D | Bad OG: Neu strukturiert auf 5 Varianten – genau 2× mit Dusche (V1 Eckdusche, V2 Walk-In + weiße Trennwand) und 3× ohne Dusche (V3 Komfort-Dusch-WC + Sitzbank, V4 Doppelwaschtisch + Wäscheschrank, V5 Waschturm); in jeder Variante WC oben (rechts vom Nord-Fenster) und Waschtisch gegenüber (unten); 3D-Himmelsrichtung Bad OG: Fenster links = Norden. | Umgesetzt |
| 2026-12-29 | Handwerker | Regionale Handwerker aus Pfarrkirchen & Umgebung (29 Betriebe über alle 6 Gewerke) mit Kontaktdaten (Adresse, Telefon, E-Mail, Website), Direkt-Anruf/E-Mail-Anfrage, 1-Klick-Übernahme ins Angebotsformular sowie Verwaltung eigener Kontakte in Tab 4 ergänzt. | Umgesetzt |
| 2026-12-30 | 2D / 3D | Keine Barhocker in keiner Variante gewünscht: Barhocker-Darstellung an Küchen-/Halbinseln aus 3D entfernt sowie Katalog-, Varianten- und gespeicherte Bezeichnungen (`localStorage`-Migration) bereinigt. | Geändert / Umgesetzt |
| 2026-12-30 | 2D / 3D | Wohnküche ohne Wanddurchbruch: Innere Trennwand-Tür (`splitDoor`) im 2D-Grundriss direkt per Maus/Touch entlang der Trennwand verschieb- und an beiden Griffen skalierbar (inkl. Maßkette, Inspektor & „Raum & Öffnungen“-Liste), persistent gespeichert und live in der 3D-Ansicht (Wandsegmente, Zarge, Sturz & Türblatt) synchronisiert. | Umgesetzt |
| 2026-12-30 | Recht / Datenschutz | Deutsches Recht für öffentliche Bereitstellung umgesetzt: Externe Google Fonts entfernt (Systemschriften), kompakte Fußzeile (iPad-Viewport angepasst) mit Modal für Impressum (§ 5 DDG), Datenschutzerklärung (DSGVO / TDDDG inkl. `localStorage`-Löschbutton) und Haftungsausschluss ergänzt. | Umgesetzt |
| 2026-12-30 | Recht / Datenschutz | Tailwind CSS (`vendor/tailwindcss.js`) und Three.js (`vendor/three.min.js`) lokal ins Projekt aufgenommen (0 externe Drittanbieter-Requests, komplett offline-fähig) und alle fest hinterlegten Handwerker-Kontaktdaten aus dem Code entfernt (eigene Kontakte bleiben privat/lokal speicherbar); Datenschutzerklärung entsprechend aktualisiert. | Geändert / Umgesetzt |
| 2026-12-30 | 3D | Neue 3D-Kamera-Buttons mit Alltagsnamen („🚪 Blick von der Tür herein“, „☕ Am Esstisch / auf der Eckbank“, „🍳 Beim Kochen an der Zeile“, „🚿 Blick in die Dusche“) plus Übersicht/Vogelperspektive sowie animierte 3D-Avatare bei typischen Alltagstätigkeiten (Kochen mit Dampf, Kaffee trinken, Lesen auf dem Sofa, Waschtisch/Waschturm, Regendusche) mit Ein-/Aus-Checkbox (`👤 Avatare`) ergänzt. | Umgesetzt |
| 2026-12-30 | 3D | 3D-Avatare realistischer ausgearbeitet: anatomisch geformte Körper/Gliedmaßen (`LatheGeometry`), detailreiche Gesichter mit Augen, Brauen, Lippen, 3D-Nase, Ohren & Blinzel-Animation, Frisuren (Bob, Dutt, Kurzhaar), Stoff-/Stricktexturen, Strickjacke mit Knöpfen, Brille, Kochschürze, geformte Hände/Schuhe sowie verfeinerte Alltags-Requisiten (Topf mit Griffen, Holzlöffel, Henkeltasse + Untertasse, aufgeschlagenes Buch, Wäschekorb + gefaltetes Handtuch). | Umgesetzt |
| 2026-12-30 | 3D | Drei weitere Bad-Alltagssichten („🚿 Blick aus der Dusche“, „🚽 Blick vom Klo“, „🪞 Blick vom Waschbecken“) mit automatischem Raum-Kontext und automatischer Ego-Perspektiven-Freihaltung (Avatar direkt an der Kameraposition wird temporär ausgeblendet) ergänzt. | Umgesetzt |
| 2026-12-30 | 3D | 3D-Avatare komplett überarbeitet (v3): nahtlose Schulterbrücke ohne Armlücken, nahtlos auf den Torso texturierte Kleidung (Kragen, Strickjacke/Knöpfe, Kochschürze), geformter Kopf mit dezenten 3D-Augen, Brauen, Nase, Ohren & sanftem Lächeln, eng anliegende Frisuren, abgerundete Hände, korrigierte Sofa-/Eckbank-Sitzposition sowie ein klassischer 3D-Schnauzer beim Avatar am Esstisch / auf der Eckbank. | Umgesetzt |
| 2026-12-30 | 3D | Anzeige der 3D-Blickoptionen raum- und variantenabhängig geschaltet: Wohnküche zeigt Tür-, Esstisch/Eckbank- und Koch-Blick; Bad EG & Bad OG zeigen Tür-, WC-, Waschbecken- sowie (nur bei Varianten mit Dusche) Dusch-Blicke; Übersicht & Vogelperspektive immer sichtbar. | Umgesetzt |
| 2026-12-30 | 3D | Avatar-Geometrie & Kollisionsfreiheit behoben: Haare streng hinter/oberhalb der Gesichtszone ausgerichtet (kein Durchschimmern im Gesicht bei Bob, Dutt und Kurzhaar) sowie Armposen und Abstände so korrigiert, dass Hände bei allen 19 Raumvarianten und allen Animationsphasen niemals durch Arbeitsplatten, Esstische, Waschtische oder Waschturm hindurchgehen. | Umgesetzt |
| 2026-12-30 | 3D | Dritte Farbvariante „Modern Schwarz“ (`mat3d: 'black'`) für die 3D-Einrichtung ergänzt (mattschwarze Küchen-/Badmöbel, dunkle Stein-Arbeitsplatte, schwarze Tische/Türen, Chromgriffe, anthrazitfarbene Polster & heller Kontrastteppich; halbhohe Duschwand & Geberit WC-Vorwandkasten bleiben reinweiß `#ffffff`). | Umgesetzt |
| 2026-12-30 | Kosten / Risiken / Gantt | Schadstoffuntersuchung vor dem Rückbau (Asbest/PAK/KMF nach TRGS 519 / GefStoffV) durchgängig ergänzt: Kostenposition im Rohbau (950 €), Hinweis im Rohbau-Anfragetext, Checklistenpunkt, Baumangel-Warnung & Risikoposition in Tab 5 sowie vorgelagerte Phase 0 im Gantt-Ablaufplan (14 Tage vor Abbruch, inkl. `localStorage`-Migration `_schadstoffMigV8`). | Umgesetzt |
| 2026-12-30 | Handwerker / Kosten / Risiken / Gantt | Schadstoffuntersuchung als eigenes 7. Gewerk „Schadstoffuntersuchung (Gutachter / Labor)“ (`schadstoff`) in `TRADE_DEFINITIONS` ausgegliedert – mit eigenem Reiter, Anfragetext, Kontakt-/Angebotsvergleich in Tab 4, eigenem Block in Kostenschätzung/Tracking, eigener Checkliste/Risiko-Sektion in Tab 5 und eigener Farbe in Phase 0 des Gantt-Charts (inkl. `localStorage`-Migration `_schadstoffTradeMigV9`). | Geändert / Umgesetzt |
| 2026-12-30 | Statik / Bauphysik / Lüftung | Bauphysik, Belüftung & Statik umfassend integriert: eigenes 8. Gewerk „Statik, Bauphysik & Lüftungskonzept (Fachplanung)“ (`fachplanung`, 1.850 € Statik + 1.150 € Bauphysik/GEG/DIN 1946-6) in allen Tabs inkl. Phase 0b im Gantt-Chart; feuchtegesteuerte Bad-Belüftung (1.450 €) in Sanitär/Lüftung; Checklisten/Mängel- & Risiko-Positionen zu Holzbalkendecke OG, Kernbohrungen, Wärmebrücken, feuchtevariabler Dampfbremse und Kaminofen-Unterdruckwächter (FeuV) ergänzt (inkl. `localStorage`-Migration `_bauphysikStatikMigV10`). | Umgesetzt |
| 2026-12-31 | Handwerker / Anbieter | Auf ausdrücklichen Benutzerwunsch regionale Handwerker, Ingenieurbüros, Energieberater & Schadstoffgutachter/-labore aus dem Raum Pfarrkirchen / Rottal-Inn / Niederbayern für alle 8 Gewerke (39 Anbieter) wieder im Verzeichnis hinterlegt und Rechtshinweis in `index.html` (Korrektur-/Löschmöglichkeit) entsprechend aktualisiert. | Geändert / Umgesetzt |
| 2026-12-31 | Abdichtung / Lüftung / Dämmung | Korrekte Bad-Abdichtung nach DIN 18534 (eigene Position 1.850 €: W0-I bis W3-I, 2-lagig Kontrastfarben, Dichtbänder, Rohrmanschetten, Duschrinne-Werksmanschette & bahnenförmige AIV-B-Abdichtung/Entkopplung für Holzbalkendecke Bad OG), kontrollierte Belüftung für alle 3 Räume (Wohnküche/Nebenraum EG + Bad EG + Bad OG, 2.650 € nach DIN 1946-6) sowie GEG-konforme Kellerdeckendämmung (10–12 cm WLG 032/035 inkl. Flankendämmung, 1.950 €, eigenes Risiko & Checkliste) in Kosten, Anfragetexten, Risiken/Checklisten und Gantt-Chart ergänzt (`_abdichtLueftKellerMigV11`). | Umgesetzt |
| 2026-12-31 | Handwerker | Abschnitt „Wichtiger Hinweis:“ aus den vorgefertigten Handwerker-Anfragetexten aller Gewerke entfernt. | Geändert / Umgesetzt |
| 2026-12-31 | 2D / 3D | Kaminofen aus allen Wohnküchen-Varianten (V1, V2, V4, V7, V8), dem Objekt-Katalog, Varianten-Bezeichnungen und Lüftungs-/Risiko-Hinweisen entfernt (inkl. `localStorage`-Migration `_noKaminofenMigV12`; Kamin-Schacht im Bad EG & Küchen-Backofen bleiben unberührt). | Geändert / Umgesetzt |
| 2026-12-31 | 2D / 3D | Raumvarianten auf 14 überschneidungsfreie Konzepte konsolidiert: Wohnküche EG 8→5 (Insel, L+Eckbank, U+Halbinsel+Eckbank, DIN-18040-Zweizeiler, Getrennt o. Durchbruch), Bad EG 6→4 (Walk-In+Dusch-WC+Waschturm+Stauraum, Doppelwaschtisch, Vollbad Wanne+Dusche, Rollstuhlgerecht DIN 18040), Bad OG bleibt bei 5 (2× Dusche, 3× ohne Dusche); eigene Kopien bleiben per `_consolidateVariantsMigV13` erhalten. | Geändert / Umgesetzt |
| 2026-12-31 | 3D | 3D-Avatare standardmäßig deaktiviert (`showAvatars: false` im Standardzustand, Checkbox unmarkiert & einmalige `localStorage`-Migration `_avatarsDefaultOffMigV14`), weiterhin jederzeit über **👤 Avatare** zuschaltbar. | Geändert / Umgesetzt |
| 2026-12-31 | 2D / 3D | Auf genau 3 gut durchdachte Standardvarianten pro Raum (9 gesamt) reduziert – ersetzt die frühere 5-Varianten-Vorgabe im Bad OG: Wohnküche (V1 Offene Insel, V2 Offene L-Küche + L-Eckbank, V3 Getrennt o. Durchbruch + L-Eckbank & HWR), Bad EG (V1 Komfort-Walk-In + Dusch-WC + Waschturm + Stauraum, V2 Vollbad Wanne+Dusche, V3 Rollstuhlgerecht DIN 18040 + Waschturm), Bad OG (V1 Walk-In Dusche + weiße Trennwand, V2 Komfort-WC + 1,10 m Waschtisch + Sitzbank, V3 WC + Waschtisch + Waschturm OG); eigene Kopien bleiben per `_threeVariantsPerRoomMigV15` erhalten. | Geändert / Umgesetzt |
| 2026-12-31 | 3D | Lichteinfall durch die Decke in Bad EG & Bad OG vollständig behoben: Shadow-Kamera-Frustum aus 3D-Raumdiagonale + Zielpunkt auf halber Raumhöhe (`y = rh/2`) dimensioniert (zuvor lag die Decke in den kompakten Bädern bei allen 18 getesteten Tageszeiten außerhalb des Frustums), unsichtbare Geschossdecke fugenlos in Wandkronen eingreifend mit Überstand & `frustumCulled = false` verstärkt, Cutaway-Ecken überlappt und unbeschattetes Decken-Fülllicht (`fill`) abgeschaltet. | Umgesetzt |
| 2026-12-31 | 2D / 3D | Badewanne aus allen Bad-Varianten entfernt (Bad EG V2 neu als „Doppelwaschtisch 1,35 m, Walk-In-Dusche & Waschturm“, sodass nun alle 3 Bad-EG-Varianten einen Waschturm enthalten) und ESG-Glasaufsatz inkl. Klemmleiste von der halbhohen weißen Duschmauer (`halbhohe_mauer`) in 3D, Katalog, Varianten und Checkliste entfernt (`_noTubNoShowerGlassMigV16`). | Geändert / Umgesetzt |
| 2026-12-31 | 2D / 3D | L-Küche (`k_v2`) ohne Hochschrank und stattdessen mit durchgängiger L-förmiger Arbeitsplatte (Nord-Schenkel mit Spüle am Fenster + West-Schenkel mit Induktionskochfeld/Muldenlüfter, flackerfreie bündige L-Ecke in 3D, `_lKitchenAndFlushBathCapsMigV17`); in Bad EG & Bad OG überstehende Abdeckplatten auf halbhoher Duschmauer und WC-Vorwandkasten ersetzt: bündige Abdeckplatte (0 mm Überstand) in „Warm mit Eiche“, gar keine Abdeckplatte in „Minimalistisch Weiß“ und „Modern Schwarz“ (aktualisiert frühere Vorgabe zur weißen überstehenden Ablage). | Geändert / Umgesetzt |
