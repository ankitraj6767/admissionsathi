#!/usr/bin/env python3
"""Build a source-only UGC-DEB July 2026-27 snapshot from reviewed local HTML.

Fetch the official public table independently, preserve its original bytes,
then run this offline extractor. The result is a factual listing, not a DB
import nor a representation of live recognition/admission status.
"""
import argparse
import hashlib
import json
import re
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

URL = "https://deb.ugc.ac.in/Home/HEI_Prog_List"
CYCLE = "2026-27"
SESSION = "July"
HEADINGS = ["Sr No", "Year", "Session", "Mode", "Name", "Type", "State", "Program name", "UG/PG"]
MODES = {"Open and Distance Learning (ODL)", "Online(OL)", "ODL (Recognised)"}
TYPES = {"Central University", "Central Open University", "State University",
         "State Open University", "Private University", "Private Open University", "Deemed University"}
PLACEHOLDER = re.compile(r"^(test|dummy|sample|demo)(\b|[_-])", re.I)


def clean(s):
    return " ".join(s.split())


class ListTable(HTMLParser):
    """Fail closed on any changed table row/column layout."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.inside = False
        self.tables = 0
        self.row = None
        self.cell = None
        self.rows = []

    def handle_starttag(self, tag, attrs):
        if tag == "table" and dict(attrs).get("id") == "example":
            if self.inside or self.tables:
                raise ValueError("Duplicate expected table")
            self.inside = True
            self.tables += 1
        if not self.inside:
            return
        if tag == "tr":
            if self.row is not None:
                raise ValueError("Nested rows")
            self.row = []
        elif tag in ("td", "th"):
            if self.row is None or self.cell is not None:
                raise ValueError("Malformed table cell")
            if any(k in {"rowspan", "colspan"} for k, v in attrs):
                raise ValueError("Unexpected spanned cells")
            self.cell = []
        elif tag == "br" and self.cell is not None:
            self.cell.append(" ")

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)

    def handle_endtag(self, tag):
        if not self.inside:
            return
        if tag in ("td", "th"):
            if self.cell is None or self.row is None:
                raise ValueError("Unbalanced cell")
            self.row.append(clean("".join(self.cell)))
            self.cell = None
        elif tag == "tr":
            if self.row is None or self.cell is not None:
                raise ValueError("Unbalanced row")
            self.rows.append(self.row)
            self.row = None
        elif tag == "table":
            if self.cell is not None or self.row is not None:
                raise ValueError("Unbalanced table")
            self.inside = False


def extract(raw, reviewed_on):
    parser = ListTable()
    parser.feed(raw.decode("utf-8-sig"))
    parser.close()
    if parser.inside or parser.tables != 1 or not parser.rows or parser.rows[0] != HEADINGS:
        raise ValueError("Expected exact UGC-DEB table schema")
    rows = parser.rows[1:]
    if any(len(row) != 9 for row in rows):
        raise ValueError("Unexpected row width")
    serials = [r[0] for r in rows]
    if any(not n.isascii() or not n.isdigit() or int(n) < 1 for n in serials) or len(set(serials)) != len(serials):
        raise ValueError("Invalid or duplicate visible source row numbers")
    selected = [r for r in rows if r[1] == CYCLE]
    if not selected:
        raise ValueError("Requested review cycle missing")
    excluded = Counter()
    entries = {}
    for serial, year, session, mode, institution, institution_type, state, programme, level in selected:
        if not institution or not institution_type or not state or not programme:
            excluded["incompleteIdentity"] += 1
            continue
        if PLACEHOLDER.search(institution) or PLACEHOLDER.search(programme):
            excluded["placeholderIdentity"] += 1
            continue
        if session != SESSION or mode not in MODES:
            excluded["outsideReviewedScope"] += 1
            continue
        if institution_type not in TYPES or level not in {"UG", "PG", ""}:
            raise ValueError(f"Unexpected classification on row {serial}")
        key = tuple(v.casefold() for v in (institution, institution_type, state, programme, mode, level))
        entry = entries.get(key)
        if entry:
            entry["sourceRows"].append(int(serial))
            excluded["duplicateFacts"] += 1
            continue
        entries[key] = {
            "institution": institution, "institutionType": institution_type, "state": state,
            "programme": programme, "mode": mode, "level": level or None, "sourceRows": [int(serial)],
        }
    records = sorted(entries.values(), key=lambda r: (r["institution"].casefold(), r["state"].casefold(),
        r["programme"].casefold(), r["mode"], r["level"] or "", r["sourceRows"][0]))
    for row in records:
        row["sourceRows"].sort()
    return {
        "schemaVersion": 1,
        "sourceUrl": URL,
        "retrievedOn": reviewed_on,
        "sourceHtmlSha256": hashlib.sha256(raw).hexdigest(),
        "year": CYCLE,
        "session": SESSION,
        "sourceRowsAllYears": len(rows),
        "sourceRowsCycle": len(selected),
        "excluded": {k: excluded[k] for k in ("incompleteIdentity", "placeholderIdentity", "outsideReviewedScope", "duplicateFacts")},
        "referenceCount": len(records),
        "institutionNameStateCount": len({(r["institution"].casefold(), r["state"].casefold()) for r in records}),
        "sourceProgrammeLabelCount": len({r["programme"].casefold() for r in records}),
        "records": records,
    }


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("html", type=Path)
    ap.add_argument("output", type=Path)
    ap.add_argument("--reviewed-on", required=True)
    args = ap.parse_args()
    from datetime import date
    if date.fromisoformat(args.reviewed_on).isoformat() != args.reviewed_on:
        ap.error("Use a YYYY-MM-DD review date")
    snapshot = extract(args.html.read_bytes(), args.reviewed_on)
    # The canonical parsed JSON digest is separately pinned by the TS validator.
    canonical = json.dumps(snapshot, ensure_ascii=False, separators=(",", ":"))
    args.output.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in snapshot.items() if k != "records"}, ensure_ascii=False))
    print("canonicalManifestSha256", hashlib.sha256(canonical.encode("utf-8")).hexdigest())
