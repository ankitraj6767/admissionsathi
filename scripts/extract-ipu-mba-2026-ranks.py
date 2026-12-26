"""Extract issuer aggregate GGSIPU MBA CAT/CMAT/CET R3 rank cells, exact route/category."""
import argparse,hashlib,json,re
from pathlib import Path
import pdfplumber
p=argparse.ArgumentParser();p.add_argument('--source-dir',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
base='https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/08/'
specs=[
 ('CAT','20260803571309650.pdf','Cutoff Report GGSIPU MBA (CAT) (through CAT) [PROG CODE-101] Round- 3', [18], 'NOIAAI NOIRAI NONVAI OPNOAI EWNOHS OPNOHS SCNOHS EWNOOS OPNOOS SCNOOS',36,0),
 ('CMAT','20260803390684111.pdf','Cutoff Report GGSIPU MBA CMAT 2026 [CODE-101] Round- 3',[12], 'NOIAAI NOIRAI EWNOHS OPDFHS OPNOHS OPPHHS OPNOOS',20,1),
 ('CET','20260803290589758.pdf','Cutoff Report GGSIPU MBA (CET) 2026 [CET CODE-101] Round- 3',[13,10], 'NOIAAI NOIRAI NOKMAI OPNOAI EWNOHS OPDFHS OPNOHS SCNOHS STNOHS EWNOOS OPDFOS OPNOOS OPPHOS SCNOOS',61,6),
]
def clean(x):return ' '.join((x or '').split())
docs=[]
for route,file,title,expected,columns,n_expected,a_expected in specs:
 columns=columns.split();f=a.source_dir/('mba-'+route.lower()+'-r3.pdf');raw=f.read_bytes();assert raw.startswith(b'%PDF')
 rows=[];n=ann=0
 with pdfplumber.open(f) as pdf:
  assert len(pdf.pages)==len(expected)
  for page,pdfpage in enumerate(pdf.pages,1):
   # PDF has duplicate overlapping text glyphs in CET document, not duplicate numerical digits.
   pdfpage=pdfpage.dedupe_chars()
   assert pdfpage.extract_text().splitlines()[0]==title
   grid=pdfpage.extract_tables()[0]
   assert grid[0]==['Sl.No.','Institute','Course',*columns] and len(grid)==expected[page-1]+1
   for row in grid[1:]:
    assert len(row)==3+len(columns) and int(row[0])==len(rows)+1
    cells=[]
    for c in row[3:]:
     x=clean(c)
     if not x:cells.append(None);continue
     m=re.fullmatch(r'Min Rank\s*-\s*(\d+)\s*(.*?)\s*Max Rank\s*-\s*(\d+)\s*(.*)',x)
     assert m,(route,page,row[0],x)
     lo,hi=int(m[1]),int(m[3]);assert 0<lo<=hi
     cells.append([lo,m[2],hi,m[4],x]);n+=1;ann+=bool(m[2] or m[4])
    rows.append(dict(serial=int(row[0]),institute=clean(row[1]),course=clean(row[2]),page=page,cells=cells))
 assert n==n_expected and ann==a_expected
 docs.append(dict(route=route,sourceUrl=base+file,sourceSha256=hashlib.sha256(raw).hexdigest(),pageCount=len(expected),columns=columns,numericPairs=n,annotatedPairs=ann,rows=rows))
 print(route,len(rows),n,ann,len(rows)*len(columns)-n)
a.output.write_text(json.dumps(dict(schemaVersion=1,issuer='Guru Gobind Singh Indraprastha University',cycle='2026-27',round=3,programmeCode=101,listedOn='2026-08-03',reviewedOn='2026-12-27',archive='https://ipu.admissions.nic.in/cut-off-2026-27/',documents=docs),ensure_ascii=False,indent=2)+'\n')
