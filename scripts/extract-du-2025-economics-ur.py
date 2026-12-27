"""Extract literal B.A. (Hons.) Economics UR cells from DU's verified 2025 R1 PDF.
Source input is the official archived 89-page PDF; no candidate data.
"""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path
import pdfplumber

SOURCE = "https://admission.uod.ac.in/2025/userfiles/downloads/2025/19072025_CutOff_UG_Round_One.pdf"
SHA256 = "3383b283333648d0456b96ee48312782dafca3a0cdda4a32ff4197eaa1cf3249"
PROGRAMME = "B.A. (Hons.) Economics"
FIELDS = ["S.NO.", "COLLEGE NAME", "PROGRAM NAME", "UR", "OBC", "SC", "ST", "EWS", "PwBD"]
DECIMAL = re.compile(r"^-?\d{1,4}(?:\.\d{1,10})?$")

def extract(pdf: Path):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == SHA256, "Unreviewed PDF bytes"
    layout = subprocess.check_output(["pdftotext", "-layout", str(pdf), "-"], text=True).split("\f")
    assert len(layout) == 90 and not layout[-1].strip()
    all_rows = []
    with pdfplumber.open(pdf) as document:
        assert len(document.pages) == 89
        for page_number, text in enumerate(layout[:-1], 1):
            source_lines = [line for line in text.splitlines() if PROGRAMME in line]
            if not source_lines:
                continue
            assert "UNDERGRADUATE ADMISSIONS 2025-26" in text
            assert "FIRST ROUND OF ALLOCATION AND ADMISSIONS" in text
            page_rows = []
            for table in document.pages[page_number-1].extract_tables():
                if not any(row for row in table if PROGRAMME in (row or [])):
                    continue
                assert len(table[0]) == 27
                assert [value for value in table[0] if value] == FIELDS
                for row in table[1:]:
                    if len(row) != 27 or row[6] != PROGRAMME:
                        continue
                    # Exact grid: literal values in leftmost of each 3-cell group.
                    assert all(value is None for index,value in enumerate(row) if index%3)
                    serial,college,programme,ur,*other_fields = row[::3]
                    assert serial.isdigit() and college and programme == PROGRAMME
                    assert DECIMAL.fullmatch(ur)
                    assert all(value == "" or DECIMAL.fullmatch(value) for value in other_fields)
                    matches = [line for line in source_lines if re.match(r"^\s*"+re.escape(serial)+r"\s+",line)]
                    assert len(matches) == 1
                    # Independent Poppler layout extraction verifies the complete
                    # printed decimal sequence, including the first numeric column.
                    printed = matches[0].split(PROGRAMME,1)[1].split()
                    assert printed == [value for value in [ur,*other_fields] if value]
                    page_rows.append({"serial":int(serial),"sourcePage":page_number,
                        "college":" ".join(college.split()),"programme":programme,"category":"UR","score":ur})
            assert len(page_rows)==len(source_lines),f"Page {page_number} literal programme count differs"
            all_rows.extend(page_rows)
    assert len(all_rows) == 40
    assert len({row["serial"] for row in all_rows}) == len({row["college"] for row in all_rows}) == 40
    assert [row["serial"] for row in all_rows] == sorted(row["serial"] for row in all_rows)
    return {"schemaVersion":1,"sourceUrl":SOURCE,"sourceSha256":SHA256,"sourcePages":89,
            "reviewedOn":"2026-12-28","academicCycle":"2025-26","round":"Round I",
            "metric":"Minimum allocation score","scope":{"programme":PROGRAMME,"category":"UR"},
            "rows":all_rows}

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("pdf",type=Path)
    parser.add_argument("output",type=Path)
    arguments=parser.parse_args()
    result=extract(arguments.pdf)
    arguments.output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(f"Verified {len(result['rows'])} literal programme UR rows; dual grid/layout extraction")
