"""Extract only the two exact final BITSAT 390-mark archive sections."""
import argparse
import hashlib
import json
from html.parser import HTMLParser
from pathlib import Path
import re
from lxml import html

SOURCE="https://www.bitsadmission.com/FD/BITSAT_cutOffs.html?yr=2026-2027"
SHA256="88a35a2e101f5740f7bd0c983d7ed6d2136436d53247c396aa798edc2cfb43d7"
YEARS={"2025-2026":[17,15,16],"2026-2027":[18,15,17]}
CAMPUSES=["Pilani","K K Birla Goa","Hyderabad"]
HEADER=["Campus","Program","Cut-off Score","BITSAT maximum marks"]

def space(value):
    return " ".join(value.split())

class IndependentTables(HTMLParser):
    """Independent stdlib parser of only the exact year sections."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.year=None
        self.depth=0
        self.tables={}
        self.table=None
        self.row=None
        self.cell=None
    def handle_starttag(self, tag, attrs):
        if tag=="div":
            if self.year:
                self.depth+=1
            elif dict(attrs).get("id") in YEARS:
                self.year=dict(attrs)["id"]
                self.depth=1
                assert self.year not in self.tables
                self.tables[self.year]=[]
        if not self.year:
            return
        if tag=="table":
            assert self.table is None
            self.table=[]
        elif tag=="tr" and self.table is not None:
            assert self.row is None
            self.row=[]
        elif tag in ("td","th") and self.row is not None:
            assert self.cell is None
            self.cell=[]
    def handle_data(self,data):
        if self.cell is not None:
            self.cell.append(data)
    def handle_endtag(self,tag):
        if not self.year:
            return
        if tag in ("th","td") and self.cell is not None:
            self.row.append(space("".join(self.cell)));self.cell=None
        elif tag=="tr" and self.row is not None:
            self.table.append(self.row);self.row=None
        elif tag=="table" and self.table is not None:
            self.tables[self.year].append(self.table);self.table=None
        elif tag=="div":
            self.depth-=1
            if not self.depth:
                self.year=None

def extract(path):
    raw=path.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==SHA256,"Unreviewed source bytes"
    tree=html.fromstring(raw)
    independent=IndependentTables()
    independent.feed(raw.decode("utf-8"))
    result=[]
    for year,expected in YEARS.items():
        sections=tree.xpath('//*[@id=$year]',year=year)
        assert len(sections)==1 and sections[0].tag=="div"
        section=sections[0]
        stage=space(section.text_content())
        assert f"The final BITSAT cut-off scores for admission to various degree programmes in the Academic Year {year} admission session are as below." in stage
        assert "considering the PCM scores" in stage and "more candidates at a particular BITSAT score than seats available" in stage
        tables=section.xpath("./table")
        assert len(tables)==3
        for table_index,table in enumerate(tables,1):
            rows=[[space(cell.text_content()) for cell in row.xpath("./td|./th")] for row in table.xpath("./tr|./thead/tr|./tbody/tr")]
            assert rows==independent.tables[year][table_index-1],"Independent HTML table parse differs"
            header_index=1 if table_index==1 else 0
            assert rows[header_index]==HEADER
            entries=rows[header_index+1:]
            assert len(entries)==expected[table_index-1]
            for row_index,cells in enumerate(entries,header_index+2):
                assert len(cells)==4
                campus,programme,score,max_marks=cells
                assert campus==CAMPUSES[table_index-1] and programme
                assert re.fullmatch(r"\d+",score) and max_marks=="390" and int(score)<=390
                result.append({"cycle":year,"campus":campus,"programme":programme,"score":int(score),
                    "maxMarks":int(max_marks),"table":table_index,"row":row_index})
    assert len({(r["cycle"],r["campus"],r["programme"]) for r in result})==98==len(result)
    return {"schemaVersion":1,"sourceUrl":SOURCE,"sourceSha256":SHA256,"reviewedOn":"2026-12-28",
        "stage":"Final BITSAT cut-off scores","rows":result}

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("html",type=Path);ap.add_argument("output",type=Path)
    args=ap.parse_args()
    data=extract(args.html)
    args.output.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(f"Verified {len(data['rows'])} exact final official cutoff rows, independent HTML parsers")
