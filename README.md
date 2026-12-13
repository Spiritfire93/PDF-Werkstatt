# PDF-Werkstatt

Version 3.47 · Offline-PDF-Bearbeitung als einzelne HTML-Datei für Windows (Edge oder Chrome).

Alles läuft lokal im Browser: kein Server, kein Upload, keine Cloud, keine externen Dienste. Die PDF-Dateien
verlassen den Rechner nie. Das Programm ist deshalb auch für vertrauliche oder lizenzierte Dokumente geeignet.

## Starten

1. Ordner herunterladen (oder `git clone`).
2. `PDF-Werkstatt.html` doppelklicken. Sie öffnet sich im Standardbrowser.

Wichtig: `PDF-Werkstatt.html` und der Ordner `lib\` gehören zusammen. Beim Kopieren immer beide mitnehmen.

Empfohlen: Microsoft Edge oder Google Chrome. Nur dort gibt es den direkten Dateizugriff
(„Speichern“ schreibt in dieselbe Datei, eigene Formeln als Datei auf der Festplatte).

## Funktionen (Auswahl)

- **Seiten:** öffnen, zusammenfügen, drehen, löschen, duplizieren, Leerseiten, Seiten extrahieren, Dokument teilen.
- **Text:** ein Knopf „✎ Text“: PDF-Zeile oder eigenes Textfeld anklicken = bearbeiten, leere Stelle = neues Textfeld;
  vorhandenen PDF-Text bearbeiten, neuen Text schreiben mit weichem Umbruch in den DIN-5008-Rändern,
  Teilformatierung (fett, kursiv, unterstrichen, Farbe, Größe je Zeichen; ohne Markierung „ab jetzt“),
  Hoch-/Tiefstellen, Listen mit Punkten oder Nummern und Ebenen, Text drehen, Rechtschreibprüfung.
  Neuer Text beginnt mit 10 pt; Schnellvorlagen Korrektur (rot, fett), Notiz (blau), Marker und Standard.
  Automatische Aufzählung: „1.“ oder „1)“ bzw. „-“ oder „*“ am Zeilenanfang plus Leertaste startet eine Liste,
  Rücktaste direkt danach macht wieder normalen Text daraus.
  Eine bearbeitete PDF-Zeile lässt sich mit Entf leeren; ein zweites Entf holt die Originalzeile zurück.
  Absatzabstand einstellbar; Abhaken (Haken oder Kreuz per Klick setzen).
- **Mehrfachauswahl:** im Modus „🖱 Auswahl“ einen Rahmen aufziehen (erfasst eigene Elemente und Originalzeilen der PDF),
  Strg/Umschalt+Klick zum Hinzufügen oder Entfernen, Strg+A für alle eigenen Elemente der Seite. Gemeinsam ändern:
  Schrift, Größe, fett/kursiv/unterstrichen, Farbe, Strich; gemeinsam verschieben (Maus oder Pfeiltasten) und löschen.
- **Kopieren & Einfügen:** Strg+C / Strg+X / Strg+V und Strg+D (Duplizieren), auch zwischen Seiten. Eingefügter Text
  aus anderen Programmen wird ein neues Textfeld, ein Bild aus der Zwischenablage wird als Bild eingefügt.
- **Zuletzt geöffnet:** die letzten zehn Dateien auf dem Startbild und im Menü (nur Edge/Chrome).
- **Formeln:** Vorlagen (Elektrotechnik), eigene Formeln, Brüche und Wurzeln, Rechner mit Einheiten und Vorsilben
  (z. B. 14 kW = 14000 W, 89 % = 0,89), Freihand-Formel mit Handschrift-Erkennung (offline).
- **Formularfelder:** Felder in einer PDF automatisch erkennen (Linien, Kästchen, Tabellenzellen) oder von Hand
  anlegen; beim Speichern entsteht eine ausfüllbare PDF (Textfelder, Ankreuzfelder).
- **Tabellen:** Zeilen wachsen mit dem Inhalt, Umbruch auf die Folgeseite mit wiederholter Kopfzeile, Zeilen
  wandern zurück, wenn wieder Platz ist; Spalten einfügen/löschen wirkt in allen Teilen. Zellen verbinden und trennen,
  Zeichenformat je Zelle, Tabellenlinien direkt ziehen. Mehrere Zellen markieren (über die Zellen ziehen) und
  verschieben oder mit Strg+X/C/V ausschneiden, kopieren und einfügen, auch Tab-getrennten Text aus Excel.
- **Zeichnen & Markieren:** Stift, Textmarker, Formen erkennen, Radierer (eigene Elemente löschen, Original abdecken;
  beim Speichern wird der abgedeckte Originaltext wirklich entfernt). Abteil „Farbe & Strich“ beim Zeichnen;
  fertige Zeichnungen, Markierungen, Rechtecke, Maße und Winkel lassen sich anklicken und umfärben.
  Linien mit Pfeilspitzen und Strichart (durchgezogen, gestrichelt, gepunktet); Stift mit eigener Strichstärke und
  „Ecken durch Halten“. Werkzeug „📈 Diagramm“ für Achsenkreuze mit Beschriftung (z. B. Weg-Zeit-Diagramm).
  Ab Version 3.22 gespeicherte PDFs: Zeichnungen bleiben nach dem Speichern und erneuten Öffnen bearbeitbar,
  ab Version 3.28 auch Text, Tabellen, Bilder und Formularfelder (die Daten liegen eingebettet in der PDF;
  Radierer-Abdeckungen bleiben eingebrannt).
- **Messen:** Strecken, Winkel, Flächen (mit Umfang) mit Maßstab und Blattgröße (z. B. A1-Plan als A4-PDF);
  Zählen mit Zählmarken je Farbe.
- **OCR:** Text in Scans erkennen (Tesseract und PaddleOCR, Deutsch und Englisch, „Gründlich“ oder „Schnell“),
  unsichtbare Textebene beim Speichern.
- **Sprachen:** Oberfläche in Deutsch und Englisch. „🌐 Übersetzen“ (ganze PDF offline übersetzen, Original ersetzen
  oder als neue Seiten anfügen) braucht zusätzlich Sprachpakete in einem lokalen Ordner; sie sind wegen ihrer Größe
  nicht in diesem Repo.
- **Autosave:** Bearbeitungsstand wird im Browser (IndexedDB) zwischengespeichert und beim nächsten Öffnen angeboten.

## Eigene Formeln

Im Formel-Fenster unter „Meine Formeln“ eine Datei `eigene-formeln.json` anlegen oder öffnen (am besten neben
`PDF-Werkstatt.html`). Ein Beispiel liegt in `beispiele\eigene-formeln.json`. Die Datei bleibt lokal.

## Ordner

| Pfad | Inhalt |
|---|---|
| `PDF-Werkstatt.html` | das Programm |
| `lib\` | Bibliotheken (pdf.js, pdf-lib, Tesseract, Sprachdaten, Schrift), siehe `DRITTANBIETER.md` |
| `beispiele\` | Beispieldatei für eigene Formeln |

## Hinweise

- Der Menüpunkt „📷 Kamera-Scan einfügen…“ öffnet „Foto zu PDF“ im selben Fenster: Handyfoto oder Kamera →
  Blatt finden, entzerren, Text erkennen (PaddleOCR, offline) → als saubere PDF in das Dokument einfügen.
- Die Handschrift-Erkennung erzeugt ihre Muster beim ersten Öffnen aus den Windows-Schriften und lernt
  Korrekturen im Browser-Speicher (localStorage) dazu, so passt sie sich nach und nach der eigenen Schrift an.

## Lizenz

Für den eigenen Code ist noch keine Lizenz festgelegt. Die enthaltenen Bibliotheken stehen unter ihren eigenen
Lizenzen, siehe `DRITTANBIETER.md`.
