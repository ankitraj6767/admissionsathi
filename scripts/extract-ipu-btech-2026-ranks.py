"""Extract aggregate GGSIPU B.Tech 2026 min/max printed cutoff cells.
PDF grid geometry preserves row/category alignment, including source priority
annotations and reversed annotated numeric endpoints. No candidate-level data.
"""
import argparse,hashlib,json,re
from pathlib import Path
import pdfplumber

p=argparse.ArgumentParser();p.add_argument('--source-dir',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
URL='https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/07/'
docs=[
 dict(id='round-2',round=2,listedOn='2026-07-19',sourceUrl=URL+'20260719585730887.pdf',pageCount=5,columns=['NOJNAI','NOKMAI','NOSMAI','BCDFHS','BCNOHS','BCPHHS','EWNOHS','OPDFHS','OPNOHS','OPPHHS','SCNOHS','SCPHHS','STNOHS','EWNOOS','OPDFOS','OPNOOS','OPPHOS','SCDFOS','SCNOOS','STDFOS','STNOOS'],cells=763,annotatedCells=173,reversedCells=17,expectedRows=[30,30,30,30,0]),
 dict(id='round-3',round=3,listedOn='2026-07-25',sourceUrl=URL+'20260725953655180.pdf',pageCount=6,columns=['NOJNAI','NOKMAI','NOSMAI','BCDFHS','BCNOHS','BCPHHS','EWNOHS','OPDFHS','OPNOHS','OPPHHS','SCDFHS','SCNOHS','SCPHHS','STNOHS','EWNOOS','OPDFOS','OPNOOS','OPPHOS','SCDFOS','SCNOOS','SCPHOS','STDFOS','STNOOS'],cells=733,annotatedCells=158,reversedCells=14,expectedRows=[25,25,25,25,20,0]),
]
def clean(value):return ' '.join((value or '').split())
for d in docs:
 path=a.source_dir/('btech-r'+str(d['round'])+'.pdf');source=path.read_bytes();assert source.startswith(b'%PDF')
 d['sourceSha256']=hashlib.sha256(source).hexdigest()
 expected=d.pop('expectedRows');rows=[];n=ann=rev=0
 with pdfplumber.open(path) as pdf:
  assert len(pdf.pages)==d['pageCount']
  for page,pg in enumerate(pdf.pages,1):
   ts=pg.extract_tables();assert ts
   grid=ts[0];title='Cutoff Report GGSIPU BTECH 2026 [CODE-131] Round- '+str(d['round'])
   assert clean(grid[0][0])==title
   assert all(v is None for v in grid[0][1:])
   assert [clean(v) for v in grid[1]]==['Sl.No.','Institute','Course',*d['columns']]
   extracted=[]
   for r in grid[2:]:
    assert len(r)==len(d['columns'])+3
    if not clean(r[0]).isdecimal():
     # Archive legend and blank rows after all 120 data rows. The legend does
     # not contain any cutoff values, and its abbreviations are not mapped to
     # different printed source column codes by inference.
     assert len(rows)+len(extracted)==120 and all('Min Rank' not in clean(x) and 'Max Rank' not in clean(x) for x in r),(d['id'],page,'unparsed data row',r)
     continue
    serial=int(r[0]);assert serial==len(rows)+len(extracted)+1,(d['id'],page,serial)
    institute,course=clean(r[1]),clean(r[2]);assert institute and course
    entries=[]
    for col,raw in zip(d['columns'],r[3:]):
     v=clean(raw)
     if not v:entries.append(None);continue
     m=re.fullmatch(r'Min Rank\s*-\s*(\d+)\s*(.*?)\s*Max Rank\s*-\s*(\d+)\s*(.*)',v)
     assert m,(d['id'],page,serial,col,v)
     lo,qualLo,hi,qualHi=int(m[1]),m[2],int(m[3]),m[4]
     assert 0<lo<10000000 and 0<hi<10000000
     has_annotation=bool(qualLo or qualHi)
     if lo>hi:assert has_annotation
     # Literal qualification strings are retained as printed (even incomplete).
     # Never interpret/reorder priority-marked or reversed endpoints.
     entries.append([lo,qualLo,hi,qualHi,v])
     n+=1;ann+=has_annotation;rev+=(lo>hi)
    extracted.append(dict(serial=serial,institute=institute,course=course,page=page,cells=entries))
   assert len(extracted)==expected[page-1],(d['id'],page,len(extracted))
   rows.extend(extracted)
   for legend in ts[1:]:
    assert all('Min Rank' not in clean(v) and 'Max Rank' not in clean(v) for r in legend for v in r)
 assert len(rows)==120 and n==d['cells'] and ann==d['annotatedCells'] and rev==d['reversedCells'],(d['id'],len(rows),n,ann,rev)
 d['rows']=rows
 print(d['id'],len(rows),n,ann,rev,flush=True)
manifest=dict(schemaVersion=1,reviewedOn='2026-12-27',issuer='Guru Gobind Singh Indraprastha University',academicCycle='2026-27',programmeCode=131,archive='https://ipu.admissions.nic.in/cut-off-2026-27/page/2/',programmeSource='https://ipu.ac.in/Pubinfo2026/nt290126515%20%289%29.pdf#page=1',documents=docs)
a.output.write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+'\n')
