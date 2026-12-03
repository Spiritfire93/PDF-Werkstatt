# PDF-Werkstatt

Ein PDF-Bearbeitungsprogramm in **einer einzigen HTML-Datei**. Es läuft komplett offline im Browser: keine Installation, kein Server, keine Cloud. Geöffnete PDFs verlassen den Computer nicht, es wird nichts hochgeladen.

Aktuelle Version: **2.0** (siehe [CHANGELOG.md](CHANGELOG.md))

### Neu in 2.0 (und 1.27)
- **Hoch- und Tiefstellen für alle Zeichen:** jeden Buchstaben und jede Ziffer markieren und mit „x² Hoch“ / „x₂ Tief“ formatieren, auch in Tabellenzellen. Beim Tippen: `U_b` → U<sub>b</sub>, `m^2` → m².
- **Tabellen nachträglich ändern:** Zeilen und Spalten einfügen oder löschen, Kopfzeile ein/aus, Größe in mm, per Rechtsklick oder über die Gruppe „Tabelle“.
- **Menüband in beschrifteten Gruppen** (Datei, Bearbeiten, Seiten, Text, Formeln, Stift & Zeichnen, Einfügen, Messen, Schrift, Farbe & Strich, Suchen, Ansicht) und ein Fenster **❓ Hilfe** („Wo finde ich was?“).
- **Seitenleiste ausblendbar** (Knopf „▤ Seitenleiste“, wird gemerkt).
- **Fenster „Formeln“ und „Sonderzeichen“ verschiebbar:** an der Titelleiste ziehen, der Platz wird gemerkt, Doppelklick = Standardplatz.
- **Zeichenleiste im Rechner:** Ω, µ, Δ, φ, √, ², ≤ … landen an der Cursorstelle im zuletzt angeklickten Feld.
- Rechner versteht **°** und **°C**, dazu sieben Fehlerkorrekturen (Details im [CHANGELOG](CHANGELOG.md)).

---

## Starten

1. `index.html` herunterladen (oder das ganze Repository als ZIP über **Code → Download ZIP**).
2. Die Datei per Doppelklick öffnen. Empfohlen sind **Microsoft Edge** oder **Google Chrome**.
3. Eine PDF in das Fenster ziehen, auf **Öffnen** klicken oder mit **Neu** ein leeres Dokument anlegen.

Die Datei ist ca. 14 MB groß, weil alle Bibliotheken, die OCR-Sprachdaten und eine Unicode-Schrift eingebettet sind. Das erste Öffnen kann daher ein paar Sekunden dauern. Eine Internetverbindung wird nie benötigt.

> **Hinweis zu Browsern:** Edge und Chrome können direkt in die geöffnete Datei speichern („Speichern“ / „Speichern unter …“) und die Formel-Datenbank auf der Festplatte führen. In Firefox und Safari wird beim Speichern stattdessen eine Datei heruntergeladen.

---

## Funktionen

### Dateien
- **Neu:** leeres Dokument anlegen (A5, A4, A3, A2, Hoch- oder Querformat, beliebige Seitenzahl). Danach stehen alle Werkzeuge zur Verfügung, „Speichern“ erzeugt eine normale PDF.
- **Öffnen** (Strg+O), auch mehrere Dateien oder per Ziehen ins Fenster.
- **Einfügen …:** weitere PDF nach der aktuellen Seite einfügen.
- **Speichern** (Strg+S) und **Speichern unter …** (Strg+Umschalt+S).
- Passwortgeschützte PDFs werden nach Eingabe des Passworts geöffnet und können gespeichert werden.
- **Rückgängig** (Strg+Z) und **Wiederholen** (Strg+Y).

### Bedienung
- Das Menüband ist in beschriftete Gruppen aufgeteilt. Optionen des gerade gewählten Werkzeugs (Messen, Stift, Tabelle) erscheinen blau hinterlegt neben „Schrift“ und „Farbe & Strich“.
- **❓ Hilfe** zeigt eine kurze Übersicht, wo welche Funktion liegt.

### Seiten
- Drehen nach links/rechts, löschen, duplizieren.
- **+ Leerseite** im Format der aktuellen Seite.
- **Extrahieren:** ausgewählte Seiten als eigene PDF speichern.
- **Teilen:** jede Seite einzeln, alle *n* Seiten oder nach Bereichen (z. B. `1-3, 4-10, 11`), als ZIP gespeichert.
- **Seitenzahlen** mit frei wählbarem Format (`Seite {n} von {N}`), Position, Schriftgröße, Startnummer und Startseite.
- Seitenvorschau (Miniaturen) am linken Rand, mit **▤ Seitenleiste** ein- und ausblendbar (wird gemerkt). Beim Ausblenden wird eine Seitenauswahl aufgehoben.

