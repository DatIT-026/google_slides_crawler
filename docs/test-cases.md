# Test cases and traceability

[Home](../README.md) | [Requirements](requirements.md) | [Architecture](architecture.md)

**Baseline:** GSC 1.0.3, source commit `db8c3f8`.

## 1. Manual test plan

Use your own test presentation or one that you have permission to export. A useful fixture contains at least three numbered slides, a slide without notes, a slide with multiple paragraphs, and a slide with a long note. Use a distinct note for each slide so that misalignment is easy to spot.

| ID | Related FR | Scenario and steps | Expected result | Live browser result |
| --- | --- | --- | --- | --- |
| TC-01 | FR-01 | Open GSC on a non-Google-Slides page. | Export is disabled and the popup identifies the invalid page. | Not run |
| TC-02 | FR-01 | Open a Google Slides `/edit` URL, then reopen at `/htmlpresent`. | Editing view is rejected. HTML view can be scanned. | Not run |
| TC-03 | FR-02, FR-03 | Open the test presentation in HTML view and open GSC. Compare its detected count with collected slide image URLs. | The count is displayed and Export PDF is enabled when at least one URL is found. | Not run |
| TC-04 | FR-03 | In a controlled HTML fixture with no inline image URL, try to scan. | No slides found is shown and export stays disabled. | Not run |
| TC-05 | FR-04, FR-06, FR-10 | Keep notes enabled and export a three-slide presentation with short notes. | An A4 PDF is downloaded with numbered slides and the corresponding note text. | Not run |
| TC-06 | FR-04, FR-06 | Turn notes off, then export the same presentation. | The slide pages remain; note text is absent. The current Note label remains. | Not run |
| TC-07 | FR-05, FR-06 | Export a presentation with distinct numbered images. Compare the PDF against the HTML presentation. | Collected slide order is preserved. | Not run |
| TC-08 | FR-07 | Export a slide containing a long note with multiple paragraphs. | Note text wraps and continues onto another page when needed, with no missing paragraphs. | Not run |
| TC-09 | FR-08 | In a controlled fixture, make one collected image request fail while other URLs remain accessible. | PDF contains an image placeholder for the failed request and includes the other slides. | Not run |
| TC-10 | FR-09 | Keep the popup open during export. Observe the progress and button states. | Running progress appears; the button is disabled during export and becomes Export Again on completion. | Not run |
| TC-11 | FR-09 | In a controlled test, cause a PDF builder error after it has started. | The open popup shows an error and Retry. | Not run |
| TC-12 | FR-10 | Export a title with restricted filename characters, e.g. `Study: notes`. | Download is requested with a sanitized filename ending in `.pdf`. | Not run |

For TC-04, TC-09 and TC-11, use controlled local or mocked fixtures rather than changing a third-party presentation or its permissions.

## 2. Offline verification

A lightweight script runs nine checks against the existing source. It uses simulated DOM, browser messaging and image requests but the real bundled jsPDF and font registration logic. The image pixels are a small synthetic JPEG fixture.

```bash
node tests/source-smoke.cjs
```

An optional path specifies where generated test PDFs are written:

```bash
node tests/source-smoke.cjs ./test-output
```

Use a directory outside the repository if you do not want to track generated PDFs.

| ID | Related FR | Check | Result |
| --- | --- | --- | --- |
| OFF-01 | FR-02 | URL extraction, showText parameter, note text, title and count | Pass |
| OFF-02 | FR-02, FR-03 | Extractor returns zero URLs for empty inline image background | Pass |
| OFF-03 | FR-01 | Popup rejects unsupported page and editing view | Pass |
| OFF-04 | FR-03 | Popup handles empty scan data and scan failure | Pass |
| OFF-05 | FR-04, FR-09 | Popup sends note preference and updates progress, errors and completion | Pass |
| OFF-06 | FR-06, FR-08, FR-09, FR-10 | Real A4 PDF creation with two retrieved images, one failed image and sanitized filename | Pass |
| OFF-07 | FR-04, FR-06 | Notes-disabled PDF excludes note text, retains label and has two pages | Pass |
| OFF-08 | FR-07 | Long-note PDF includes the final paragraph and creates continuation pages | Pass |
| OFF-09 | FR-05, FR-06 | Nine simulated URLs with a maximum of six concurrent fetches produce nine slide pages | Pass |

These results were obtained from the archived source with Node.js v24.24.0. All four generated PDF fixtures were also opened for text and page-size inspection:

| Fixture | Observed result |
| --- | --- |
| notes-on.pdf | 3 A4 pages; the unavailable image message and all three note texts were present. |
| notes-off.pdf | 2 A4 pages; note content was absent, but the Note labels remained. |
| long-notes.pdf | 4 A4 pages for one slide with 120 short note paragraphs. Paragraph 120 was present. |
| concurrency.pdf | 9 A4 pages with sequential slide headings and corresponding note text. |

The results demonstrate the code paths under controlled conditions. They do not prove extraction against the current Google Slides DOM, real image fetching, download permissions or full browser integration. The browser-specific scenarios above remain open until tested.

## 3. Record a live result

For each manual test, record the date, browser and version, input presentation, notes setting, actual result and pass/fail. Keep only screenshots and PDF samples that you have permission to share.

Suggested additional measurements:

- Number of URLs detected vs. number of slides in the source presentation.
- Number of pages, failed images and note alignment in the generated PDF.
- Export duration for a known presentation.

Do not treat the slide count, concurrency limit or synthetic test cases as a measured improvement in performance or actual usage.
