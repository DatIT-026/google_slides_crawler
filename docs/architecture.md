# Architecture

[Home](../README.md) | [Business analysis](business-analysis.md) | [Requirements](requirements.md) | [Test cases](test-cases.md)

**Baseline:** GSC 1.0.3, source commit `db8c3f8`.

## 1. Application structure

GSC is a Manifest V3 extension with an MVC-style folder structure. It is not a strict MVC framework: the popup also handles active-tab validation, slide scanning and user input.

| Layer | File | Responsibility |
| --- | --- | --- |
| View | [popup.html](../src/view/popup.html) | Popup layout, note option, export button and progress display. |
| View controller | [popup.js](../src/view/popup.js) | Checks the active tab, injects the extractor, requests slide data, starts the export and updates the UI. |
| Controller | [background.js](../src/controller/background.js) | Service worker that injects the PDF dependencies and builder, then relays progress messages. |
| Model | [slide_extractor.js](../src/model/slide_extractor.js) | Reads image URLs, note paragraphs, presentation title and the count of collected URLs from the HTML page. |
| Model | [pdf_builder.js](../src/model/pdf_builder.js) | Fetches and converts images, renders document pages and requests a PDF download. |
| Configuration | [manifest.json](../manifest.json) | Registers the popup, service worker, permissions, icons and packaged resources. |

The project has no application database, REST backend or account model. An ERD would not be useful for its current scope.

## 2. Export sequence

```mermaid
sequenceDiagram
    actor U as User
    participant V as Popup
    participant E as Slide extractor
    participant C as Background worker
    participant B as PDF builder
    participant G as Google content
    participant D as Browser download

    U->>V: Open popup on HTML presentation
    V->>E: Inject extractor and send GET_SLIDE_DATA
    E->>G: Read presentation DOM
    E-->>V: URLs, notes, title, count
    V-->>U: Show readiness and slide count
    U->>V: Set note option and click Export PDF
    V->>C: START_EXPORT
    C-->>V: Acknowledge start request
    C->>B: Inject configuration, jsPDF, fonts and builder
    loop Retrieve images with up to 6 workers
        B->>G: Fetch image URL
        G-->>B: Image response or failure
        B-->>C: TAB_PROGRESS
        C-->>V: JOB_UPDATE
    end
    B->>B: Build A4 PDF and render notes
    B->>D: Trigger Blob URL download
    B-->>C: TAB_DONE with filename
    C-->>V: JOB_UPDATE done
    V-->>U: Show completion if popup is open
```

The start acknowledgment does not confirm PDF generation. The worker injects the scripts asynchronously. The completion message is sent after the download is initiated, not after the browser confirms the file was saved to disk.

## 3. Data model

Data is passed between extension components as plain JavaScript objects. It is not stored in a database.

| Field | Type | Meaning |
| --- | --- | --- |
| `urls` | string array | Non-empty URLs from the inline background images of slide sections. |
| `notes` | string array | Trimmed paragraph text from each `div.slide`; paragraphs are separated by line breaks. |
| `title` | string | Presentation title with the Google Slides suffix removed when present. |
| `count` | number | Number of collected non-empty URLs, not a verified total presentation slide count. |
| `includeNotes` | boolean | Whether the builder should render note text. |
| `extensionId` | string | Extension ID used when the builder sends status messages. |

The service worker stores this configuration in `window.__slideGrabberConfig` in the extension's injected script context. The builder creates an array of image results, with each entry containing the JPEG data URL, source width and source height, or `null` for a retrieval failure.

## 4. Messaging

| Message | Sender | Receiver | Purpose |
| --- | --- | --- | --- |
| GET_SLIDE_DATA | Popup | Extractor | Request data from the presentation DOM. |
| START_EXPORT | Popup | Service worker | Send tab ID, extracted data and note preference. |
| TAB_PROGRESS | Builder | Service worker | Report percentage, step and status. |
| TAB_DONE | Builder | Service worker | Report completion of the download initiation and filename. |
| JOB_UPDATE | Service worker | Popup | Relay running, completed or error status. |

## 5. PDF generation details

- The extractor reads `section.slide-content` inline background URLs and `aside.slide-notes p` under `div.slide`. It changes the `showText=0` parameter to `showText=1` where present.
- The builder fetches images with browser credentials included, draws them onto a white canvas and encodes them as JPEG at quality 0.92. Up to 6 worker slots run concurrently. Results are written back at the original URL index.
- jsPDF creates a portrait A4 document (210 x 297 mm). Each collected slide begins on a new page with a slide number and an image or placeholder.
- The builder registers the packaged Arial regular and bold font data if both are available, otherwise it selects Helvetica. Notes are wrapped and can continue onto extra pages.
- Retrieval occupies 0 to 78% of reported progress. The builder then reports 82% for font registration, 85% for document creation, 97% for saving and 100% for completion.
- The builder requests the download via a Blob URL and removes the temporary link. The PDF data is not sent through the background worker.

## 6. Permissions and asset dependencies

| Item | Use |
| --- | --- |
| `activeTab` | Work with the active presentation tab after user interaction. |
| `scripting` | Inject the extractor, configuration and PDF scripts. |
| Google Docs and Googleusercontent host permissions | Read supported presentation pages and retrieve their hosted images. |
| Bundled jsPDF (4.2.1) | Generate and serialize PDF data locally. |
| Bundled Arial font data | Render PDF text with the packaged fonts when available. |
| Google Fonts CSS import | The popup requests Inter externally; its CSS specifies system font fallbacks. |

No GSC-owned server or analytics service appears in the reviewed source. The browser still accesses Google-hosted resources. The DOM selectors and session-dependent retrieval are external dependencies.

## 7. Maintenance notes

- A page with a missing inline image URL can have a different URL count and notes count. Keep the slide and its notes together if the extractor is redesigned.
- The current export is not a persistent job. Duplicate starts, tab navigation and uncaught injection failures need separate handling in a future version.
- The fixed-width image layout may distort unusually tall images.
- The popup version badge reads v1.0 while the manifest version is 1.0.3.
- Before releasing a new extension package, review redistribution permissions for the embedded Arial files. See [Microsoft's font redistribution FAQ](https://learn.microsoft.com/en-us/typography/fonts/font-faq) and the original font terms.

These items describe the current implementation; they are not proposed changes included in this documentation update.
