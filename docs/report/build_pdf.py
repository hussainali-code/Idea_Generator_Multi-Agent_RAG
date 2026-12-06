"""Build report.pdf from report.md: markdown -> HTML -> headless Chrome (python -m pip install markdown)."""

import os
import subprocess
import sys
import tempfile
from pathlib import Path

import markdown

HERE = Path(__file__).resolve().parent
CSS = """
@page { size: A4; margin: 16mm 15mm 16mm 15mm; }
body { font-family: Helvetica, Arial, sans-serif; font-size: 9.6pt; line-height: 1.38; color: #000; }
h1 { font-size: 17pt; margin: 0 0 2pt; }
h2 { font-size: 12.5pt; margin: 12pt 0 4pt; border-bottom: 1px solid #000; }
h2, h3 { page-break-after: avoid; }
h3 { font-size: 10.5pt; margin: 8pt 0 3pt; }
p { margin: 3pt 0 5pt; }
ul, ol { margin: 2pt 0 5pt; padding-left: 16pt; }
table { border-collapse: collapse; width: 100%; margin: 4pt 0 7pt; font-size: 8.6pt; page-break-inside: avoid; }
th, td { border: 1px solid #000; padding: 2.5pt 4pt; text-align: left; vertical-align: top; }
th { background: #fff; font-weight: bold; }
code { font-size: 8.4pt; background: #fff; padding: 0 2px; }
a, a:visited { color: #000; text-decoration: underline; }
* { color: #000 !important; }
.fig { text-align: center; page-break-inside: avoid; }
.cap { font-size: 8.4pt; }
img { max-width: 100%; }
.shot { page-break-inside: avoid; margin-bottom: 10pt; }
"""

CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")


def main() -> None:
    md = (HERE / "report.md").read_text(encoding="utf-8")
    html = markdown.markdown(md, extensions=["tables"])
    shots = sorted((HERE / "screenshots").glob("*.png"))
    if shots:
        html += "<h2 style='page-break-before:always'>Screenshots</h2>"
        captions = {}
        cap_file = HERE / "screenshots" / "captions.txt"
        if cap_file.exists():
            for line in cap_file.read_text().splitlines():
                name, _, cap = line.partition("|")
                captions[name.strip()] = cap.strip()
        for s in shots:
            cap = captions.get(s.name, s.stem)
            html += f"<div class='shot'><img src='screenshots/{s.name}'><p class='cap'>{cap}</p></div>"
    out = HERE / "report.html"
    out.write_text(f"<!doctype html><meta charset='utf-8'><style>{CSS}</style>{html}", encoding="utf-8")
    pdf = HERE / "report.pdf"
    profile = tempfile.mkdtemp()  # a fresh profile, so a Chrome that is already open cannot block the print
    subprocess.run(
        [CHROME, "--headless", "--disable-gpu", f"--user-data-dir={profile}", "--no-pdf-header-footer",
         f"--print-to-pdf={pdf}", out.as_uri()],
        check=True, capture_output=True,
    )
    print(pdf, file=sys.stderr)


if __name__ == "__main__":
    main()
