---
description: Projektregeln für BauPlaner – automatische Dokumentation aller Benutzer-Anforderungen im Pflichtenheft und Anti-Regressions-Leitlinien.
---

# Projektregeln: BauPlaner • Sanierung / Altersgerechter Umbau

## 1. Automatische Dokumentation von Anforderungen (Pflicht!)

Wann immer der Benutzer in einer Unterhaltung eine **neue Anforderung, Funktionsidee, Design-Vorgabe, fachliche Änderung, Einschränkung oder Fehlerkorrektur** formuliert, gilt verbindlich:

1. **Sofort im Pflichtenheft festhalten:**
   - Trage die Anforderung direkt in [pflichtenheft_alle_gesammelten_anforderungen_bauplaner.md](./pflichtenheft_alle_gesammelten_anforderungen_bauplaner.md) im passenden fachlichen Abschnitt (Abschnitt 1–9) als Checklistenpunkt ein:
     - `- [ ] ...` solange die Anforderung noch offen / nur besprochen ist
     - `- [x] ...` erst nachdem sie im Code umgesetzt und geprüft wurde
2. **Chronologisches Protokoll pflegen (Abschnitt 10):**
   - Ergänze für jede neue, geänderte oder verworfene Anforderung eine neue Zeile in der Tabelle **„10. Änderungs- & Anforderungsprotokoll“** am Ende von `pflichtenheft_alle_gesammelten_anforderungen_bauplaner.md` mit:
     - **Datum** (`YYYY-MM-DD`)
     - **Bereich** (z. B. `2D`, `3D`, `Kosten`, `Handwerker`, `Risiken`, `Tracking`, `Gantt`, `Deployment`, `Architektur`)
     - **Anforderung / Entscheidung** (präzise Formulierung des Benutzerwunsches)
     - **Status** (`Offen`, `Umgesetzt`, `Geändert`, `Verworfen`)
3. **Konflikte mit älteren Anforderungen sichtbar machen:**
   - Wenn eine neue Anforderung eine bestehende Vorgabe ändert oder ersetzt, aktualisiere den bestehenden Punkt im Pflichtenheft und dokumentiere die Änderung explizit in Abschnitt 10 (nicht stillschweigend überschreiben).
4. **Auch bei reinen Planungs- oder Wunsch-Nachrichten:**
   - Selbst wenn der Benutzer nur eine Idee oder Anforderung nennt, ohne sofort eine Code-Änderung zu verlangen („merk dir …“, „später möchte ich …“, „wir brauchen auch …“), halte sie sofort als `- [ ]` im Pflichtenheft und als `Offen` in Abschnitt 10 fest und bestätige kurz, dass sie notiert wurde.
5. **Ausnahmen (nicht protokollieren):**
   - Reine Verständnisfragen ohne Anforderungscharakter (z. B. „Wie funktioniert …?“) müssen nicht ins Pflichtenheft eingetragen werden.

---

## 2. Architektur- & Anti-Regressions-Regeln

- **Kein Build-Zwang:** Die App bleibt direkt über `index.html` (HTML/CSS/JS, Tailwind CSS, Three.js) lauffähig.
- **Modulare Dateistruktur beibehalten:**
  - `index.html` (Markup & Layout)
  - `css/styles.css` (Styling & Print-CSS)
  - `js/data.js` (Stammdaten, Räume, Katalog, Varianten, Gewerke, State, Helpers)
  - `js/plan2d.js` (Tab 1: 2D-Grundriss)
  - `js/view3d.js` (Tab 2: Three.js 3D-Ansicht)
  - `js/costs.js` (Tabs 3–6: Kostenschätzung, Druck/PDF, Handwerker, Risiken, Kostennachverfolgung)
  - `js/gantt.js` (Tab 7: Ablaufplan / Gantt-Chart)
  - `js/app.js` (Navigation, Raum-/Varianten-Steuerung, Import/Export, Boot)
- **Keine literalen `</head>`-, `</body>`- oder `</script>`-Tags in JS-Strings:** Immer aufteilen (z. B. `'<' + '/body>'`).
- **Zwingende 3D- & Fach-Vorgaben niemals brechen:**
  - Bad EG & OG: Halbhohe Duschmauer (**ohne Glasaufsatz / kein ESG-Glas**) und WC-Vorwandkasten (inkl. 2-Tasten-Drückerplatte) immer mit **reinweißem Korpus (`#ffffff`)**; Abdeckplatten im Bad niemals überstehend, sondern **bündig** im Modus *„Warm mit Eiche“* und **gar keine Abdeckplatte** in *„Minimalistisch Weiß“* und *„Modern Schwarz“*.
  - Bad EG & OG: **Keine Badewanne** in keiner Bad-Variante.
  - Bad EG (UG): Falls eine Dusche eine Trennwand (`halbhohe_mauer`) hat, verläuft sie immer **parallel zum Nordfenster (West–Ost)** und trennt die Dusche vom WC ab.
  - Bad EG (UG): Alle 3 Standard-Varianten (V1, V2, V3) enthalten einen **Waschturm (Waschmaschine + Trockner übereinander, 65 × 65 cm)** in der Nord-West-Ecke.
  - Wohnküche: **Kein Fernseher** auf dem Lowboard/Sideboard, **keine Barhocker** an Küchen- oder Halbinseln und **kein Kaminofen** (in keiner Variante, 2D & 3D); L-Küche (`k_v2`) **ohne Hochschrank** und mit durchgängiger **L-förmiger Arbeitsplatte**; ohne Wanddurchbruch muss die **innere Trennwand-Tür** (`splitDoor`) in 2D verschieb-/skalierbar und in 3D synchronisiert sein.
  - Elektro: **Kein LAN / Cat7** (keine Netzwerkdosen im Katalog, in Varianten oder in der TGA-Legende).
  - Bad OG: Genau **3 Varianten** (**1 mit Dusche**, **2 ohne Dusche**); in jeder Variante sitzt das **WC an der oberen Wand (rechts vom linken Nord-Fenster)** und der **Waschtisch gegenüber an der unteren Wand** (insgesamt genau **3 Varianten pro Raum**).
  - 3D-Tageslicht-Ausrichtung: **Wohnküche** oberes Fenster = **Süden** (3 Seitenfenster rechts = Westen), **Bad EG** oberes Fenster = **Norden**, **Bad OG** linkes Fenster = **Norden** (oben/WC = Osten, unten/Waschtisch = Westen, rechts/Tür = Süden); Sonnenlicht darf **nur durch die realen Fensteröffnungen** und **niemals durch die Decke, Innentüren oder ausgeblendete Cutaway-Wände** einfallen.
  - Modus *„Warm mit Eiche“*: Esstisch und Couchtisch mit **massiven Eichenholz-Beinen** (und Holz-Zarge).
  - Eckbänke: Rückenlehne zur Wand ausgerichtet; Stühle am Esstisch dürfen nicht in die Eckbank ragen.
  - Kostenkalkulation: Lose Möbel (`sofa`, `esstisch`, `eckbank`, `couchtisch`, `lowboard`, `sitzbank`) sowie Leuchten/Accessoires bleiben in 2D/3D sichtbar, fließen aber nicht in die Renovierungskosten ein.
- **Saubere Git-Commits:** Nach abgeschlossenen Änderungen Syntax prüfen (`node --check js/*.js`), das Pflichtenheft mitaktualisieren und sauber committen.
