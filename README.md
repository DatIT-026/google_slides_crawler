# Google Slides Crawler (GSC)

A browser extension that exports Google Slides images and optional speaker notes into a single A4 PDF for offline study.

![Google Slides Crawler popup](img/gsc_image_1.png)

[Features](#features) | [Quick start](#quick-start) | [How it works](#how-it-works) | [Documentation](#documentation)

## Why GSC?

When studying from online presentations, I wanted to keep the slides and their speaker notes together in a document that I could read offline. GSC automates that process from the presentation's HTML view.

The current extension is a personal project focused on a small export workflow. It does not need a separate backend, database or Google Cloud API key.

## Features

- Detect slide image URLs and speaker notes from the Google Slides HTML presentation page.
- Include or exclude speaker note text using the popup option.
- Create an A4 portrait PDF with numbered slides and wrapped notes. Long notes continue on additional pages.
- Retrieve slide images concurrently with up to 6 workers and preserve their collected order.
- Show export progress and display an image placeholder if a collected image cannot be retrieved or decoded.
- Request a local PDF download using the presentation title as the filename.

## Technology

| Technology | Purpose |
| --- | --- |
| JavaScript | Extraction, export logic and popup state |
| HTML, CSS | Extension popup |
| Manifest V3, Chrome extension APIs | Tab access, script injection and background messaging |
| Canvas | Convert retrieved images to JPEG |
| jsPDF 4.2.1 | Create the PDF |

## Quick start

### Install

1. Clone the repository or download the source code.

   ```bash
   git clone https://github.com/DatIT-026/google_slides_crawler.git
   ```

2. Open `chrome://extensions/` in Chrome or `edge://extensions/` in Microsoft Edge.
3. Enable **Developer mode**, click **Load unpacked**, and select the folder containing `manifest.json`.

No npm installation or build step is required to load the extension.

### Export a presentation

1. Open a Google Slides presentation that you have permission to export.
2. Change the URL from the editing view to the HTML presentation view.

   ```text
   https://docs.google.com/presentation/d/PRESENTATION_ID/edit
   https://docs.google.com/presentation/d/PRESENTATION_ID/htmlpresent
   ```

3. Open the extension popup and wait for the slide count.
4. Choose whether to include slide notes, then click **Export PDF**.
5. Wait for the browser to begin downloading the PDF. Open it and check the slides and notes.

If no slides are found, scroll through the HTML presentation page and reopen the popup. If scanning fails, refresh the page and try again.

## How it works

GSC uses an MVC-style structure to separate the user interface, coordination and export logic.

```mermaid
flowchart LR
    U[User] --> V[Popup]
    V --> E[Slide extractor]
    E --> V
    V --> C[Background service worker]
    C --> P[PDF builder]
    G[Google Slides HTML page and images] --> E
    G --> P
    P --> D[Local PDF download]
    P --> C
    C --> V
```

The popup scans the active tab and passes the extracted data and the selected note option to the background service worker. The worker injects jsPDF, the font data and the PDF builder. The builder runs in the tab, retrieves the images, writes the PDF and sends status messages back to the popup.

## Repository structure

```text
google_slides_crawler/
├── assets/
│   ├── fonts/
│   ├── icons/
│   └── lib/
├── img/
├── src/
│   ├── controller/
│   │   └── background.js
│   ├── model/
│   │   ├── slide_extractor.js
│   │   └── pdf_builder.js
│   └── view/
│       ├── popup.html
│       └── popup.js
├── docs/
├── tests/
├── manifest.json
├── LICENSE
└── README.md
```

## Documentation

| Document | Contents |
| --- | --- |
| [Business analysis](docs/business-analysis.md) | Problem, users, scope, workflow and use case |
| [Requirements](docs/requirements.md) | Functional requirements, business rules, user stories and acceptance criteria |
| [Architecture](docs/architecture.md) | Module responsibilities, sequence diagram and data flow |
| [Test cases](docs/test-cases.md) | Manual test plan, requirement traceability and offline validation |

The documents describe the code in version 1.0.3, rather than a proposed new version. They were prepared retrospectively from the implementation.

## Testing

Run the offline checks with Node.js (no npm dependencies):

```bash
node tests/source-smoke.cjs
```

These checks use simulated Google Slides data and browser APIs with the bundled jsPDF library. They do not replace testing in Chrome or Edge with a real presentation. See the [test cases](docs/test-cases.md) for the manual checklist and current results.

## Current limitations

- Export depends on the HTML presentation layout, image availability and the current browser session.
- Slide content is stored as images. It is not converted into searchable slide text or an editable presentation.
- The slide count is based on collected non-empty image URLs. A slide without an image URL may be omitted; note alignment may be affected.
- Each collected slide starts on a new PDF page. The visible **One slide per page** switch is not wired to the export logic in this version.
- Disabling speaker notes removes their content, but the `Note:` label remains.
- Closing the popup does not itself stop the builder, but closing or navigating away from the presentation tab can interrupt an export. Persistent job tracking is not implemented.

## License and responsible use

Project source uses GNU GPL v3; see [LICENSE](LICENSE) and the original FireHelper Team copyright notices. Third-party libraries and font files have their own terms. The redistribution rights for the bundled Arial font files should be confirmed before distributing a new extension package.

Only export and share presentations when you have permission to do so. GSC is not affiliated with Google.

## Author

**Ha Nguyen Tien Dat** ([DatIT-026](https://github.com/DatIT-026))

Developed independently as a personal project under the FireHelper Team name.
