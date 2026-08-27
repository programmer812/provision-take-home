# Provision PDF Annotation Take-Home

## Features completed

- Import and display a local PDF in the browser.
- Navigate between PDF pages.
- Draw two types of rectangular annotations:
  - **Green — Capture:** identifies content that should be processed by OCR.
  - **Red — Ignore:** marks content that should not be captured.
- Store rectangle coordinates as normalized values so annotations remain aligned when the PDF is resized.
- Run English OCR locally on green regions using Tesseract.js.
- Display extracted text alongside its source page.
- Save the original PDF, annotations, and extracted text in IndexedDB.
- Restore the saved project when the application is reopened in the same browser.
- Resize the rendered PDF and annotation overlay responsively with their container.

## Technology

- React and TypeScript
- Vite
- React-PDF / PDF.js for PDF rendering
- SVG for the annotation overlay
- Tesseract.js for client-side OCR
- IndexedDB through `idb` for local persistence

## Running locally

### Requirements

- Node.js
- npm

### Setup

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## How to use

1. Select a PDF from your computer.
2. Choose **Click to capture content** and drag over regions that should be processed by OCR.
3. Choose **Click to ignore content** to mark regions that should not be captured.
4. Use **Previous** and **Next** to annotate other pages.
5. Select **Run OCR** to extract text from the green regions.
6. Select **Save** to persist the PDF, annotations, and extracted text in the browser.
7. Reopen the application in the same browser to restore the saved project.

## Design decisions and tradeoffs

### Local-first storage

The PDF and annotation data are stored in IndexedDB rather than sent to a backend. This keeps the implementation small, allows the application to work without accounts or server infrastructure, and keeps document contents on the user's device during normal use.

The tradeoff is that the saved project is tied to one browser and origin. It will not automatically appear on another device, and clearing browser data can remove it.

### Separate PDF and annotation data

Annotations are stored separately from the original PDF rather than being permanently written into the PDF file. This preserves the original document and makes annotations easy to restore or modify.

The tradeoff is that the marked-up document cannot currently be opened in another PDF viewer with the rectangles included. Exporting a flattened PDF would require an additional PDF-writing step.

### Normalized rectangle coordinates

Rectangle coordinates are stored from `0` to `1` relative to the displayed page instead of as fixed pixels. This keeps annotations aligned across different display sizes and OCR render resolutions.

### Client-side OCR

Tesseract.js runs OCR in a browser worker, so cropped document regions are processed on the client rather than uploaded to an OCR API. A single worker is reused during each OCR run, and each page is rendered only once even when it contains multiple green regions.

The tradeoff is that OCR can be CPU- and memory-intensive, particularly for large PDFs. Accuracy also depends on scan quality, resolution, layout, and language. The current implementation uses English recognition only.

### Manual persistence

Saving is explicit rather than automatic. This keeps persistence behavior predictable and avoids writing a large PDF to IndexedDB after every annotation change.

The tradeoff is that changes made after the last save can be lost if the tab is closed or refreshed.

## Intentionally out of scope

To keep the take-home focused on the requested workflow, I did not add:

- A backend, user accounts, authentication, or cloud synchronization.
- Support for multiple saved PDF projects.
- Sharing projects between browsers or devices.
- Permanent embedding or flattening of annotations into exported PDF bytes.
- Advanced annotation editing such as moving, resizing, undoing, or deleting rectangles.
- OCR cancellation, multiple OCR languages, or manual correction of extracted text.
- Production-grade file validation, storage quotas, or limits for unusually large PDFs.
- Encryption of locally stored documents.
- A comprehensive automated test suite.

These were excluded to prioritize a complete end-to-end implementation of the core import, annotate, OCR, save, and restore flow within the take-home timeframe.

## What I would do next

Given more time, I would prioritize:

1. Add undo, delete, move, and resize controls for annotations.
2. Add stronger PDF validation and explicit limits for file size, page count, annotation count, and rendered canvas dimensions.
3. Add robust error states for invalid PDFs, OCR failures, and IndexedDB quota or availability errors.
4. Add autosave or a visible unsaved-changes indicator.
5. Add a **New document** workflow and support multiple named projects.
6. Add OCR cancellation, language selection, editable OCR results, and confidence indicators.
7. Add export through a PDF-writing library so annotations and extracted text can be included in a downloadable result.
8. Add unit and integration tests for coordinate calculations, page navigation, persistence, OCR state handling, and failure cases.
9. Self-host OCR worker and language assets for more predictable offline operation.
10. If cross-device access became a requirement, add authenticated backend storage while retaining the local-first preview experience.

## Privacy and persistence notes

- PDFs and annotations are stored in the browser's IndexedDB for this application origin.
- No application backend is used by this implementation.
- Browser storage should not be treated as a permanent backup.
- Clearing site data, changing browsers, or using a different device will make the saved project unavailable.
- OCR computation runs locally, although OCR worker or language assets may need to be downloaded and cached by the browser.
