# Bibliotheken von Drittanbietern

Die `index.html` enthält die folgenden fremden Bibliotheken, Sprachdaten und Schriften fest eingebettet. Dadurch läuft die PDF-Werkstatt ohne Internetverbindung. Die Rechte an diesen Bestandteilen liegen bei ihren jeweiligen Urhebern; sie werden unter den unten genannten Lizenzen weitergegeben. Die Lizenzhinweise in den eingebetteten Dateien selbst bleiben unverändert erhalten.

| Bestandteil | Version | Zweck | Urheber | Lizenz |
|---|---|---|---|---|
| [PDF.js](https://github.com/mozilla/pdf.js) (`pdfjs-dist`, inkl. Worker) | 3.11.174 | PDFs anzeigen, Text lesen, Suche | Mozilla Foundation | Apache License 2.0 |
| [pdf-lib](https://github.com/Hopding/pdf-lib) | 1.x | PDFs verändern und speichern | Andrew Dillon | MIT |
| [@pdf-lib/fontkit](https://github.com/Hopding/fontkit) | 1.x | Schriften in PDFs einbetten | Devon Govett und Mitwirkende | MIT |
| [Tesseract.js](https://github.com/naptha/tesseract.js) (inkl. Worker) | 5.1.1 | Texterkennung (OCR) im Browser | Jerome Wu, Kevin Kwok und Mitwirkende | Apache License 2.0 |
| [tesseract.js-core](https://github.com/naptha/tesseract.js-core) (Tesseract OCR als WebAssembly) | 5.x | OCR-Rechenkern | Tesseract-Projekt (ursprünglich HP, später Google) und Mitwirkende | Apache License 2.0 |
| [Tesseract-Sprachdaten](https://github.com/tesseract-ocr/tessdata_fast) `deu`, `eng` | 4.0.0 | Deutsch und Englisch für die OCR | Google und Tesseract-Mitwirkende | Apache License 2.0 |
| [DejaVu Sans](https://dejavu-fonts.github.io/) | 2.37 | Schrift für Sonderzeichen (Ω, ≤, √, Δ …) beim Speichern | Bitstream, Inc.; Tavmjong Bah (Arev); DejaVu-Team | Bitstream-Vera-Lizenz mit Arev-Ergänzung; DejaVu-Änderungen gemeinfrei |

Die Bibliotheken bringen in ihren fertigen Dateien kleinere Hilfsbibliotheken mit (z. B. TypeScript-Hilfsfunktionen von Microsoft unter Apache License 2.0). Deren Lizenzhinweise stehen ebenfalls unverändert in der `index.html`.

Die genauen Versionen von pdf-lib, fontkit und tesseract.js-core sind in den eingebetteten, verkleinerten Dateien nicht vermerkt; angegeben ist deshalb die Hauptversion.

---

## Apache License 2.0

Gilt für PDF.js, Tesseract.js, tesseract.js-core, die Tesseract-Sprachdaten und die Microsoft-Hilfsfunktionen.

Vollständiger Lizenztext: <https://www.apache.org/licenses/LICENSE-2.0>

Kurzfassung des Lizenzhinweises (wie er in den Bibliotheken steht):

```
Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

---

## MIT-Lizenz

Gilt für pdf-lib (Copyright (c) 2019 Andrew Dillon) und @pdf-lib/fontkit (Copyright (c) 2014 Devon Govett).

```
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## DejaVu-Schriften

```
Fonts are (c) Bitstream (see below). DejaVu changes are in public domain.
Glyphs imported from Arev fonts are (c) Tavmjong Bah (see below)
```

Die DejaVu-Schriften stehen unter der Bitstream-Vera-Lizenz (mit der gleichlautenden Arev-Ergänzung). Sie erlaubt Nutzung, Weitergabe und Einbettung, auch in Programme und Dokumente; die Schrift darf nur nicht allein verkauft werden, und veränderte Fassungen dürfen nicht „Bitstream Vera“ oder „DejaVu“ heißen.

Vollständiger Lizenztext: <https://dejavu-fonts.github.io/License.html>

Copyright (c) 2003 by Bitstream, Inc. All Rights Reserved. Bitstream Vera is a trademark of Bitstream, Inc.
Copyright (c) 2006 by Tavmjong Bah. All Rights Reserved.
