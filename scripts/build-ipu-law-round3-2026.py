"""Rebuild the pinned aggregate GGSIPU Code 121 Round 3 historical source."""
import hashlib
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import pdfplumber

SOURCE_SHA = "59a052735b8801e35da558a931e0cc43592cc0aaf4f171ff4bf3fc8781e16756"
SOURCE = "https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/07/20260725136375939.pdf"
CODES = "NOKMAI BCNOHS BCPHHS EWNOHS OPDFHS OPNOHS OPPHHS SCNOHS STNOHS EWNOOS OPDFOS OPNOOS OPPHOS SCNOOS STNOOS".split()

pdf = Path(sys.argv[1])
assert hashlib.sha256(pdf.read_bytes()).hexdigest() == SOURCE_SHA
xml = ET.fromstring(subprocess.check_output(["pdftotext", "-bbox-layout", str(pdf), "-"]))
words = xml.findall(".//{*}word")
norm = lambda s: " ".join(s.split())
with pdfplumber.open(pdf) as doc:
    assert len(doc.pages) == 1
    table = doc.pages[0].find_table()
    rows = table.extract()
    assert len(rows) == 25 and rows[0] == ["Sl.No.", "Institute", "Course", *CODES]
    for i, row in enumerate(table.rows):
        for j, (x0, y0, x1, y1) in enumerate(row.cells):
            independent = []
            for word in words:
                x, y, xx, yy = (float(word.get(k)) for k in ("xMin", "yMin", "xMax", "yMax"))
                if x0 < (x+xx)/2 < x1 and y0 < (y+yy)/2 < y1:
                    independent.append((y, x, word.text))
            assert norm(rows[i][j]) == " ".join(z[2] for z in sorted(independent, key=lambda z:(round(z[0],1),z[1]))), (i,j)
data = []
for serial, row in enumerate(rows[1:], 1):
    assert row[0] == str(serial)
    pairs = []
    for cell in row[3:]:
        if not cell:
            pairs.append(None)
            continue
        pair = re.fullmatch(r"Min Rank - (\d+(?:\([a-z0-9]+\))?) Max Rank - (\d+(?:\([a-z0-9]+\))?)", norm(cell))
        assert pair, cell
        pairs.append(list(pair.groups()))
    data.append({"serial": serial, "institute": norm(row[1]), "course": norm(row[2]), "pairs": pairs})
assert len(data) == 24 and sum(p is not None for r in data for p in r["pairs"]) == 128
manifest = {"source": SOURCE, "sourceSha256": SOURCE_SHA, "sourceIndex":"https://ipu.admissions.nic.in/cut-off-2026-27/", "reportDate":"2026-07-24", "indexDate":"2026-07-25", "codes": CODES, "rows":data}
Path(sys.argv[2]).write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
