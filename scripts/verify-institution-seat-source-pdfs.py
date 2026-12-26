"""Replay exact selected source cells using caller-supplied official PDFs (PyMuPDF)."""
import argparse
import hashlib
import json
import re
from pathlib import Path
import fitz

parser = argparse.ArgumentParser()
parser.add_argument("nmc2026", type=Path)
parser.add_argument("nmc2025", type=Path)
parser.add_argument("mcc2026", type=Path)
args = parser.parse_args()
manifest_path = Path(__file__).resolve().parent.parent / "data/verified/institution-seat-evidence-1.json"
data = json.loads(manifest_path.read_text())
cache = {}
with fitz.open(args.nmc2026) as n26, fitz.open(args.nmc2025) as n25, fitz.open(args.mcc2026) as mcc:
    docs = {"nmc2026": n26, "nmc2025": n25, "mcc2026": mcc}
    for key in docs:
        raw = getattr(args, key).read_bytes()
        assert hashlib.sha256(raw).hexdigest() == data["sources"][key]["pdfSha256"], key

    def tables(key, page):
        if (key, page) not in cache:
            t = docs[key][page-1].find_tables().tables
            assert len(t) == 1, (key, page)
            cache[key, page] = [[re.sub(r"\s+", " ", c or "").strip() for c in r] for r in t[0].extract()]
        return cache[key, page]

    nmc_count = 0
    mcc_count = 0
    for inst in data["institutions"]:
        for r in inst["nmcIntake"]:
            candidates = [x for x in tables(r["sourceKey"], r["sourcePage"]) if x[0] == str(r["serial"])]
            assert len(candidates) == 1
            x = candidates[0]
            if r["sourceKey"] == "nmc2026":
                assert (x[1], x[2], x[3], x[4], int(x[5]), int(x[9]), int(x[10])) == (
                    r["printedState"],r["institutionCode"],r["printedInstitution"],r["managementAsListed"],
                    r["renewedSeats"],r["increasedSeats"],r["totalApprovedSeats"])
            else:
                assert (x[1],x[2],x[3],int(x[5])) == (r["printedState"],r["printedInstitution"],r["managementAsListed"],r["totalApprovedSeats"])
            nmc_count += 1
        for g in inst["mccRound1Quotas"]:
            for r in g["rows"]:
                x = tables("mcc2026",r["sourcePage"])[r["sourceTableRow"]-1]
                assert x == [g["printedState"],g["institutionTypeAsListed"],g["printedInstitution"],g["quotaAsListed"],g["programmeAsListed"],r["categoryAsListed"],str(r["seats"]),r["seatGenderAsListed"]]
                mcc_count += 1
    assert nmc_count == 27 and mcc_count == 249
    print(json.dumps({"exactNmcRows":nmc_count,"exactMccCategoryRows":mcc_count,"verifiedPdfPages":len(cache)}))
