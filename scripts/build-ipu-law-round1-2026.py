"""Rebuild the pinned aggregate GGSIPU Code 121 Round 1 historical source."""
import hashlib
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import pdfplumber

SOURCE_SHA = "d5eb1b8860df577942ea07e06276560d382a8495d706e1e418ff392d71542094"
SOURCE = "https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/07/202607011810388334.pdf"
CODES = "NOKMAI BCDFHS BCNOHS BCPHHS EWNOHS OPDFHS OPNOHS OPPHHS SCNOHS STNOHS EWNOOS OPDFOS OPNOOS OPPHOS SCNOOS STNOOS".split()

pdf = Path(sys.argv[1])
assert hashlib.sha256(pdf.read_bytes()).hexdigest() == SOURCE_SHA
xml = ET.fromstring(subprocess.check_output(["pdftotext", "-bbox-layout", str(pdf), "-"]))
pages = xml.findall(".//{*}page")
norm = lambda s: " ".join(s.split())
rows = []
with pdfplumber.open(pdf) as doc:
    assert len(doc.pages) == len(pages) == 2
    for number, page in enumerate(doc.pages):
        words = pages[number].findall(".//{*}word")
        table = page.find_tables()[0]
        current = table.extract()
        if number == 0:
            assert current[0] == ["Sl.No.", "Institute", "Course", *CODES]
            assert len(current) == 23
        else:
            assert len(current) == 1
        for i, row in enumerate(table.rows):
            for j, (x0, y0, x1, y1) in enumerate(row.cells):
                independent = []
                for word in words:
                    x, y, xx, yy = (float(word.get(k)) for k in ("xMin", "yMin", "xMax", "yMax"))
                    if x0 < (x+xx)/2 < x1 and y0 < (y+yy)/2 < y1:
                        independent.append((y, x, word.text))
                assert norm(current[i][j]) == " ".join(z[2] for z in sorted(independent, key=lambda z:(round(z[0],1),z[1]))), (number,i,j,norm(current[i][j]),independent)
        rows.extend(current if number else current[1:])
data = []
for serial, row in enumerate(rows, 1):
    assert row[0] == str(serial)
    pairs = []
    for cell in row[3:]:
        if not cell:
            pairs.append(None)
            continue
        pair = re.fullmatch(r"Min Rank - (\d+(?:\([a-zA-Z0-9]+\))?) Max Rank - (\d+(?:\([a-zA-Z0-9]+\))?)", norm(cell))
        assert pair, cell
        pairs.append(list(pair.groups()))
    data.append({"serial": serial, "institute": norm(row[1]), "course": norm(row[2]), "pairs": pairs})
assert len(data) == 23 and sum(p is not None for r in data for p in r["pairs"]) == 144
manifest = {"source": SOURCE, "sourceSha256": SOURCE_SHA, "sourceIndex":"https://ipu.admissions.nic.in/cut-off-2026-27/", "reportDate":None, "indexDate":"2026-06-30", "codes": CODES, "rows":data}
Path(sys.argv[2]).write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
