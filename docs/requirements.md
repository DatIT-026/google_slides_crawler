# Requirements

[Home](../README.md) | [Business analysis](business-analysis.md) | [Architecture](architecture.md) | [Test cases](test-cases.md)

**Baseline:** GSC 1.0.3, source commit `db8c3f8`.

The requirements below are a description of the existing system, derived from the implementation. The statements and acceptance criteria are intended to make its expected behavior testable. They are not signed-off client requirements.

## 1. Functional requirements

| ID | Requirement | Acceptance criteria | Source |
| --- | --- | --- | --- |
| FR-01 | Validate the active presentation page. | Given an unsupported page or a Google Slides URL without `/htmlpresent`, Export PDF remains disabled and the popup displays guidance. | [popup.js](../src/view/popup.js#L78-L93) |
| FR-02 | Extract slide data from the HTML view. | Given a readable HTML presentation with non-empty inline slide image URLs, the extractor returns those URLs, note paragraphs, title and URL count. | [slide_extractor.js](../src/model/slide_extractor.js#L22-L49) |
| FR-03 | Display readiness and handle scan failure. | Given a non-zero URL count, show the count and enable Export PDF. Given no data or a scan error, keep export disabled and show a retry instruction. | [popup.js](../src/view/popup.js#L95-L121) |
| FR-04 | Let the user choose whether note text is included. | Notes are enabled by default. When the option is disabled, the generated PDF does not include their text; the Note label remains. | [popup.html](../src/view/popup.html#L342-L349), [popup.js](../src/view/popup.js#L125-L131), [pdf_builder.js](../src/model/pdf_builder.js#L200-L206) |
| FR-05 | Retrieve collected slide images and preserve their order. | With valid image URLs, fetch and decode the images, convert them to JPEG and keep the image result at its original collected URL index, even if requests finish in a different order. | [pdf_builder.js](../src/model/pdf_builder.js#L28-L66) |
| FR-06 | Create a structured A4 PDF. | For each collected URL, begin a portrait A4 page with a sequential slide heading, the retrieved image or a placeholder, and the note section. | [pdf_builder.js](../src/model/pdf_builder.js#L126-L207) |
| FR-07 | Format speaker notes and continue long text. | Given included non-empty notes, wrap text to the usable page width, justify non-final paragraph lines and continue on another page when the bottom boundary is reached. | [pdf_builder.js](../src/model/pdf_builder.js#L68-L124) |
| FR-08 | Handle an unavailable image. | Given a collected URL that fails retrieval or decoding, render `[Image unavailable]` in its place and continue processing the remaining slides. | [pdf_builder.js](../src/model/pdf_builder.js#L28-L66), [pdf_builder.js](../src/model/pdf_builder.js#L178-L193) |
| FR-09 | Report export progress and completion or builder error. | While the popup receives running status, show the progress percentage and disable the export button. On completion, show 100% and Export Again; on builder error, show an error and Retry. | [background.js](../src/controller/background.js#L22-L48), [popup.js](../src/view/popup.js#L44-L75), [pdf_builder.js](../src/model/pdf_builder.js#L209-L223) |
| FR-10 | Download the generated PDF. | Use the presentation title or `slides` as a filename base, replace restricted characters, truncate the base to 80 characters, append `.pdf`, and initiate a download using a temporary Blob URL. | [pdf_builder.js](../src/model/pdf_builder.js#L209-L219) |

## 2. Business rules

These rules define the behavior visible to the user. Technical implementation constraints are listed separately.

| ID | Rule | Related FR |
| --- | --- | --- |
| BR-01 | Export is available only after the popup accepts the page and finds at least one slide image URL. | FR-01, FR-03 |
| BR-02 | Speaker note text is optional and enabled by default. Empty notes are allowed. | FR-04 |
| BR-03 | A separate PDF page begins for each collected slide image URL, in collection order. Long notes may add continuation pages. | FR-06, FR-07 |
| BR-04 | A failed image retrieval must not prevent available slides from being exported. | FR-08 |
| BR-05 | The Export PDF button is disabled in the open popup while it receives a running status. A new export can be started after completion. | FR-09 |
| BR-06 | The document is saved as a PDF named from the presentation title, with a fallback name when no title is available. | FR-10 |

BR-05 does not imply a global export lock. Reopening the popup or starting another job can cause overlapping exports; no persistent job registry is implemented.

## 3. User stories

| ID | User story | Acceptance criteria | Related FR |
| --- | --- | --- | --- |
| US-01 | As a learner, I want to see whether a presentation is ready, so that I know when I can export it. | Given the supported page and collected URLs, show the count and enable export. Otherwise, explain why the scan cannot proceed. | FR-01, FR-02, FR-03 |
| US-02 | As a learner, I want to include or exclude notes, so that I can choose the type of study document I need. | Given notes on, include the available note text. Given notes off, omit that text. | FR-04, FR-07 |
| US-03 | As a learner, I want slides arranged in a readable PDF, so that I can review them offline. | Given a successful export, the collected slide order is preserved, pages use portrait A4 and long notes can continue onto another page. | FR-05, FR-06, FR-07, FR-10 |
| US-04 | As a learner, I want feedback when the export takes time or an image is unavailable, so that I know what happened. | Given a running job and an open popup, show progress. Given an image failure, use a placeholder. Given a caught builder error, show a retry option. | FR-08, FR-09 |

## 4. Non-functional requirements and constraints

| ID | Area | Current design or constraint |
| --- | --- | --- |
| NFR-01 | Performance | Up to 6 retrieval workers; no guaranteed export time or performance benchmark. All retrieved images are kept in memory until the PDF is built. |
| NFR-02 | Usability | A popup shows readiness, notes preference, progress and export actions. The user must prepare the HTML view manually. |
| NFR-03 | Reliability | Failed image retrieval produces a placeholder. No persistent job state, timeout policy or automatic retry is implemented. |
| NFR-04 | Compatibility | Manifest V3 extension designed for Chromium-based browsers. Extraction depends on Google Slides HTML selectors and usable image URLs. Browser compatibility must be validated in a live session. |
| NFR-05 | Data handling | Processing takes place in the browser. No GSC backend, database or user account is implemented. Network access to Google-hosted content is still required during export. |
| NFR-06 | Maintainability | Popup, service worker, extractor and PDF builder are separate source modules in an MVC-style layout. |

## 5. Gaps between the intended workflow and current behavior

| ID | Observation | Effect |
| --- | --- | --- |
| GAP-01 | The `opt-onepage` checkbox is present in HTML but is never read by the export handler. | Turning it off does not change the PDF layout. |
| GAP-02 | Image URLs are filtered independently of the array of note text. | Slides without a collected URL may be omitted and subsequent notes may no longer align with the correct slide. This is different from an image fetch failure. |
| GAP-03 | The Note label is written unconditionally. | It remains visible even when the notes option is disabled or notes are empty. |
| GAP-04 | Script injection in the background worker lacks an outer error handler and exports have no persistent job ID. | A failed injection may leave the popup waiting; closing and reopening the popup may lose status or allow another export. |
| GAP-05 | The builder sets a fixed image width and caps the image height. | Very tall images can be compressed vertically instead of being fitted proportionally. |

These are known implementation limits, not completed features or reported user incidents. No behavior is changed by this documentation update.
