# Business analysis

[Home](../README.md) | [Requirements](requirements.md) | [Architecture](architecture.md) | [Test cases](test-cases.md)

**Baseline:** GSC 1.0.3, source commit `db8c3f8`.

This document describes the existing extension. It was documented after development from the source code and the project use case. It is not a record of interviews, surveys or client approval.

## 1. Problem statement

A learner who studies from Google Slides may want both the presentation and the associated speaker notes in a single document for later reading. Collecting them manually requires switching between the presentation and the notes, then organizing the content into a readable file.

GSC aims to reduce that manual work by turning the slide images and notes available in the presentation's HTML view into one PDF.

## 2. Objectives

- Give the user one downloadable document for offline study.
- Let the user decide whether notes should be included.
- Keep the collected slide order and provide a readable A4 layout.
- Give the user feedback while the export is in progress and handle an unavailable image without stopping the whole export.

These are design objectives, not measured business results. No time-saving percentage or user adoption metric has been established.

## 3. Users and stakeholders

| Stakeholder | Need or responsibility |
| --- | --- |
| Learner (primary user) | Read slides and optional accompanying notes in one offline document. |
| Presentation owner | Retain control over the use and distribution of their content. The user must have permission to export it. |
| Extension maintainer | Maintain compatibility with the Google Slides HTML page and the browser extension APIs. |

The learner is the only direct actor in the extension. Google Slides is an external content source and the browser provides the download mechanism. There are no separate administrator or authenticated application roles.

## 4. Scope

| In scope | Out of scope |
| --- | --- |
| Scan the active Google Slides HTML presentation tab | Login, account management or a cloud storage service |
| Collect image URLs, note paragraphs and presentation title | Access-control bypass or downloading content without permission |
| Select whether to include speaker note text | OCR, editable slides, animations or embedded video extraction |
| Retrieve slide images and generate one PDF | Slide selection, alternative page arrangement or custom PDF themes |
| Display progress and placeholder for failed image retrieval | Persistent export queue, cancellation, automatic retry or cross-device sync |

## 5. User workflow

A typical manual approach is to open the presentation, gather the content and notes, and assemble a handout. GSC replaces the collection and document assembly steps with a single export action after the user prepares the HTML presentation view.

```mermaid
flowchart TD
    A([Start]) --> B[Open an authorized Google Slides presentation]
    B --> C[Switch to HTML view and open GSC]
    C --> D{Supported page?}
    D -->|No| E[Show URL guidance or invalid page status]
    E --> C
    D -->|Yes| F[Scan slide URLs and notes]
    F --> G{Any image URLs found?}
    G -->|No| H[Show no slides or scan error]
    H --> C
    G -->|Yes| I[Show slide count]
    I --> J[Choose notes option and start export]
    J --> K[Retrieve images]
    K --> L[Build PDF with available images or placeholders]
    L --> M{PDF build successful?}
    M -->|No| N[Show error and retry option]
    N --> J
    M -->|Yes| O[Request browser download]
    O --> P([End])
```

The PDF builder only reports errors that reach its own error handler. A failed script injection or a closed tab may interrupt the flow before the builder can send that status.

## 6. Use case: Export presentation to PDF

| Field | Description |
| --- | --- |
| ID | UC-01 |
| Primary actor | Learner |
| Goal | Save the collected presentation images and optional notes as a PDF. |
| Preconditions | GSC is loaded and enabled; the user can access the presentation and has opened its HTML view. |
| Trigger | The user opens the GSC popup and clicks Export PDF after the slide scan succeeds. |
| Success outcome | The extension requests a browser download of the generated A4 PDF. |
| Related requirements | FR-01 to FR-10 in [Requirements](requirements.md) |

### Main flow

1. The extension checks whether the active tab is a Google Slides presentation in HTML view.
2. The extension scans the page and displays how many image URLs it found.
3. The user chooses whether to include speaker notes.
4. The user clicks **Export PDF**.
5. The extension retrieves the slide images concurrently and reports progress.
6. The extension creates numbered A4 pages and includes note text when enabled.
7. The extension requests a PDF download and reports completion.

### Alternative and exception flows

| Condition | System behavior |
| --- | --- |
| The current page is unsupported or in editing view | Export stays disabled. The popup shows guidance or an invalid page status. |
| No slide URLs are found | The popup asks the user to scroll through the page and retry. |
| The scan fails | The popup asks the user to refresh the page and retry. |
| A collected URL cannot be retrieved or decoded | The corresponding PDF page contains an image placeholder. Export continues. |
| Speaker notes are disabled or empty | No note text is rendered. The existing Note label is still printed. |
| Notes exceed the remaining space | The text continues on additional pages. |
| PDF preparation throws an error in the builder | The popup can show an error and a Retry button while it is open. |

## 7. Success measures for future validation

The following can be measured using a self-created test presentation:

- Whether all collected slide images are present in the expected order.
- Whether the notes option behaves as expected.
- Whether long notes continue without losing text.
- The number of unavailable images and the total time to export.

See the [test plan](test-cases.md). Record observed results before claiming any improvement in efficiency.
