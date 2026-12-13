# Drittanbieter-Software

Die PDF-Werkstatt enthält im Ordner `lib\` folgende fremde Bibliotheken und Daten. Sie werden unverändert
mitgeliefert (teilweise als Text in `window.PW_LIB` verpackt, damit die App per Doppelklick ohne Server startet).
Die Lizenzhinweise in den Dateien selbst bleiben erhalten.

| Datei(en) in `lib\` | Projekt | Version | Lizenz |
|---|---|---|---|
| `pdf.min.js`, `pdf.worker.js` | [PDF.js](https://github.com/mozilla/pdf.js) (Mozilla Foundation) | 3.11.174 | Apache-2.0 |
| `pdf-lib.min.js` | [pdf-lib](https://github.com/Hopding/pdf-lib) (Andrew Dillon) | 1.x | MIT |
| `fontkit.min.js` | [@pdf-lib/fontkit](https://github.com/Hopding/fontkit) (Devon Govett, Andrew Dillon) | 1.x | MIT |
| `tesseract.min.js`, `tesseract-worker.js` | [Tesseract.js](https://github.com/naptha/tesseract.js) | 5.1.1 | Apache-2.0 |
| `tesseract-kern.js` | [tesseract.js-core](https://github.com/naptha/tesseract.js-core) (Tesseract OCR + Leptonica als WebAssembly) | 5.x | Apache-2.0 (Tesseract), BSD-2-Clause-ähnlich (Leptonica) |
| `sprache-deu.js`, `sprache-eng.js` | [tessdata](https://github.com/tesseract-ocr/tessdata) Sprachdaten Deutsch/Englisch (4.0.0_best_int) | 4.0.0 | Apache-2.0 |
| `schrift.js` | [DejaVu Sans](https://dejavu-fonts.github.io/) (Schrift für übersetzte und Unicode-Texte) | 2.x | Bitstream-Vera-Lizenz, DejaVu-Änderungen gemeinfrei |
| `paddle-ort.js` | [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (Microsoft) | 1.23 | MIT |
| `paddle-modelle.js` | [PP-OCRv6 small](https://github.com/PaddlePaddle/PaddleOCR) (PaddlePaddle), ONNX-Fassung von [RapidOCR](https://github.com/RapidAI/RapidOCR) | 6 | Apache-2.0 |
| `scanic.js` | scanic (marquaye, npm-Paket `scanic`), Blatterkennung in „Foto zu PDF“ | x | MIT (`scanic-LIZENZ.txt`) |

Die mit „x“ angegebenen Versionen ließen sich aus den minimierten Dateien nicht genau auslesen.

## Lizenztexte

- Apache-2.0: https://www.apache.org/licenses/LICENSE-2.0
- MIT: https://opensource.org/license/mit
- Leptonica: https://github.com/DanBloomberg/leptonica/blob/master/leptonica-license.txt
- DejaVu / Bitstream Vera: https://dejavu-fonts.github.io/License.html