### Texterkennung (OCR)
- Deutsch, Englisch oder beides, für alle, ausgewählte oder die aktuelle Seite.
- Seiten mit vorhandenem Text können übersprungen werden.
- Der erkannte Text liegt unsichtbar über dem Scan: Nach dem Speichern ist die PDF durchsuchbar und Text lässt sich kopieren. Der erkannte Text kann auch angezeigt und kopiert werden.

### Bearbeiten
- **Text bearbeiten:** vorhandene Textzeile anklicken und ändern, der Originaltext wird entfernt.
- **Text hinzufügen** mit Schriftart (Arial/Helvetica, Times, Courier), Größe, Fett, Kursiv, Farbe.
- **Hoch- und Tiefstellen** mit jedem Buchstaben und jeder Ziffer: Zeichen markieren und „x² Hoch“ (Strg+Umschalt+Plus) bzw. „x₂ Tief“ (Strg+#) klicken. Ohne Markierung wird ab dann hoch/tief getippt. Kürzel beim Tippen: `m^2` → m², `U_b` → U<sub>b</sub>. Funktioniert auch in Tabellenzellen.
- **Ω Zeichen:** Sonderzeichen und Formelzeichen per Klick einfügen. Das Fenster lässt sich an der Titelleiste verschieben.
- **Markieren**, **Rechteck**, **Linie**, **Abdecken** (weiß überdecken, nur optisch: der Text darunter bleibt in der Datei).
- **Tabelle:** Rahmen aufziehen, Zeilen/Spalten und Kopfzeile wählen, Zellen beschriften (Tab = nächste Zelle), Spalten- und Zeilengrenzen mit der Maus verschieben.
- **Tabellen nachträglich ändern:** Rechtsklick auf eine Tabelle (oder Gruppe „Tabelle“, sobald eine Tabelle gewählt ist) = Zeile oder Spalte einfügen/löschen, Kopfzeile ein/aus, Größe in mm. Die Ecke unten rechts ziehen ändert die Größe ebenfalls.
- **Bild** (PNG/JPEG) und **Unterschrift** (zeichnen und platzieren).
- Elemente auswählen, verschieben und löschen (Entf).

### Stift-Menü
Das Werkzeug **✏️ Stift** öffnet rechts ein eigenes Menü:
- **Kugelschreiber:** normaler Strich in Farbe und Strichstärke.
- **Textmarker:** breiter, durchscheinender Strich (Schwarz wird automatisch Gelb).
- **Radierer:** über Stift-Striche fahren, um sie zu löschen.
- **Glättung** gegen Zittern: aus, leicht oder stark.
- **Handballen-Schutz:** Im Stift-Modus zeichnen nur Stift und Maus. Die aufgelegte Hand wird ignoriert, ein Finger scrollt, zwei Finger zoomen. So lässt sich auf Tablets und Convertibles normal schreiben.
- **Formerkennung per Halten** (wie in OneNote, Häkchen „Formen erkennen“): Am Ende des Strichs den Stift kurz still halten, ohne loszulassen. Die erkannte Form erscheint als Vorschau, Loslassen übernimmt sie. Erkannt werden Linie, offener Winkel, Linienzug (2 bis 5 Schenkel), Kreis, Ellipse, Rechteck, Dreieck und Viereck. Die Haltezeit ist einstellbar (0,7 s bis 3 s). Alt beim Loslassen behält den Freihand-Strich, Strg+Z holt ihn nachträglich zurück.

### Messen
- **Strecke** und **Winkel** messen.
- **Maßstab** der Zeichnung (1:1 bis 1:1000) und Einheit (mm, cm, m).
- **Kalibrieren:** bekannte Strecke im Plan nachmessen und den echten Wert eingeben.
- **Magnet:** Linien rasten in 90°-, 45°- oder 15°-Schritten ein (Umschalt = immer einrasten).
- Lineale in cm am Rand (ein-/ausblendbar).

### Formeln
- **½ Formeln:** Vorlagen per Klick auf die Seite setzen oder eigene Formeln tippen. Das Fenster lässt sich an der Titelleiste verschieben, der Platz wird gemerkt (Doppelklick = Standardplatz).
- `a/b` bzw. `(Zähler)/(Nenner)` wird als Bruch, `√(x)` als Wurzel mit Strich dargestellt, auch mit Einheiten im Zähler und Nenner (z. B. `230 V / 1,5 kΩ`).
- **Kürzel beim Tippen:** `^2` → ², `_1` → ₁, `\sqrt` → √, `\Omega` → Ω, `\phi` → φ, `<=` → ≤, `>=` → ≥, `!=` → ≠, `~=` → ≈, `+-` → ±, `->` → →, `*` zwischen Zahlen → ·
- **Vorlagen** (Auswahl): U = R · I, P = U · I, P = U · I · cos φ, P = √3 · U · I · cos φ, R = ρ · l / A, Zₛ ≤ U₀ / Iₐ, Rₐ · Iₐ ≤ 50 V, Kreisfläche, Pythagoras, Blindwiderstände Xc und Xₗ, Scheinwiderstand Z, f = 1 / T.
- **Spannungsfall-Vorlagen** getrennt nach Netzart:
  - DC/Wechselstrom: ΔU = (2 · l · I · cos φ) / (κ · A)
  - Drehstrom: ΔU = (√3 · l · I · cos φ) / (κ · A)
  - Drehstrom in %: Δu = (√3 · l · I · cos φ) / (κ · A · Uₙ) · 100 % (Uₙ mit 400 V vorbelegt)
  - Spannungsfall in %: Δu = ΔU / Uₙ · 100 %

### Rechner
Im Formel-Bereich steckt ein **🧮 Rechner**:
- Vorlage anklicken oder Formel tippen, die Felder für die Größen erscheinen automatisch. Mit „↧ markierte Formel“ wird eine Formel von der Seite übernommen.
- **Einheiten:** Bekannte Größen haben eine Standard-Einheit (U → V, I → A, R → Ω, P → W, A → mm², l → m, κ → m/(Ω·mm²), ρ → Ω·mm²/m …). Wer nur die Zahl einträgt, bekommt die Einheit automatisch in den Rechenweg. Eigene Einheiten können mit eingetippt werden. Die Ergebnis-Einheit wird passend vorbelegt.
- **Vorsilben** p, n, µ (oder u), m, c, k, M, G werden umgerechnet (z. B. 10 µF, 1,5 kΩ, 300 mA), der umgerechnete Wert steht neben dem Feld.
- **Grad:** `cos(30°)`, `φ = 36,87°` und `20 °C` werden verstanden.
- **Zeichenleiste** über dem Formelfeld (Ω µ · × ÷ √ π ² ³ Δ φ κ ρ η ≤ ≥ ≈ ₀ ₙ °, „mehr ▾“ für alle Gruppen). Das Zeichen landet an der Cursorstelle im zuletzt angeklickten Feld: Formel, Wert, Einheit oder ein Formelfeld auf der Seite.
- **Ergebnis einfügen** (z. B. „ΔU = 3,66 V“) oder **Mit Rechenweg** (Formel, eingesetzte Werte mit Einheiten und Ergebnis).
- Ergebnisse auf 2 Nachkommastellen, sehr kleine Werte mit 3 gültigen Ziffern.

### Eigene Formeln
- Mit **💾 Formel speichern** wird die Formel aus dem Rechner (mit Einheit) als eigene Vorlage abgelegt.
- In Edge/Chrome landen die eigenen Formeln in einer Datei **`eigene-formeln.json`**, die man selbst anlegt oder auswählt (am besten neben der `index.html`). So bleiben sie erhalten, auch wenn Browserdaten gelöscht werden. In anderen Browsern gibt es „Sichern“ und „Einlesen“.
- Ein Beispiel liegt unter [`beispiele/eigene-formeln.json`](beispiele/eigene-formeln.json).

### Ansicht und Suche
- **Suchen** (Strg+F): Enter = nächster Treffer, Umschalt+Enter = vorheriger.
- Zoomen, „Breite“ (an Fensterbreite anpassen), Klick auf die Prozentzahl = 100 %.

---

## Datenschutz

Alles läuft lokal im Browser. Es gibt keine Verbindungen ins Internet, auch die OCR rechnet vollständig auf dem eigenen Rechner. Die Einstellungen (Stift, Seitenleiste, Fensterplätze) und eine Zwischenkopie der eigenen Formeln liegen im Speicher des Browsers.

## Bibliotheken

Die PDF-Werkstatt nutzt PDF.js, pdf-lib, fontkit, Tesseract.js und die Schrift DejaVu Sans. Urheber und Lizenzen stehen in [DRITTANBIETER.md](DRITTANBIETER.md).
