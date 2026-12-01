# Matching, evidence and limits

ExtractLens compares **observed source-text occurrences** with **visible Markdown-text occurrences**. It is a conservative review aid. `matchedTokens / sourceTokens` describes the checked text, not document accuracy, semantic equivalence, or a probability that the conversion is correct.

## 1. Extract the original text layer

PDF.js reads native PDF text runs. ExtractLens joins adjacent runs using their text positions and line breaks, preserving a map back to each original run. Evidence rectangles use the displayed page's scale-1 viewport coordinates, including page rotation, with the origin at the top left.

PDF content-stream order can differ from visual reading order. A multi-column page, damaged character map, unusual font, ligature, or already-incorrect OCR layer can therefore produce misleading text or candidates. A rectangle covers a whole run and may include surrounding characters. It is a way to find the source, not pixel-level proof of an individual glyph.

Pages without comparable native text and pages where extraction fails are **unverified**. No OCR is attempted. Embedded images, annotations, interactive form values, handwriting, formulas, and table-cell relationships are not checked. Some source content can be invisible or duplicated in a PDF text layer; human review is still needed even when all tokens align.

## 2. Read visible Markdown without rendering it

Marked identifies Markdown grammar. The core maps displayed text back to its original UTF-16 offsets so the UI and reports can point to physical Markdown lines.

- Retain ordinary text, headings, visible link labels, image alternative text, inline code, and code-block contents.
- Exclude link and image destinations, titles, reference definitions, HTML attributes, comments, script/style content, and formatting markers.
- Decode supported HTML entities while retaining the source span. Unsupported named entities are excluded with a warning.
- Preserve original line positions, including CRLF input and astral Unicode characters.

This projection is for matching, not a browser HTML renderer or a sanitizer for displaying Markdown as HTML. The app displays source text as text. Raw Markdown is not executed.

## 3. Align words, then check number occurrences

The core normalizes compatibility glyphs, case, and soft hyphens while mapping normalized characters back to source offsets. CJK characters can serve as word anchors next to a number.

Word alignment uses unique anchors in extraction order and exact longest-common-subsequence alignment within bounded gaps. Matches are monotonic and one-to-one: one target occurrence cannot cover two source occurrences. Reordered or reworded passages can become review candidates even when their meaning was preserved.

Numbers are handled separately. Their sign, decimal/grouping punctuation, and supported unit markers remain significant. An occurrence must be supported by nearby aligned words and a bounded target interval. Repeated numeric values must have balanced occurrence counts and order within that context. A matching value somewhere else in the file is not sufficient.

This still does not establish table structure. For example, two cells whose surrounding extracted words are indistinguishable can evade meaningful row/column verification. Missing context, duplicate rows, pure-number lists, or a number whose local placement cannot be established remain ambiguous. Repeated headings/footers and extra target passages can also make a correctly retained number ambiguous. Conservative ambiguity is intentional.

| Finding | Meaning |
| --- | --- |
| `number` | This normalized numeric text was absent from visible target text |
| `ambiguous` | The same numeric text exists, but this occurrence could not be established in its surrounding context |
| `text` | A run of source words did not align one-to-one; omission, rewording, reordering, or extraction layout may explain it |
| `unverified` | A page has no comparable source text or its extraction failed |

`unmatchedNumericTokens` includes `ambiguousNumericTokens`. A nearby Markdown line is an investigation aid, not a claim that the missing source belongs at exactly that insertion point. Target-only extra text is not reported in this release; this is a source-retention review, not a general bidirectional semantic diff.

## 4. Keep exclusions visible

`ignorePages` excludes named 1-based source pages. `ignorePageEdges` excludes runs wholly within the top or bottom 5% of the displayed page. Runs crossing that boundary remain checked. Both options are explicit, included in saved bindings, and reduce the denominator. Excluded token counts remain visible.

If no checked source tokens remain, coverage is **not measured**, not 100%. Ignoring an image-only page does not make its image content verified; it explicitly removes that page from this review's scope.

## 5. Bind review decisions to the checked pair

The source fingerprint is SHA-256 of the original PDF bytes. The target fingerprint is SHA-256 of the exact UTF-8 encoding of the Markdown text used by the editor/core; a UTF-8 file BOM is removed on text loading. Target line endings and edits remain significant after loading.

A review bundle binds both fingerprints, engine version, options (including target name), and ordered finding IDs. Import restores only valid decisions for the current analysis. It does not trust or display the imported bundle's embedded analysis as a replacement for the current check. Changing inputs, options, or the engine can therefore require a fresh review. Fingerprints prevent accidental misapplication; they are not digital signatures or tamper-proof approval certificates.

Decisions are `open`, `checked`, or `ignored`. Ignoring requires a nonempty reason. Decisions never change matching counts, unverified-page counts, or CLI gate results. Editing Markdown invalidates the current UI result and decisions until the check runs again.

JSON and HTML exports contain names, excerpts, options, and decisions. They are not anonymized. The standalone HTML export is script-free, escapes dynamic text, and has no embedded PDF or remote resources.

## Hard limits

| Resource | Limit |
| --- | ---: |
| PDF bytes | 25 MiB |
| PDF pages | 100 |
| Extracted source text | 200,000 UTF-16 code units |
| Source text runs | 100,000 |
| Markdown text | 400,000 UTF-16 code units |
| Source / target tokens | 50,000 / 100,000 |
| Single token span | 2,048 UTF-16 code units |
| Review findings | 5,000 |
| One ambiguous alignment matrix | 4,000,000 cells |
| Cumulative alignment work | 8,000,000 budget units |
| Evidence rectangles per finding | 64 |
| Rendered canvas | 12,000,000 pixels |
| PDF extraction timeout | 45 seconds |

There are additional bounds on normalized text, Markdown nesting/nodes and numeric windows in `LIMITS`. These limits prevent unbounded ordinary work; they are not a formal isolation guarantee against hostile files or a promise of a fixed execution time on every device. Exceeding a core limit produces an error, not a partial success report. Split the document and its matching target section when necessary.

## What the tests establish

The synthetic fixtures make specific failure classes reproducible. Passing them establishes those regression behaviors, not precision or recall on all PDFs. The included complete native-text demo should have no unaligned source tokens; its image-only page must still remain unverified. Swapped numbers, missing repeated values, hidden Markdown numeric strings, Japanese-adjacent numbers, and exact review mismatches are independently tested.
