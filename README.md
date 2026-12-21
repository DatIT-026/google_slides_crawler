# Google Slides Crawler (GSC)

GSC is a browser extension for Chrome and Microsoft Edge that saves a Google Slides presentation as a single A4 PDF. For offline study, the PDF can include speaker notes below each slide.

[Quick start](#quick-start) · [Documentation](#documentation) · [How it works](#how-it-works) · [Testing](#testing) · [Known limitations](#known-limitations)

![Google Slides Crawler popup with export options](img/gsc_image_1.png)

## Quick start

### Install the extension

1. Download `google-slides-crawler-v1.0.zip` from [Releases](https://github.com/DatIT-026/google_slides_crawler/releases/tag/v1.0) and extract it.
2. Open `chrome://extensions/` in Chrome or `edge://extensions/` in Edge.
3. Enable **Developer mode**, click **Load unpacked** and select the extracted `gsc-ext-v1` folder containing `manifest.json`.

To run the extension from source, clone the repository and select the repository root in step 3. No build step or npm install is required.

```bash
git clone https://github.com/DatIT-026/google_slides_crawler.git
```

### Export a presentation

1. Open a presentation that you have permission to export.
2. In the address bar, replace `/edit` and everything after it with `/htmlpresent`, then press **Enter**.

   ```text
   https://docs.google.com/presentation/d/PRESENTATION_ID/edit#slide=id.p
   https://docs.google.com/presentation/d/PRESENTATION_ID/htmlpresent
   ```

3. Open the GSC popup and check the slide count. If it looks low, scroll through the presentation and reopen the popup.
4. Leave **Include slide notes** checked to keep speaker notes, or clear it to omit them.
5. Click **Export PDF**. Keep the presentation tab open until the download starts.

The popup shows export progress. GSC uses the presentation title as the PDF filename. Each numbered slide starts on a new portrait page, and long notes continue on additional pages.

## Documentation

These documents describe GSC 1.0.3. The requirements were documented after the initial implementation.

| Document | Contents |
| --- | --- |
| [Business analysis](docs/business-analysis.md) | Study needs, project scope and the export workflow |
| [Requirements](docs/requirements.md) | User stories, business rules and acceptance criteria |
| [Test cases](docs/test-cases.md) | Manual checks, test results and links to requirements |
| [Architecture](docs/architecture.md) | Module responsibilities, data flow and sequence diagram |

## How it works

GSC builds the PDF in the presentation tab. It needs access to the slide images during export, but the downloaded PDF can be read offline. No separate backend, database or Google Cloud API key is required.

```mermaid
flowchart TD
    A[Open the popup] --> B[Read slide URLs and notes from the HTML view]
    B --> C{Any slide URLs found?}
    C -->|No| D[Keep export disabled]
    C -->|Yes| E[Show slide count]
    E --> F[Choose whether to include notes and click Export PDF]
    F --> G[Fetch slide images]
    G --> H[Build the PDF in slide order]
    H --> J[Start the download]
```

The JavaScript code follows an MVC-style structure.

- **View** (`src/view/`) displays the slide count, export options and progress in the HTML popup.
- **Controller** (`src/controller/background.js`) loads the PDF scripts into the active tab and relays progress updates to the popup using Manifest V3 extension APIs.
- **Model** (`src/model/`) extracts slide data and builds the PDF. The builder fetches images with up to six concurrent workers, converts them to JPEG with Canvas and assembles the pages in order with jsPDF.

## Testing

Run the offline checks from the repository root with Node.js. The release ZIP does not include the test suite.

```bash
node tests/source-smoke.cjs
```

The checks use the bundled jsPDF library with simulated slide data, image requests and browser APIs. Use the [manual test cases](docs/test-cases.md) to verify the extension with a real presentation in Chrome or Edge.

## Known limitations

| Situation | What happens in GSC 1.0.3 |
| --- | --- |
| A slide has no image URL in the HTML view | GSC skips the slide. Later notes may appear under the wrong slides. |
| An image URL exists but the image fails to load or decode | The PDF shows `[Image unavailable]` in place of the image and keeps the slide in sequence. |
| **Include slide notes** is off | The note text is omitted, but the `Note:` label remains. |
| **One slide per page** is off | The switch has no effect. Each slide still starts on a new page. |
| The presentation tab closes or navigates away | The export may stop. Closing only the popup leaves the export running. |

Slide text is part of the exported image and cannot be searched as PDF text. Changes to the Google Slides HTML layout may affect slide detection.

## License and responsible use

The project source is available under the [GNU General Public License](LICENSE). See the FireHelper Team copyright notices in the source files. Third-party libraries and fonts have separate terms. Check redistribution rights for the bundled Arial fonts before distributing a new package.

Only export and share presentations with permission. GSC is not affiliated with Google.

## Author

[Ha Nguyen Tien Dat](https://github.com/DatIT-026) developed GSC independently under the name FireHelper Team.
