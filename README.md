# Website der Freiwilligen Feuerwehr Holzkirchen

- `website/` – die Website (wird über GitHub Pages veröffentlicht)
- `anleitung/` – Anleitung und Vorlage für die Termin-Tabelle (wird nicht veröffentlicht)
- `werkzeuge/` – Kartengenerator und Termin-Skript (wird nicht veröffentlicht)

Veröffentlicht wird automatisch durch `.github/workflows/pages.yml`: bei jeder Änderung
und zusätzlich jede Stunde. Dabei wird die Google-Tabelle als `termine.csv` abgeholt
(Link steht in der Action) und `werkzeuge/termine/build.mjs` erzeugt die Kalenderdateien
für Apple-Geräte. Von Hand starten: GitHub → Actions → „Website veröffentlichen“ → Run workflow.
