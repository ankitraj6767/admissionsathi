#!/usr/bin/env python3
"""Offline factual course-title extraction from pinned AICTE APH 2024–2027."""
import argparse
import hashlib
import json
from pathlib import Path
from collections import Counter
import fitz

PDF_SHA256 = "153d54816f2cf11489218e239113544e8d49b73680009688baa7dc4880636051"
URL = "https://aicte.gov.in/sites/default/files/APH%20Final.pdf"
SECTION = {
    "11.1": "Diploma in Engineering and Technology",
    "11.2": "Post Diploma in Engineering and Technology",
    "11.3": "Under Graduate Courses in Engineering and Technology",
    "11.6": "Post Graduate Degree in Engineering and Technology",
}
# Physical PDF pages and reviewed column windows. The document's printed pages
# are offset by 16. Page 145 has an inconsistent section header, so neither it
# nor its continuation is imported. Minor/Hons. and other mixed-level tables
# are intentionally excluded. Block counts were reviewed against the PDF.
WINDOWS = [
    (129,"11.1",130,805,90, (41.1,213.6,386.2)),
    (130,"11.1",50,805,102, (55.5,228.0,400.6)),
    (131,"11.1",50,805,96, (40.0,212.2,384.3)),
    (132,"11.1",50,805,96, (55.5,227.7,399.9)),
    (133,"11.1",50,805,110, (40.2,213.7,387.1)),
    (134,"11.1",50,322,34, (54.3,227.7,401.1)),
    (134,"11.2",337,805,49, (55.3,226.2,397.2)),
    (135,"11.3",74,805,87, (40.2,212.5,384.8)),
    (136,"11.3",50,805,92, (55.5,227.8,400.1)),
    (137,"11.3",50,805,89, (40.2,212.2,384.2)),
    (140,"11.6",70,805,105, (56.5,229.8,403.0)),
    (141,"11.6",50,805,99, (40.2,213.7,387.1)),
    (142,"11.6",50,805,99, (55.3,228.7,402.1)),
    (143,"11.6",50,805,108, (40.2,213.7,387.1)),
    (144,"11.6",50,805,105, (55.3,228.7,402.1)),
]


def extract(raw):
    digest = hashlib.sha256(raw).hexdigest()
    if digest != PDF_SHA256:
        raise ValueError("A different PDF requires a separately reviewed extraction")
    document = fitz.open(stream=raw,filetype="pdf")
    if len(document)!=231:
        raise ValueError("Unexpected PDF page count")
    cells=[]
    for page,section,start,end,expected,xstarts in WINDOWS:
        blocks=document[page-1].get_text("blocks")
        selected=[]
        for x0,y0,x1,y1,text,*_ in blocks:
            title=" ".join(text.split())
            if not title or title=="Course Name" or y0<start or y1>end:
                continue
            if min(abs(x0-x) for x in xstarts)>.2 or len(title)>180:
                raise ValueError(f"Unexpected table cell on PDF page {page}: {title}")
            selected.append((section,title,page))
        if len(selected)!=expected:
            raise ValueError(f"PDF page {page}, section {section}: expected {expected} cells, found {len(selected)}")
        cells+=selected
    records={}
    for section,title,page in cells:
        key=section,title.casefold()
        record=records.setdefault(key,{"section":section,"title":title,"pdfPages":[]})
        if page not in record["pdfPages"]:
            record["pdfPages"].append(page)
    rows=sorted(records.values(),key=lambda r:(r["section"],r["title"].casefold()))
    for r in rows: r["pdfPages"].sort()
    return {
        "schemaVersion":1,
        "sourceUrl":URL,
        "retrievedOn":"2026-12-27",
        "sourcePdfSha256":digest,
        "sourceEdition":"Approval Process Handbook 2024-2027",
        "scope":"Selected unambiguous Annexure 11 engineering and technology nomenclature tables; title and level only",
        "sections":SECTION,
        "sourceCells":len(cells),
        "duplicateCells":len(cells)-len(rows),
        "levelTitleCount":len(rows),
        "titleStringCount":len({r["title"].casefold() for r in rows}),
        "countsBySection":dict(sorted(Counter(r["section"]for r in rows).items())),
        "records":rows,
    }


if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("pdf",type=Path)
    ap.add_argument("output",type=Path)
    args=ap.parse_args()
    manifest=extract(args.pdf.read_bytes())
    canonical=json.dumps(manifest,ensure_ascii=False,separators=(",",":"))
    args.output.write_text(canonical+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in manifest.items() if k!="records"},ensure_ascii=False))
    print("canonicalManifestSha256",hashlib.sha256(canonical.encode()).hexdigest())
