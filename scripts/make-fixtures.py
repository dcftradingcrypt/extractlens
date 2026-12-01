#!/usr/bin/env python3
"""Build wholly synthetic PDFs and Markdown for ExtractLens.

Development dependencies: reportlab, Pillow, pypdf and DejaVu fonts.
No network requests, downloaded documents, or personal data are involved.
Run from any directory: python scripts/make-fixtures.py
"""

from __future__ import annotations

import hashlib
import io
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfReader, PdfWriter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "examples"
FONTS = Path("/usr/share/fonts/truetype/dejavu")
WIDTH, HEIGHT = A4
MARGIN = 44
CONTENT = WIDTH - 2 * MARGIN
INK = colors.HexColor("#172D3D")
MUTED = colors.HexColor("#516574")
TEAL = colors.HexColor("#087F7A")
LINE = colors.HexColor("#D6E2E5")
PALE = colors.HexColor("#F1F7F6")
OMITTED_PARAGRAPH = (
    "Hold the fallback queue open until the regional leads sign the handover note."
)


def register_fonts() -> None:
    for face, filename in (("Body", "DejaVuSans.ttf"),
                           ("Bold", "DejaVuSans-Bold.ttf"),
                           ("Mono", "DejaVuSansMono.ttf")):
        path = FONTS / filename
        if not path.is_file():
            raise SystemExit(f"Missing fixture font: {path}")
        pdfmetrics.registerFont(TTFont(face, str(path)))
    pdfmetrics.registerFont(UnicodeCIDFont("HeiseiKakuGo-W5"))


def new_canvas(path: Path | io.BytesIO) -> canvas.Canvas:
    result = canvas.Canvas(str(path) if isinstance(path, Path) else path,
                           pagesize=A4, invariant=1, pageCompression=1)
    result.setTitle("ExtractLens synthetic fixture")
    result.setAuthor("ExtractLens contributors")
    result.setSubject("Fabricated data for conversion review; not an actual report")
    return result


def text(c: canvas.Canvas, value: str, x: float, y: float,
         size: float = 10.5, font: str = "Body", color=INK) -> None:
    c.setFillColor(color)
    c.setFont(font, size)
    c.drawString(x, y, value)


def paragraph(c: canvas.Canvas, value: str, x: float, y: float,
              width: float = CONTENT, size: float = 10.5,
              leading: float = 16, color=INK) -> float:
    line = ""
    for word in value.split():
        proposed = f"{line} {word}".strip()
        if line and pdfmetrics.stringWidth(proposed, "Body", size) > width:
            text(c, line, x, y, size=size, color=color)
            y -= leading
            line = word
        else:
            line = proposed
    if line:
        text(c, line, x, y, size=size, color=color)
    return y - leading


def header(c: canvas.Canvas, label: str, title: str, subtitle: str) -> None:
    c.setFillColor(TEAL)
    c.rect(MARGIN, HEIGHT - 55, 24, 4, fill=1, stroke=0)
    text(c, label, MARGIN + 34, HEIGHT - 55, 9, "Bold", TEAL)
    text(c, "SYNTHETIC REVIEW COPY", MARGIN, HEIGHT - 87, 8, "Bold", MUTED)
    text(c, title, MARGIN, HEIGHT - 124, 27, "Bold")
    text(c, subtitle, MARGIN, HEIGHT - 147, 10, color=MUTED)
    c.setStrokeColor(LINE)
    c.line(MARGIN, HEIGHT - 165, WIDTH - MARGIN, HEIGHT - 165)


def footer(c: canvas.Canvas, page: int) -> None:
    c.setStrokeColor(LINE)
    c.line(MARGIN, 57, WIDTH - MARGIN, 57)
    text(c, f"Synthetic example / Native text / Page {page}", MARGIN, 39,
         size=8, color=MUTED)


