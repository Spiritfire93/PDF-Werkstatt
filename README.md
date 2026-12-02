# PDF-Werkstatt

Ein PDF-Editor, der komplett im Browser läuft – in **einer einzigen HTML-Datei**, ohne Installation und ohne Internetverbindung. Alle Dokumente bleiben auf dem eigenen Rechner, nichts wird hochgeladen.

Aktuelle Version: **1.22** (Änderungen siehe [CHANGELOG.md](CHANGELOG.md))

## Starten

1. `index.html` herunterladen.
2. Per Doppelklick im Browser öffnen (empfohlen: Microsoft Edge oder Google Chrome).
3. Mit **Öffnen** (Strg+O) eine PDF laden.

Optional über **GitHub Pages** online stellen: im Repository unter *Settings → Pages* als Quelle den Branch `main` und den Ordner `/ (root)` wählen. Die App ist dann unter `https://<benutzername>.github.io/<repository>/` erreichbar und läuft trotzdem vollständig lokal im Browser.

## Funktionen

**Dokument und Seiten**
- PDF öffnen, weitere PDFs einfügen, speichern und „Speichern unter…“
- Seiten drehen, löschen, duplizieren, Leerseiten einfügen, per Drag & Drop umsortieren
- Seiten extrahieren, Dokument aufteilen, Seitenzahlen einfügen
- Rückgängig / Wiederholen, Suche im Text, Zoom, Lineale in cm

**Bearbeiten und Kommentieren**
- Vorhandenen Text direkt bearbeiten, neuen Text hinzufügen
- Hoch- und Tiefstellen (z. B. mm², U₁), Sonderzeichen-Palette
- Markieren, Rechteck, Linie, Bereiche weiß abdecken
- Tabellen einfügen, Bilder einfügen, Unterschrift zeichnen

**Stift (Handschrift, auch für Touch-Displays mit Eingabestift)**
- Modi **Kugelschreiber**, **Textmarker** (halbtransparent) und **Radierer** (löscht ganze Striche; das Radiererende des Eingabestifts funktioniert auch)
- **Glättung** der Striche: aus, leicht oder stark
- **Handballen-Schutz:** Beim Schreiben zeichnen nur Stift und Maus. Finger scrollen (1 Finger) und zoomen (2 Finger), aufgelegte Hand wird ignoriert
- **Formerkennung durch Stillhalten:** Am Ende des Strichs den Stift kurz ruhig halten (einstellbar 0,7–3 s, Standard 2 s), dann wird die Form begradigt. Erkannt werden Linie, Kreis, Ellipse, Rechteck/Quadrat, Dreieck, Viereck sowie **offene Winkel und Linienzüge** (2–5 gerade Schenkel, rasten auf 45°- bzw. 15°-Schritte ein). Bögen bleiben Freihand. Mit Alt beim Loslassen bleibt der Strich unverändert, Strg+Z holt den ursprünglichen Strich zurück

**Technik und Berechnung**
- Strecken und Winkel messen, mit Kalibrierung auf den Planmaßstab und Winkel-Magnet
- Formeln einfügen (Brüche, Wurzeln) mit eingebautem Rechner
- Eigene Formeln als Datenbank speichern und laden (Beispiel: [`beispiele/eigene-formeln.json`](beispiele/eigene-formeln.json))

**Texterkennung**
- OCR für eingescannte Seiten (Deutsch und Englisch), ebenfalls offline

## Hinweise

- **Abdecken ist nur optisch:** Text unter einer weißen Fläche bleibt in der PDF-Datei enthalten. Für echtes Schwärzen vertraulicher Inhalte ein dafür gedachtes Werkzeug verwenden.
- **Eigene Formeln** werden im Browser zwischengespeichert. Dauerhaft sichern lassen sie sich als JSON-Datei über das Formel-Panel.
- Die Datei ist ca. 14 MB groß, weil alle Bibliotheken, Schriften und OCR-Sprachdaten eingebettet sind. Das ist gewollt: So funktioniert die App ohne Internet.

## Aufbau des Repositorys

| Datei | Inhalt |
|---|---|
| `index.html` | Die komplette Anwendung (Oberfläche, Code, eingebettete Bibliotheken) |
| `CHANGELOG.md` | Was sich in den einzelnen Versionen geändert hat |
| `beispiele/eigene-formeln.json` | Beispiel einer exportierten Formel-Datenbank |
| `DRITTANBIETER.md` | Verwendete Open-Source-Bibliotheken und ihre Lizenzen |

## Verwendete Bibliotheken

Die PDF-Werkstatt bettet mehrere Open-Source-Projekte ein, u. a. PDF.js, pdf-lib und Tesseract.js. Details und Lizenzen stehen in [DRITTANBIETER.md](DRITTANBIETER.md).
