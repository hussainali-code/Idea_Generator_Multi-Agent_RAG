"""Render a typed name in a handwriting font as a PNG: python make_signature.py "Your Name" out.png
Each member runs this for their own name. Windows: Segoe Script; macOS: Snell Roundhand."""
import pathlib
import subprocess
import sys
import tempfile

name, out = sys.argv[1], pathlib.Path(sys.argv[2]).resolve()
chrome = sys.argv[3] if len(sys.argv) > 3 else r"C:\Program Files\Google\Chrome\Application\chrome.exe"
page = (f"<html><body style='margin:0;background:#fff'><div style=\"font:italic 46px 'Segoe Script','Snell Roundhand',"
        f"'Brush Script MT',cursive;color:#000;padding:22px 30px;transform:rotate(-3deg)\">{name}</div></body></html>")
with tempfile.TemporaryDirectory() as d:
    f = pathlib.Path(d) / "s.html"
    f.write_text(page, encoding="utf-8")
    subprocess.run([chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=420,130",
                    f"--screenshot={out}", f.as_uri()], check=True, capture_output=True, timeout=60)
print(out)