def table(c: canvas.Canvas, headings: list[str], rows: list[list[str]],
          y: float, widths: list[float], row_height: float = 32) -> float:
    c.setFillColor(PALE)
    c.rect(MARGIN, y - row_height, CONTENT, row_height, fill=1, stroke=0)
    for row_index, row in enumerate([headings, *rows]):
        baseline = y - row_height * row_index - 20
        x = MARGIN + 12
        for column, value in enumerate(row):
            text(c, value, x, baseline, 9.5,
                 "Bold" if row_index == 0 else "Body")
            x += widths[column]
        c.setStrokeColor(LINE)
        c.line(MARGIN, y - row_height * (row_index + 1),
               WIDTH - MARGIN, y - row_height * (row_index + 1))
    return y - row_height * (len(rows) + 1)


def raster_attachment() -> Image.Image:
    """All type on this sheet is pixels, deliberately with no PDF text layer."""
    image = Image.new("RGB", (1191, 1684), "#F5F4EE")
    draw = ImageDraw.Draw(image)
    font = lambda size, bold=False: ImageFont.truetype(
        str(FONTS / ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf")), size)
    draw.rounded_rectangle((70, 64, 1121, 1608), radius=10, fill="#FFFFFF",
                           outline="#D8DDD8", width=2)
    draw.rectangle((115, 115, 164, 122), fill="#087F7A")
    draw.text((184, 104), "NORTHSTAR / FIELD ATTACHMENT", font=font(20, True), fill="#087F7A")
    draw.text((115, 180), "Synthetic scanned sheet", font=font(46, True), fill="#172D3D")
    draw.text((115, 253), "This page contains pixels only.", font=font(25), fill="#516574")
    draw.line((115, 320, 1070, 320), fill="#D6E2E5", width=2)
    draw.text((115, 378), "Manual handover checklist", font=font(31, True), fill="#172D3D")
    entries = ["Fallback queue owner confirmed", "Regional notes attached",
               "Follow-up visit booked", "Escalation channel tested"]
    for index, entry in enumerate(entries):
        y = 460 + index * 105
        draw.rounded_rectangle((118, y, 152, y + 34), radius=4,
                               outline="#93A7A7", width=2)
        draw.text((178, y - 1), entry, font=font(25), fill="#172D3D")
    draw.rounded_rectangle((115, 955, 1070, 1205), radius=14, fill="#F1F7F6")
    draw.text((145, 990), "Attachment reference", font=font(24, True), fill="#087F7A")
    draw.text((145, 1045), "Batch 219 / Recorded amount 58", font=font(30), fill="#172D3D")
    draw.text((145, 1115), "Fabricated values for a review demonstration.", font=font(22), fill="#516574")
    draw.text((115, 1315), "Text coverage cannot verify this image.", font=font(27, True), fill="#172D3D")
    draw.text((115, 1367), "Use visual inspection or an OCR workflow.", font=font(25), fill="#516574")
    draw.line((115, 1480, 1070, 1480), fill="#D6E2E5", width=2)
    draw.text((115, 1510), "SYNTHETIC EXAMPLE / IMAGE-ONLY ATTACHMENT", font=font(18, True), fill="#516574")
    return image


def write_demo() -> None:
    c = new_canvas(OUT / "demo.pdf")
    header(c, "NORTHSTAR / OPERATIONS", "Operations snapshot",
           "Spring pilot / service migration / review notes")
    paragraph(c, "The pilot brought routine requests into a shared service queue. "
              "This review records the observed volumes, delivery status and "
              "remaining handover work.", MARGIN, 651)

    card_width = (CONTENT - 24) / 3
    for index, (label, value) in enumerate([
            ("Intake checks", "842"), ("Routing agreement", "97.4%"),
            ("Queue change", "−12")]):
        x = MARGIN + index * (card_width + 12)
        c.setFillColor(PALE)
        c.roundRect(x, 506, card_width, 87, 8, fill=1, stroke=0)
        text(c, label, x + 14, 568, 9, "Bold", MUTED)
        text(c, value, x + 14, 529, 27, "Bold", TEAL)

    text(c, "Delivery notes", MARGIN, 474, 14, "Bold")
    y = paragraph(c, "The pilot moved standard requests into a shared intake queue. "
                  "A specialist team retained ownership of exceptions and escalations.",
                  MARGIN, 450)
    y = paragraph(c, "Reviewers approved 63 runbooks for the next release window. "
                  "The handover notes distinguish routine checks from unresolved cases.",
                  MARGIN, y - 8)
    y -= 6
    x = MARGIN
    # Adjacent native PDF text runs must remain one number after extraction.
    for value, font in [("Reserve capacity: ", "Body"), ("4", "Body"),
                        ("80", "Bold"), (" requests.", "Body")]:
        text(c, value, x, y, 10.5, font)
        x += pdfmetrics.stringWidth(value, font, 10.5)

    text(c, "Site readiness", MARGIN, 320, 14, "Bold")
    table(c, ["Site", "Owner", "State"],
          [["Harbor", "Service team", "Ready"],
           ["Meadow", "Support team", "Ready"],
           ["Orchard", "Platform team", "Review"]],
          302, [140, 216, CONTENT - 356], 29)
    c.setFillColor(PALE)
    c.roundRect(MARGIN, 82, CONTENT, 82, 8, fill=1, stroke=0)
    text(c, "Human review required", MARGIN + 15, 140, 10, "Bold", TEAL)
    paragraph(c, OMITTED_PARAGRAPH, MARGIN + 15, 118,
              width=CONTENT - 30, size=10, leading=15)
    footer(c, 1)
    c.showPage()

    header(c, "NORTHSTAR / CONTROL NOTES", "Controls and follow-through",
           "Exception handling / readiness checks / next steps")
    paragraph(c, "The release team checked three controls before the handover. "
              "The table keeps each observation next to its stated target; it "
              "does not establish whether the targets are appropriate.", MARGIN, 651)
    text(c, "Readiness observations", MARGIN, 579, 14, "Bold")
    table(c, ["Control", "Target", "Observed", "Status"],
          [["First response", "18 min", "16 min", "Within target"],
           ["Recheck interval", "2.5 days", "2.3 days", "Within target"],
           ["Backup coverage", "96%", "94%", "Follow up"]],
          558, [176, 92, 92, CONTENT - 360], 37)
    text(c, "Acceptance note", MARGIN, 372, 14, "Bold")
    paragraph(c, "The observed backup coverage remains below its target. "
              "The operations lead will record an owner and a follow-up date "
              "before the release is marked ready.", MARGIN, 348)
    text(c, "What this review supports", MARGIN, 268, 14, "Bold")
    paragraph(c, "These notes support a human handover decision. Text appearing "
              "in both a PDF and a converted document does not prove that a "
              "table, formula or decision was interpreted correctly.", MARGIN, 244)
    c.setFillColor(PALE)
    c.roundRect(MARGIN, 89, CONTENT, 91, 8, fill=1, stroke=0)
    text(c, "Attachment on the next page", MARGIN + 15, 154, 10, "Bold", TEAL)
    paragraph(c, "The final sheet is an image-only attachment. Its visible "
              "words and values require a separate visual or OCR review.",
              MARGIN + 15, 131, width=CONTENT - 30, size=10, leading=15)
    footer(c, 2)
    c.showPage()

    c.drawImage(ImageReader(raster_attachment()), 0, 0, WIDTH, HEIGHT)
    c.showPage()
    c.save()

    complete = """# NORTHSTAR / OPERATIONS

SYNTHETIC REVIEW COPY

## Operations snapshot

Spring pilot / service migration / review notes

The pilot brought routine requests into a shared service queue. This review records the observed volumes, delivery status and remaining handover work.

### Intake checks

842

### Routing agreement

97.4%

### Queue change

−12

### Delivery notes

The pilot moved standard requests into a shared intake queue. A specialist team retained ownership of exceptions and escalations.

Reviewers approved 63 runbooks for the next release window. The handover notes distinguish routine checks from unresolved cases.

Reserve capacity: 480 requests.

### Site readiness

| Site | Owner | State |
| --- | --- | --- |
| Harbor | Service team | Ready |
| Meadow | Support team | Ready |
| Orchard | Platform team | Review |

### Human review required

Hold the fallback queue open until the regional leads sign the handover note.

Synthetic example / Native text / Page 1

---

# NORTHSTAR / CONTROL NOTES

SYNTHETIC REVIEW COPY

## Controls and follow-through

Exception handling / readiness checks / next steps

The release team checked three controls before the handover. The table keeps each observation next to its stated target; it does not establish whether the targets are appropriate.

### Readiness observations

| Control | Target | Observed | Status |
| --- | --- | --- | --- |
| First response | 18 min | 16 min | Within target |
| Recheck interval | 2.5 days | 2.3 days | Within target |
| Backup coverage | 96% | 94% | Follow up |

### Acceptance note

The observed backup coverage remains below its target. The operations lead will record an owner and a follow-up date before the release is marked ready.

### What this review supports

These notes support a human handover decision. Text appearing in both a PDF and a converted document does not prove that a table, formula or decision was interpreted correctly.

### Attachment on the next page

The final sheet is an image-only attachment. Its visible words and values require a separate visual or OCR review.

Synthetic example / Native text / Page 2

---

# NORTHSTAR / FIELD ATTACHMENT

## Synthetic scanned sheet

This page contains pixels only.

### Manual handover checklist

- Fallback queue owner confirmed
- Regional notes attached
- Follow-up visit booked
- Escalation channel tested

### Attachment reference

Batch 219 / Recorded amount 58

Fabricated values for a review demonstration.

Text coverage cannot verify this image.

Use visual inspection or an OCR workflow.

SYNTHETIC EXAMPLE / IMAGE-ONLY ATTACHMENT
"""
    flawed = complete.replace("\n842\n", "\n\n", 1).replace(
        OMITTED_PARAGRAPH + "\n", "", 1)
    write_text("demo-complete.md", complete)
    write_text("demo.md", flawed)


def write_text(name: str, value: str) -> None:
    (OUT / name).write_text(value, encoding="utf-8")


def simple_pdf(path: Path | io.BytesIO, title: str, lines: list[str],
               font: str = "Body") -> None:
    c = new_canvas(path)
    text(c, title, MARGIN, HEIGHT - 80, 18, "Bold" if font == "Body" else font)
    y = HEIGHT - 125
    for line in lines:
        text(c, line, MARGIN, y, 12, font)
        y -= 30
    c.showPage()
    c.save()


def write_small_fixtures() -> None:
    number_lines = ["Harbor seats 40 available.", "Meadow seats 40 available.",
                    "Orchard reserve 17 available.", "Monthly delta −12 units.",
                    "Tolerance 1.25 units.", "Regional reading 1,25 units.",
                    "Acceptance rate 80% recorded."]
    simple_pdf(OUT / "numbers.pdf", "Synthetic numeric review", number_lines)
    numbers = "# Synthetic numeric review\n\n" + "\n\n".join(number_lines) + "\n"
    write_text("numbers-complete.md", numbers)
    swapped = numbers.replace("Harbor seats 40", "Harbor seats 17").replace(
        "Orchard reserve 17", "Orchard reserve 40").replace(
        "Monthly delta −12", "Monthly delta 12").replace(
        "Tolerance 1.25", "Tolerance 125").replace(
        "Acceptance rate 80%", "Acceptance rate 80")
    write_text("numbers-swapped.md", swapped)
    write_text("numbers-missing-repeat.md", numbers.replace("Meadow seats 40", "Meadow seats"))

    raw_rotated = io.BytesIO()
    rotated_lines = ["Rotation should preserve the evidence location.",
                     "Rotated reserve 376 units."]
    simple_pdf(raw_rotated, "Synthetic rotated page", rotated_lines)
    reader = PdfReader(raw_rotated)
    writer = PdfWriter()
    writer.add_page(reader.pages[0].rotate(90))
    with (OUT / "rotated.pdf").open("wb") as handle:
        writer.write(handle)
    write_text("rotated.md", "# Synthetic rotated page\n\n" + "\n\n".join(rotated_lines) + "\n")

    cjk_lines = ["これは合成データです。", "東京拠点の予備席は37席です。",
                 "大阪拠点の予備席は24席です。", "目視で内容と位置を確認してください。"]
    simple_pdf(OUT / "cjk.pdf", "日本語の確認用資料", cjk_lines, "HeiseiKakuGo-W5")
    write_text("cjk.md", "# 日本語の確認用資料\n\n" + "\n\n".join(cjk_lines) + "\n")

    scan = new_canvas(OUT / "scanned.pdf")
    scan.drawImage(ImageReader(raster_attachment()), 0, 0, WIDTH, HEIGHT)
    scan.showPage()
    scan.save()
    write_text("scanned.md", "# Synthetic scanned sheet\n\nBatch 219 / Recorded amount 58\n")

    reader = PdfReader(OUT / "numbers.pdf")
    writer = PdfWriter()
    writer.append_pages_from_reader(reader)
    writer.encrypt("extractlens-demo")
    with (OUT / "encrypted.pdf").open("wb") as handle:
        writer.write(handle)
    (OUT / "malformed.pdf").write_bytes(
        b"%PDF-1.7\n% Intentionally malformed synthetic test fixture.\n"
        b"1 0 obj\n<< /Type /Catalog /Pages 999 0 R >>\nendobj\n%%EOF\n")


def write_manifest() -> None:
    payload = {
        "schemaVersion": 1,
        "synthetic": True,
        "description": "All names, text and values are fabricated. No private source document is included.",
        "generation": "python scripts/make-fixtures.py (reportlab, Pillow, pypdf, DejaVu fonts)",
        "fixtures": [
            {
                "pdf": "demo.pdf", "target": "demo.md", "completeTarget": "demo-complete.md",
                "pages": [{"number": 1, "status": "text"}, {"number": 2, "status": "text"},
                          {"number": 3, "status": "no-text"}],
                "intendedOmissions": [
                    {"page": 1, "kind": "number", "sourceText": "842", "context": "Intake checks"},
                    {"page": 1, "kind": "text", "sourceText": OMITTED_PARAGRAPH}
                ],
                "splitTextRuns": {"page": 1, "runs": ["4", "80"], "expectedText": "480"},
                "expectedUnverifiedPages": [3],
                "notes": "Complete target includes a manual transcript of the image page; this never verifies its pixels. Exact finding grouping is not prescribed."
            },
            {
                "pdf": "numbers.pdf", "completeTarget": "numbers-complete.md",
                "targets": ["numbers-swapped.md", "numbers-missing-repeat.md"],
                "checks": ["Same number in a different row must not settle a missing occurrence.",
                           "Swapped 40 and 17 values remain review candidates.",
                           "Minus sign, decimal punctuation and percent sign must survive normalization."]
            },
            {"pdf": "rotated.pdf", "target": "rotated.md", "rotation": 90,
             "checks": ["Text extraction and viewport-space boxes respect page rotation."]},
            {"pdf": "cjk.pdf", "target": "cjk.md", "font": "HeiseiKakuGo-W5 (CID font)",
             "checks": ["Japanese Unicode text remains available; segmentation is not semantic validation."]},
            {"pdf": "scanned.pdf", "target": "scanned.md", "expectedUnverifiedPages": [1]},
            {"pdf": "encrypted.pdf", "password": "extractlens-demo", "expected": "Password-protected input is rejected with a clear message when no password is supplied."},
            {"pdf": "malformed.pdf", "expected": "Malformed input is rejected; it must not be reported as successfully verified."}
        ]
    }
    payload["files"] = {
        path.name: {"bytes": path.stat().st_size,
                    "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
        for path in sorted(OUT.iterdir()) if path.suffix in {".pdf", ".md"}
    }
    write_text("manifest.json", json.dumps(payload, ensure_ascii=False, indent=2) + "\n")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    register_fonts()
    write_demo()
    write_small_fixtures()
    write_manifest()
    print(f"Wrote synthetic fixtures to {OUT}")


if __name__ == "__main__":
    main()
