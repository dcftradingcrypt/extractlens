# Product rationale and neighboring tools

Research date: **2026-12-02 (UTC+9)**. Repository names, descriptions and stars were collected from the GitHub API; selected official READMEs and issues informed the comparison below. This is a feature/workflow comparison, not a measured performance ranking.

## The workflow we chose

An operator already has a PDF and converted Markdown. They need to investigate missing text without setting up another conversion pipeline. ExtractLens opens that existing pair, identifies conservative candidates, links them to original page evidence, and saves review decisions. Its browser and CLI use the same matching engine.

The combination draws on four observed product patterns in the [Top 100 snapshot](../research/TOP100.ja.md):

| Reference | Observed idea | Applied here |
| --- | --- | --- |
| [Microsoft MarkItDown](https://github.com/microsoft/markitdown), rank 36 | Turn documents into reusable Markdown | Inspect an existing conversion rather than replace the converter |
| [Firecrawl](https://github.com/firecrawl/firecrawl), rank 26 | Make source information usable in automated workflows | A file-pair workflow and machine-readable review evidence |
| [Graphify](https://github.com/Graphify-Labs/graphify), rank 65 | Keep explanations connected to source evidence | Original page rectangles and nearby Markdown lines |
| [Excalidraw](https://github.com/excalidraw/excalidraw), rank 84 | Immediate visual interaction in a browser | A working demo, direct manipulation, and a static local deployment |

These are design inspirations. ExtractLens does not contain those projects' code and is not affiliated with them.

## Existing work we explicitly acknowledge

| Project | What its official materials already provide | ExtractLens's narrower choice |
| --- | --- | --- |
| [ccantore/pdf-to-md](https://github.com/ccantore/pdf-to-md) | Nougat/Docling conversion and OCR fidelity auditing; page/bounding-box findings and persistent resolution state | Bring any existing converter's Markdown into a static browser workspace without installing that conversion stack |
| [maehr/pdf2md](https://github.com/maehr/pdf2md) | Local conversion/OCR workflows, engine choices, page preservation and reporting | Investigate text-layer occurrence alignment after conversion; no OCR or model setup |
| [pdf-to-markdown-benchmark](https://github.com/pdfmarkdownapp/pdf-to-markdown-benchmark) | Difficult fixtures, manually prepared reference answers, and defect ledgers to compare converters | Review a user's own pair without first constructing a full reference answer; this is candidate triage, not a ground-truth benchmark |
| [Firecrawl PDF Inspector](https://github.com/firecrawl/pdf-inspector) | PDF extraction, layout/position inspection, and Markdown tooling | An independent review loop around already-produced Markdown, with decisions and a portable report |

Auditing, page coordinates, local processing, and resolution ledgers already exist. The claim here is a focused combination and accessible workflow, not invention of those individual features. We have not benchmarked overall precision, recall, speed, or adoption against these tools.

## Why not a generic artifact diff?

We also considered comparing ZIP/TAR/npm artifacts before publishing. Existing projects such as [Drydock](https://drydock.org/package-tarball-diff) and [publint](https://github.com/publint/publint) already cover substantial parts of package inspection and release checks. A generic “offline diff + HTML report” did not establish a sufficiently specific user benefit for this release. We chose PDF-to-Markdown review because it supports a concrete before/after demonstration and a clear route back to source evidence.

## Evidence for the problem, and its boundary

[PDF Inspector issue #200](https://github.com/firecrawl/pdf-inspector/issues/200) documented standalone numeric runs disappearing from Markdown while positioned text extraction retained them. The issue was closed with a fix in August 2026. It is evidence that this failure class can occur, not evidence of an unfixed current defect or a prevalence estimate.

Our original synthetic fixture uses different content and numbers. It makes the review workflow reproducible without copying a user's document or claiming to reproduce every internal detail of that bug.

## What would establish stronger evidence later?

Real-world utility would need a consented corpus spanning converters, languages, tables, and page layouts, with independently labeled omissions. Precision and recall should be reported separately for missing numbers, ambiguous numbers, missing text, and unverified pages. Reviewer time and false reassurance matter more than a single token-alignment percentage. Until then, the included tests demonstrate regression behavior on stated cases, not universal accuracy.
