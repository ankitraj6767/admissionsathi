"""Extract exact aggregate cutoff rows from the reviewed DU 2026 two-year PG R1 PDF.
Only five issuer-confirmed CUET(PG) programme/paper routes are included.
"""
import argparse,collections,hashlib,json,re,subprocess
from pathlib import Path
import pdfplumber
SOURCE="https://admission.uod.ac.in/userfiles/downloads/2026/16062026_PG_Minimum_Allocation_Scores_Round1.pdf"
SOURCE_SHA="e678fbb08665bfc94e1c59e863b1940cbfa7aabd4f09b1ddbfaef566167ec7d4"
BOI="https://admission.uod.ac.in/2025/userfiles/downloads/2025/23122025_Bulletin-of-Information-Two-Year_PG_compressed.pdf"
PAPERS={
 "MASTER OF COMPUTER APPLICATION":("SCQP09",56,7),
 "MASTER OF ARTS (ECONOMICS)":("COQP10",36,14),
 "MASTER OF ARTS (ENGLISH)":("LAQP01",21,157),
 "MASTER OF ARTS (POLITICAL SCIENCE)":("HUQP18",38,209),
 "MASTER OF COMMERCE":("COQP08",67,124),
}
CATEGORY=re.compile(r"C[12] (?:UR|OBC|SC|ST|EWS|PWD|KM)")

def clean(value):
 return " ".join(value.split())

def extract(pdf:Path):
 assert hashlib.sha256(pdf.read_bytes()).hexdigest()==SOURCE_SHA
 layout=subprocess.check_output(["pdftotext","-layout",str(pdf),"-"],text=True).split("\f")
 assert len(layout)==85 and not layout[-1].strip()
 rows=[]
 with pdfplumber.open(pdf) as doc:
  assert len(doc.pages)==84
  for page,text in enumerate(layout[:-1],1):
   lines=[line for line in text.splitlines() if any(programme in line for programme in PAPERS)]
   if not lines:continue
   assert "TWO-YEAR POSTGRADUATE ADMISSIONS 2026-27" in text
   assert "FIRST ROUND OF ALLOCATION AND ADMISSIONS - MINIMUM ALLOCATION SCORE" in text
   extracted=[]
   for table in doc.pages[page-1].extract_tables():
    if not any(value and clean(value) in PAPERS for row in table for value in row):continue
    assert len(table[0])==9
    assert [clean(v) for v in table[0] if v]==["S.NO.","PROGRAMME NAME","DEPARTMENT/ COLLEGE/ CENTRE","ADMISSION","MINIMUM ALLOCATION"]
    assert [clean(v) for v in table[1] if v]==["CATEGORY","SCORE*"]
    for row in table[2:]:
     cells=[clean(v) for v in row if v is not None]
     if len(cells)<2 or cells[1] not in PAPERS:continue
     assert len(cells)==5
     serial,programme,department,category,score=cells
     assert serial.isdigit() and department and CATEGORY.fullmatch(category)
     assert re.fullmatch(r"-?\d+",score) and -75<=int(score)<=300
     matches=[line for line in lines if re.match(r"^\s*"+serial+r"\s+",line)]
     assert len(matches)==1
     assert programme in matches[0]
     assert re.search(r"\s+"+re.escape(category)+r"\s+"+re.escape(score)+r"\s*$",matches[0])
     paper,boi_page,_=PAPERS[programme]
     extracted.append({"serial":int(serial),"sourcePage":page,"programme":programme,
       "department":department,"category":category,"score":int(score),"paper":paper,"boiPage":boi_page})
   assert len(extracted)==len(lines),f"source selection count differs on page {page}"
   rows.extend(extracted)
 assert collections.Counter(r["programme"] for r in rows)=={p:v[2] for p,v in PAPERS.items()}
 assert len({r["serial"] for r in rows})==len(rows)==511
 assert len({(r["programme"],r["department"],r["category"]) for r in rows})==len(rows)
 return {"schemaVersion":1,"reviewedOn":"2026-12-28","sourceUrl":SOURCE,"sourceSha256":SOURCE_SHA,
         "sourcePages":84,"academicCycle":"2026-27","round":"Round I","metric":"Minimum allocation score",
         "boiUrl":BOI,"rows":rows}

if __name__=="__main__":
 parser=argparse.ArgumentParser()
 parser.add_argument("pdf",type=Path);parser.add_argument("output",type=Path)
 args=parser.parse_args()
 result=extract(args.pdf)
 args.output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 print(f"Verified {len(result['rows'])} aggregate source rows from exact programme/paper scopes")
