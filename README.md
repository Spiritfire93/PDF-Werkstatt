# PDF-Werkstatt

Ein PDF-Editor, der komplett im Browser läuft – in **einer einzigen HTML-Datei**, ohne Installation und ohne Internetverbindung. Alle Dokumente bleiben auf dem eigenen Rechner, nichts wird hochgeladen.

Aktuelle Version: **1.19**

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
- Markieren, Freihand, Rechteck, Linie, Bereiche weiß abdecken
- Tabellen einfügen, Bilder einfügen, Unterschrift zeichnen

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
| `beispiele/eigene-formeln.json` | Beispiel einer exportierten Formel-Datenbank |
| `DRITTANBIETER.md` | Verwendete Open-Source-Bibliotheken und ihre Lizenzen |

## Verwendete Bibliotheken

Die PDF-Werkstatt bettet mehrere Open-Source-Projekte ein, u. a. PDF.js, pdf-lib und Tesseract.js. Details und Lizenzen stehen in [DRITTANBIETER.md](DRITTANBIETER.md).
