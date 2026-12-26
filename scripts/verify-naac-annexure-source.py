"""Optional offline source recheck of the official PDF. Requires PyMuPDF."""
import argparse
import hashlib
import json
import re
from datetime import datetime
from pathlib import Path
import fitz

parser = argparse.ArgumentParser()
parser.add_argument("pdf", type=Path, help="Official UGC Annexure I PDF")
args = parser.parse_args()
manifest_path = Path(__file__).resolve().parent.parent / "data/verified/institution-recognition-evidence-1.json"
manifest = json.loads(manifest_path.read_text())
assert hashlib.sha256(args.pdf.read_bytes()).hexdigest() == manifest["annexureSha256"], "Official PDF snapshot differs"
all_rows = []
with fitz.open(args.pdf) as document:
    for page_number, page in enumerate(document, 1):
        words = page.get_text("words")
        ids = sorted((w for w in words if re.fullmatch(r"U-\d+", w[4])), key=lambda w: w[1])
        for i, w in enumerate(ids):
            end = ids[i + 1][1] if i + 1 < len(ids) else page.rect.height
            current = [a for a in words if w[1] - 1 <= a[1] < end - 1]

            def col(low, high):
                band = [a for a in current if low <= a[0] < high]
                return " ".join(a[4] for a in sorted(band, key=lambda a: (round(a[1], 1), a[0])))

            assert col(276, 317) == w[4] and col(317, 380) == "Universities"
            all_rows.append({
                "aisheId": w[4], "printedName": col(90, 215), "printedState": col(215, 276),
                "cycle": int(col(462, 510)), "cgpa": float(col(510, 553)), "grade": col(553, 596),
                "declarationDate": datetime.strptime(col(596, 669), "%d-%m-%Y").date().isoformat(),
                "committeeRef": col(669, 760), "sourcePage": page_number,
            })

assert len(all_rows) == 384 and len({r["aisheId"] for r in all_rows}) == 380
selected = [r["naac"] for r in manifest["institutions"] if r["naac"] and r["naac"]["kind"] == "parliament-list"]
assert len(selected) == 59
for row in selected:
    matches = [r for r in all_rows if r["aisheId"] == row["aisheId"]]
    assert len(matches) == 1 and all(row[k] == v for k, v in matches[0].items()), row["aisheId"]
print(json.dumps({"sourceRows": len(all_rows), "distinctAisheIds": 380, "exactSelectedRows": len(selected)}))
