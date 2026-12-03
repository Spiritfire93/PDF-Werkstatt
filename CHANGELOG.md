# Änderungsprotokoll

Alle nennenswerten Änderungen an der PDF-Werkstatt. Neueste Version oben.

## [2.0] – 2026-12-02

### Neu
- **Seitenleiste ein-/ausblenden:** Knopf „▤ Seitenleiste“ in der Gruppe *Ansicht*. Der Zustand wird gemerkt, auch nach einem Neustart.
- **Fenster „Formeln“ und „Sonderzeichen“ verschiebbar:** an der Titelleiste ziehen. Der Platz wird gemerkt und immer im sichtbaren Bereich gehalten, auch bei kleinerem Programmfenster. Doppelklick auf die Titelleiste = zurück an den Standardplatz. Das zuletzt angeklickte Fenster liegt oben, die Standardplätze überlappen nicht mehr.
- **Zeichenleiste im Rechner:** Ω µ · × ÷ √ π ² ³ Δ φ κ ρ η ≤ ≥ ≈ ₀ ₙ ° über dem Formelfeld, „mehr ▾“ klappt alle Gruppen auf (Elektro, Hoch/Tief, Griechisch, Mathe, Pfeile). Das Zeichen landet an der Cursorstelle im zuletzt angeklickten Feld (Formel, Wert, Einheit, Rechenfeld oder Formelfeld auf der Seite). Auch „Ω Zeichen“ schreibt jetzt in die Rechnerfelder.

### Behoben
- **Gradzeichen im Rechner:** `cos(30°)`, `φ = 36,87°` und `20 °C` ergaben „Zeichen „°“ verstehe ich nicht“. ° und °C werden jetzt als Einheit erkannt.
- **Knopf „Rückgängig“** blieb nach manchen Aktionen grau (erstes Rechteck, Linie, Stift, Seitenzahlen, Verschieben mit Pfeiltasten), obwohl Strg+Z funktionierte.
- **Speichern** veränderte einen einzelnen Stift-Tupfer dauerhaft im Dokument (zusätzlicher Punkt).
- **Umschalt+Klick in der Seitenleiste** wählte falsche Seiten aus, wenn die zuvor angeklickte Seite inzwischen gelöscht war.
- **Abgebrochene Berührung** (Touch/Stift) beim Verschieben, Größe-Ziehen oder Ziehen von Tabellenlinien ließ das Ziehen „hängen“.
- **Doppelklick auf einen Text** in „Auswahl“ öffnete den Editor zweimal und erzeugte einen überflüssigen Rückgängig-Schritt.
- **Ausgeblendete Seitenleiste:** „Entf“ hätte vorher markierte, nicht mehr sichtbare Seiten gelöscht. Die Auswahl wird beim Ausblenden aufgehoben.

## [1.27] – 2026-12-02

### Neu
- **Hoch- und Tiefstellen für alle Zeichen:** echte Formatierung statt nur Unicode-Ziffern. Jeder Buchstabe und jede Ziffer lässt sich mit „x² Hoch“ / „x₂ Tief“ hoch- bzw. tiefstellen, auch in Tabellenzellen. Ohne Markierung wird ab dann hoch/tief getippt. Kürzel `U_b` und `m^2` beim Tippen. Formelfelder behalten ihre bisherige Schreibweise.
- **Tabellen nachträglich ändern:** Rechtsklick-Menü und Gruppe „Tabelle“ im Menüband: Zeile/Spalte einfügen oder löschen, Kopfzeile ein/aus, Größe in mm (die linke obere Ecke bleibt stehen, Texte bleiben erhalten).
- **❓ Hilfe:** kurze Übersicht „Wo finde ich was?“.

### Geändert
- **Menüband in beschriftete Gruppen** aufgeteilt (Datei, Bearbeiten, Seiten, Text, Formeln, Stift & Zeichnen, Einfügen, Messen, Schrift, Farbe & Strich, Suchen, Ansicht). Werkzeug-Optionen für Messen, Stift und Tabelle erscheinen blau hinterlegt daneben.

## [1.26] – 2026-12-02 · Fehlersuche und Korrekturen

