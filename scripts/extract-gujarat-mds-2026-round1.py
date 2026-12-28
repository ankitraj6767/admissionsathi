#!/usr/bin/env python3
"""Independent complete aggregate PDF extraction; retain literal source discrepancies."""
import collections,hashlib,json,re,subprocess,sys,tempfile
from pathlib import Path
import xml.etree.ElementTree as ET
import fitz
SHA='38727cc746888ac5b69a1ea5232981a539767e6a62533fffaad208da22776a9e'
SOURCE='https://medadmgujarat.ncode.in/web/PG2026/MDS/R1/last_merit_r1_1150.pdf?v=1'
RIGHTS=[234.04,278.34,318.03,357.68,399.38,444.02,482.42,510.02,547.52,584.32,643.52,681.92,717.02,753.02,789.02]
QUOTAS=['Government Seats','Institutional Seats','Inservice Seats']
CATEGORIES=['OPEN','EWS','SC','ST','SE']
def parse(words,page):
 body=[(i,x0,y0,x1,y1,t) for i,(x0,y0,x1,y1,t) in enumerate(words) if 112<y0<555]
 used=set();rows=[];subject=None;previous=None
 def at(x,v):return abs(x-v)<.2
 anchors=sorted([w for w in body if any(at(w[1],x) for x in (78,84,90))],key=lambda w:w[2])
 for a in anchors:
  i,x,y,_,_,text=a
  assert i not in used
  used.add(i)
  if at(x,78):
   group=sorted([w for w in body if w[0]!=i and abs(w[2]-y)<.2 and w[1]>=78],key=lambda w:w[1])
   assert all(w[0] not in used for w in group)
   used.update(w[0] for w in group);subject=' '.join([text]+[w[5] for w in group]);previous=None
   continue
  assert subject
  pwd=at(x,84)
  if pwd:assert text=='PWD' and previous is not None
  else:assert re.fullmatch(r'[A-Z]+(?:-MQ|-NQ)?',text);previous=text
  target=y if pwd else y-6
  group=[w for w in body if abs(w[2]-target)<.5 and w[0]!=i]
  star=False;vals=[None]*15
  for w in group:
   j,x0,_,x1,_,t=w
   assert j not in used,(page,text,t)
   used.add(j)
   if t=='*':assert not pwd and at(x0,72) and not star;star=True;continue
   assert x0>190 and re.fullmatch(r'\d+(?:\.\d+)?',t),(page,text,t)
   ix=min(range(15),key=lambda k:abs(x1-(RIGHTS[k]-(2.85 if pwd else 0))))
   assert abs(x1-(RIGHTS[ix]-(2.85 if pwd else 0)))<.6 and vals[ix] is None,(page,text,t,x1,ix)
   vals[ix]=t
  assert any(v is not None for v in vals)
  if pwd:assert all(v is not None for v in vals[:5]) and all(v is None for v in vals[5:]) and rows[-1]['collegeCode']==previous
  rows.append(dict(page=page,subject=subject,collegeCode=previous,rowType='PWD' if pwd else 'College',governmentMarker=None if pwd else star,values=vals))
 assert len(used)==len(body),[(w[1],w[2],w[5]) for w in body if w[0] not in used]
 return rows
def extract(path,pop_file):
 assert hashlib.sha256(path.read_bytes()).hexdigest()==SHA
 d=fitz.open(path);assert len(d)==8
 ns={'x':'http://www.w3.org/1999/xhtml'};pages=ET.parse(pop_file).findall('.//x:page',ns);assert len(pages)==8
 records=[];diff=[]
 for n,(p,pp) in enumerate(zip(d,pages),1):
  text=' '.join(p.get_text().split())
  assert 'Last Merit - Round - 01 ( MDS )' in text and 'YEAR: 2026-27' in text and f'Page {n} of 8 05-Sep-2026' in text
  a=parse([w[:5] for w in p.get_text('words')],n)
  b=parse([(*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax')),w.text) for w in pp.findall('.//x:word',ns)],n)
  assert len(a)==len(b)
  for x,y in zip(a,b):
   assert {k:v for k,v in x.items() if k!='values'}=={k:v for k,v in y.items() if k!='values'}
   for j,(av,bv) in enumerate(zip(x['values'],y['values'])):
    if av!=bv:diff.append((n,x['subject'],x['collegeCode'],x['rowType'],j,av,bv))
   records.append(x)
 assert collections.Counter(r['rowType'] for r in records)=={'College':113} and not diff
 print('rows',collections.Counter(r['rowType'] for r in records),'diff',diff)
 print('filled',collections.Counter(r['rowType'] for r in records for v in r['values'] if v is not None),'conversion',sum(v=='99999' for r in records for v in r['values']),'decimal',sum(v is not None and '.' in v for r in records if r['rowType']=='College' for v in r['values']))
 assert len({(r['subject'],r['collegeCode']) for r in records})==113
 assert sum(v=='99999' for r in records for v in r['values'])==0
 assert sum(v is not None and v!='99999' for r in records for v in r['values'])==188






 print('subjects',len({r['subject'] for r in records}))
 return dict(schemaVersion=1,issuer='ACPPGMEC, Government of Gujarat',cycle='2026-27',round=1,dated='2026-09-05',metric='Last Merit',source=SOURCE,sourceIndex='https://medadmgujarat.org/pg/MDShome.aspx',sha256=SHA,pages=8,collegeRows=113,meritSlots=1695,printedCells=188,meritValues=188,blankCells=1507,conversionMarkers=0,quotas=QUOTAS,categories=CATEGORIES,records=records)
if __name__=='__main__':
 with tempfile.TemporaryDirectory() as td:
  out=Path(td)/'bbox.html';subprocess.run(['pdftotext','-bbox-layout',sys.argv[1],str(out)],check=True)
  d=extract(Path(sys.argv[1]),out)
  Path(sys.argv[2]).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
