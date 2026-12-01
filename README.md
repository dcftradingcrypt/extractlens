# ExtractLens

**See what your PDF-to-Markdown conversion left behind — on the original page.**

[Open the live app](https://dcftradingcrypt.github.io/extractlens/) · [日本語](README.ja.md) · [How matching works](docs/matching.md) · [Top 100 research](research/TOP100.ja.md)

Drop in an original PDF and Markdown from your existing converter. ExtractLens points to unaligned words and number occurrences, shows their source page, and lets you record what you checked. Your documents are processed in your browser. There is no account, API key, document upload endpoint, analytics, or paid model call.

![ExtractLens live app: missing 842 highlighted on the original PDF beside the Markdown review](docs/screenshot-en.jpg)

## Try a real example

1. Open the app and choose **Try a sample**.
2. Inspect the missing `842` and the omitted handover sentence. Selecting a finding highlights the corresponding PDF text run and jumps to a nearby Markdown line.
3. Notice the third page: it contains an image with no extractable text. It stays **unverified**, even when a Markdown transcript exists.
4. Edit the Markdown, run the check again, and export a review JSON or a standalone HTML report.

The [original PDF](examples/demo.pdf), [deliberately incomplete Markdown](examples/demo.md), and [complete native-text version](examples/demo-complete.md) are included. The image-only page still needs manual review in the complete version.

## What you get

| Task | ExtractLens behavior |
| --- | --- |
| Find text that did not align | One-to-one text alignment with separate number candidates; a repeated number cannot cover several occurrences |
| Investigate a finding | Original PDF page, text-run rectangles, source excerpt, and nearby physical Markdown line |
| Handle uncertainty | Separate missing-number, ambiguous-number, text, and unverified-page findings |
| Review the result | Open, checked, or ignored decisions; ignoring requires a reason |
| Continue later | Review JSON binds decisions to both input fingerprints, comparison options, engine version, and finding IDs |
| Share evidence | A script-free HTML report containing names, excerpts, counts, scope, and decisions |
| Use a pipeline | Node CLI and the same deterministic matching engine as the browser |
| Keep files local | Static app, local PDF.js worker and assets, no remote parser or model |

**A match is text evidence, not proof that a conversion is correct.** ExtractLens does not perform OCR, convert files, validate calculations, establish table-cell relationships, or assess meaning. It does not prove the reading order, image descriptions, formulas, or the quality of an existing OCR text layer. A malformed PDF can fail extraction; a damaged text layer can create misleading candidates. See [scope and limits](docs/matching.md).

## Run locally

Requires Node.js **22.13 or newer** with npm. The first install downloads the pinned dependencies.

```sh
git clone https://github.com/dcftradingcrypt/extractlens.git
cd extractlens
npm ci
npm start
```

Open <http://127.0.0.1:4174>. After installation, the app uses files from this local server. No CDN is required. Run `npm run build` to produce `dist/` for any static host. Use an HTTP server or HTTPS host; opening `index.html` directly with `file://` is not supported.

The hosted app downloads its own static assets from GitHub Pages. Imported PDF and Markdown contents are not sent to the host. No document or review is saved automatically: export what you want to keep before closing the page.

## CLI

From the cloned repository:

```sh
# Human-readable review summary
node bin/extractlens.mjs check examples/demo.pdf examples/demo.md

# Complete portable review bundle
node bin/extractlens.mjs check examples/demo.pdf examples/demo.md --format json --output review.json

# Restore the same decisions and create a shareable report
node bin/extractlens.mjs check examples/demo.pdf examples/demo.md --reviews review.json --format html --output review.html

# Fail a pipeline if any number occurrence could not be confidently aligned
node bin/extractlens.mjs check examples/demo.pdf examples/demo.md --fail-on numbers
```

Run `node bin/extractlens.mjs --help` for every option. `npm link` optionally installs the `extractlens` command from this checkout. This repository is the distribution source; the project does not require an npm registry release.

| Exit code | Meaning |
| --- | --- |
| `0` | Check completed and the selected gate did not trigger; this is not an accuracy certificate |
| `1` | The requested `--fail-on numbers`, `any`, or `unverified` condition was present |
| `2` | Invalid input, unsupported limit, or an execution error |

The default gate is `never`. Review decisions do not change matching counts or gate results. Exclusions are explicit comparison options and are saved with the report. Existing output files are protected unless `--force` is passed; input files cannot be overwritten.

## Practical boundaries

- Up to **25 MiB / 100 pages / 200,000 extracted PDF characters** and **400,000 Markdown characters**.
- Native PDF text runs are the source of evidence. Rectangles cover whole runs; they are not guaranteed character-perfect boxes.
- Matching normalizes case, compatibility glyphs, and soft hyphens. Numeric signs, decimal punctuation, and percent signs are retained.
- Markdown links' destinations, HTML attributes, comments, script/style blocks, and formatting syntax do not supply matching words. Visible link text, image alt text, and code contents do.
- An identical number elsewhere in the file is insufficient when nearby word alignment does not support the occurrence. Pure-number text without word context remains ambiguous.
- Large or heavily reordered comparisons can exceed the bounded alignment budget. They fail explicitly instead of returning a partial “clean” report.
- Reports contain document names and excerpts. Review them before sharing. Importing a report restores decisions only; it does not execute or trust embedded analysis.

## Development

```sh
npm ci
npm test
npm run build
```

Tests cover actual PDF extraction, split numeric text runs, Japanese text, rotated pages, image-only and password-protected PDFs, missing and swapped number occurrences, Markdown masking, exact review bindings, report escaping, CLI output safety, and explicit limits. Synthetic fixture sources and their intended defects are documented in [examples/README.md](examples/README.md). The test suite is a regression suite, not a benchmark of real-world precision or recall.

The app has an English/Japanese UI, keyboard-accessible controls, responsive panes, deterministic findings, and stale-result invalidation after editing. See [contribution guide](CONTRIBUTING.md) for useful fixtures to add.

## Why this exists

Converters make documents easier to feed into search and AI systems. Reviewing their output is a separate job. A real, subsequently fixed [PDF Inspector issue](https://github.com/firecrawl/pdf-inspector/issues/200) showed how separately positioned digit runs could disappear from Markdown while remaining in positioned text extraction. That failure class motivated our synthetic demo; it is **not a claim that the current converter still has the bug**.

Existing tools already offer conversion audits and benchmark ledgers. ExtractLens focuses on **an existing PDF + any converter's Markdown, opened directly in a local browser review workspace**. Read the [comparison and product rationale](docs/positioning.md) for acknowledged overlap and tradeoffs. No universal superiority, adoption forecast, or star-count guarantee is claimed.

## License

MIT for ExtractLens code. Dependencies retain their own licenses; see [third-party notices](THIRD_PARTY_NOTICES.md).
