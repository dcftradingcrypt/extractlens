# Synthetic review fixtures

All names, prose and values here were invented for ExtractLens. These files are safe demonstration material, not real operational reports.

## Start with the demo

Open `demo.pdf` with `demo.md`. The Markdown deliberately omits **842** from the intake-check metric and a short handover paragraph on page 1. Page 3 is entirely an image, so it remains **unverified** even when the target contains its visible words. `manifest.json` records the intended changes.

Replace the Markdown with `demo-complete.md` to check the repaired text. The value **480** on page 1 is drawn as adjacent native PDF runs, `4` and `80`, with different font weights. It should be read as a single value. The complete Markdown is a reference transcript for this fixture, not proof of visual, table or semantic correctness.

## Smaller edge cases

| PDF | Markdown | What to inspect |
| --- | --- | --- |
| `numbers.pdf` | `numbers-complete.md` | Repeated values, signed numbers, decimal comma/dot and percent signs. |
| `numbers.pdf` | `numbers-swapped.md` | Two values move between rows; the minus, decimal point and percent sign also change. |
| `numbers.pdf` | `numbers-missing-repeat.md` | One of two `40` occurrences disappears. The remaining occurrence must not be counted twice. |
| `rotated.pdf` | `rotated.md` | A page rotated 90 degrees, including a native numeric value and its highlight coordinates. |
| `cjk.pdf` | `cjk.md` | Native Japanese text using a CID font. Character coverage is not a language or meaning check. |
| `scanned.pdf` | `scanned.md` | A PDF with only pixels and no native text layer. It must remain unverified. |
| `encrypted.pdf` | — | A password-protected synthetic PDF; the fixture password is `extractlens-demo`. |
| `malformed.pdf` | — | Intentionally broken PDF bytes, for testing a clear failure. |

Exact text-finding grouping can change with alignment improvements. Missing numeric occurrences, unverified pages and failures must remain visible; the manifest does not promise an exact total finding count.

## Rebuild

The fixture generator requires Python packages `reportlab`, `Pillow`, and `pypdf`, plus DejaVu fonts at `/usr/share/fonts/truetype/dejavu`. These are development dependencies only.

```sh
python scripts/make-fixtures.py
```

PDF content is generated locally. There are no downloads or external services. A PDF encryption implementation may produce different encrypted bytes between runs; the generator refreshes the recorded file hashes.
