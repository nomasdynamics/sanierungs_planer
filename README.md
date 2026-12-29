# BauPlaner • Sanierung / Altersgerechter Umbau

Interaktive Web-App für die Planung, 3D-Visualisierung, Kostenschätzung, Handwerker-Anfragen, Risikomatrix, Kostennachverfolgung und Bauzeitenplanung (Gantt-Chart) eines altersgerechten Umbaus (Wohnküche & Nebenraum EG 40 m², Bad EG 8,2 m², Bad OG 4,7 m²).

## Starten (ohne Build-Zwang)

- **Direkt im Browser:** `index.html` per Doppelklick öffnen.
- **VS Code Live Server / lokaler Webserver:**
  ```bash
  python3 -m http.server 8080
  ```
  und im Browser `http://localhost:8080` öffnen.

## Projektstruktur

```text
sanierung_uga/
├── index.html                                           # Einstiegspunkt & Layout (Tabs 1–7, Modals, Druckbereich)
├── css/
│   └── styles.css                                       # Basis-Styling & Print-Stylesheet
├── js/
│   ├── data.js                                          # Räume, Katalog, 20 Raumvarianten, 6 Gewerke, Risiken, Ablaufplan, State & Helpers
│   ├── plan2d.js                                        # Tab 1: Interaktiver 2D-Grundriss-Editor, Ebenen, Inspector, TGA-Leitungen
│   ├── view3d.js                                        # Tab 2: Three.js 3D-Ansicht (echte Wandöffnungen, Cutaway, Tag/Nacht, Detailmöbel)
│   ├── costs.js                                         # Tab 3–6: Kostenschätzung, Druck/PDF, Handwerker & Angebote, Risiken, Kostentracking
│   ├── gantt.js                                         # Tab 7: Interaktives Gantt-Chart (Maus & Touch) & Phasen-Tabelle
│   └── app.js                                           # Navigation, Raum-/Varianten-Steuerung, JSON/CSV-Import/Export & Boot
├── AGENTS.md                                            # Projektregeln (automatische Dokumentation neuer Anforderungen & Anti-Regressions-Regeln)
├── pflichtenheft_alle_gesammelten_anforderungen_bauplaner.md  # Fachliches Pflichtenheft, Checkliste & Änderungsprotokoll
└── bauplaner_sanierung_altersgerechter_umbau.html       # Ursprüngliche Monolith-Basisversion (Archiv)
```

## Anti-Regressions-Regeln

1. Keine literalen `</head>`- oder `</body>`-Tags in JavaScript-Strings (immer aufteilen als `'<' + '/body>'`).
2. Änderungen pro Bereich sauber in dem jeweiligen Modul (`js/plan2d.js`, `js/view3d.js`, `js/costs.js`, `js/gantt.js`) durchführen.
3. Nach jedem abgeschlossenen Entwicklungsschritt im Browser testen und sauber committen.
