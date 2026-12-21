# Folio

[Open Folio](https://krimler.github.io/folio/)

Open a PDF, Word document (.docx), PowerPoint deck (.pptx), EPUB, plain text file or Markdown file. Click a sentence to start listening there.

PDFs keep their original pages. Folio highlights the current sentence in other formats. Word documents and books reflow. Slides use available text and image positions on larger screens and stack on phones. Complex layouts, charts, animations and exact typography may be lost. Use an unlocked file with selectable text.

To dictate a note, turn on **Hands-free**, say “take a note,” then speak. Say “done” on its own to save the note and resume reading. Each note includes a page, slide, chapter or paragraph number and any detected heading. You can also type.

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
```

On Linux, use `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci` to skip the optional GPU download.

The first run downloads a 325 MB speech model and generates six voice previews. Open the local address printed in the terminal and try the sample PDF. Scans need OCR first. Papers with multiple columns or equations can read out of order.

## Privacy

The file stays on your device. The six built-in voices run in the browser. The optional Voice Lab helper processes short passages on the same machine and requires a separate local installation.

Dictation uses on-device recognition when available. Folio asks before using a browser speech service that may send audio off-device.

**Export notes before closing or reloading the tab.** Choose Markdown, plain text, or Print to save a PDF. Removing a document from the session leaves the notes and original file intact.

## Development

- `npm test` runs unit tests.
- `npm run e2e` builds the app and runs Playwright with Chrome. CI uses Chromium.
- `npm run build` writes the static site to `dist/`.

[Architecture decisions](docs/adr) · [Review log](docs/reviews.md) · [MIT license](LICENSE)