### Behoben
- **Bruch mit Einheiten:** „230 V / 120 A“ wurde als 230 [V/120] A dargestellt. Zahl und Einheit stehen jetzt vollständig im Zähler bzw. Nenner, auch mit Vorsilben (1,5 kΩ), zusammengesetzten Einheiten (56 m/(Ω·mm²), Ω·mm²/m), `mm^2` und `10^3 V`.
- **Hochzahl hinter Klammer:** Bei „π · (2 mm)² / 4“ landete das ² allein im Zähler. Jetzt steht (2 mm)² über dem Bruchstrich (ebenso im Nenner, z. B. 4 / (2 mm)²).
- **Vorsilben direkt in der Formel** wurden ignoriert: „I = 230 V / 1,5 kΩ =“ ergab 153,33 A statt 0,15 A. kΩ, mA, µF, kV usw. werden jetzt umgerechnet (Längen wie mm/cm bleiben unverändert).
- **„2,5 mm²“ in einer Formel** wurde als (2,5)² gerechnet. Das ² gehört jetzt zur Einheit.
- **Speichern nach OCR + „Text bearbeiten“** auf derselben Seite brach mit einer Fehlermeldung ab. Der alte Text wird jetzt aus beiden Ebenen entfernt.
- **Formel mit seltenem Sonderzeichen** (in keiner Schrift vorhanden) führte beim Speichern zu einem Programmfehler. Jetzt wird „?“ eingesetzt.
- **Öffnen direkt nach OCR-Textzugriff** konnte mit „worker is being destroyed“ scheitern.
- **Rechenweg-Zeilen** („… → 1,86 ≤ 1,92 ✓“) zeigten beim Bearbeiten „Zeichen → verstehe ich nicht“. Dort wird nichts mehr gerechnet.
- **Vorlage „c² = a² + b²“** verlangte einen Wert für c. Jetzt wird c² ausgerechnet (c selbst über „c = √(a² + b²)“).

## [1.25] – 2026-12-02
### Neu
- **Neues leeres Dokument:** Knopf „Neu“ (und auf dem Startbildschirm) legt ein PDF ohne Vorlage an: A5, A4, A3 oder A2, Hoch- oder Querformat, beliebige Seitenzahl.
- **Spannungsfall-Vorlagen** getrennt nach Netzart: DC/Wechselstrom, Drehstrom, Drehstrom in % (Uₙ mit 400 V vorbelegt) und Spannungsfall in %.
- Formelvorlagen tragen jetzt einen Namen.
- **Vorsilben im Rechner:** Eingaben wie 10 µF, 1,5 kΩ oder 300 mA werden umgerechnet, der umgerechnete Wert erscheint neben dem Feld.

### Geändert
- Sehr kleine Ergebnisse (unter 0,1) werden mit drei gültigen Ziffern angezeigt, ohne Exponent-Schreibweise („0,00001“ statt „1e-5“).
- Leerseiten können in beliebigem Format eingefügt werden (Grundlage für „Neues leeres Dokument“).

## [1.24] – 2026-12-02
### Neu
- **Standard-Einheiten** bekannter Größen, z. B. U → V, I → A, R → Ω, P → W, A → mm², l → m, κ (auch K) → m/(Ω·mm²), ρ → Ω·mm²/m. Wird nur eine Zahl eingegeben, erscheint die Einheit automatisch im Rechenweg.
- Die Ergebnis-Einheit wird passend zur Formel vorbelegt (z. B. ΔU → V).

## [1.23] – 2026-12-02
### Geändert
- Im Rechner eingegebene Einheiten bleiben im Rechenweg stehen, z. B. P = U · I = 6,69 V · 16 A = 107,04 (die Einheit hinter dem Ergebnis kommt aus dem Feld „Einheit“).
- Werte mit zusammengesetzten Einheiten wie 56 m/(Ω·mm²) werden gerechnet.

## [1.22] – 2026-12-02
### Neu
- Formerkennung begradigt auch **offene Winkel und Linienzüge** mit 2 bis 5 Schenkeln. Die Richtungen rasten ein.

### Geändert
- Das Werkzeug „Freihand“ heißt jetzt **„Stift“**; der normale Schreibmodus darin heißt „Kugelschreiber“.

## [1.21] – 2026-12-02
### Neu
- **Handballen-Schutz:** Im Stift-Modus zeichnen nur Stift und Maus. Ein Finger scrollt, zwei Finger zoomen, die aufgelegte Hand wird ignoriert.
- **Formerkennung per Halten** (wie in OneNote): Am Strichende den Stift kurz still halten, dann erscheint die erkannte Form als Vorschau, Loslassen übernimmt sie. Die Haltezeit ist einstellbar (0,7 bis 3 s, Standard 2 s).

## [1.20] – 2026-12-02
### Neu
- **Stift-Menü** mit Kugelschreiber, Textmarker und Radierer.
- **Formerkennung:** Linien, Kreise, Ellipsen, Rechtecke, Dreiecke und Vierecke werden begradigt.
- **Glättung** gegen Zittern im Strich (aus, leicht, stark).
- Strg+Z holt den Originalstrich zurück.
