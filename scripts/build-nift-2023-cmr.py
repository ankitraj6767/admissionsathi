"""Rebuild original NIFT 2023 archival CMR evidence. Requires PyMuPDF and Poppler."""
import fitz, xml.etree.ElementTree as ET, json, hashlib, re, subprocess, sys
from collections import Counter
from pathlib import Path
assert len(sys.argv)==3, 'Usage: python script.py OFFICIAL_PDF OUTPUT_JSON'
assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()=='fe6ebf18b1dc41c9be0082e2891ad08ac39b2c9a2810a85811f598afcb903f7f'
pages=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',sys.argv[1],'-'])).findall('.//{*}page')
rows=[];mismatches=[];problems=[]
assert len(pages)==25
for i,p in enumerate(fitz.open(sys.argv[1])):
 t=p.find_tables().tables[0]
 vals=t.extract()
 assert vals[0][0]=='Opening & Closing CMR for Admissions - 2023' and vals[1]==['Course','Campus','Category','Opening CMR','Closing CMR']
 words=[(float(w.get('xMin')),float(w.get('yMin')),float(w.get('xMax')),float(w.get('yMax')),w.text) for w in pages[i].findall('.//{*}word')]
 for ri,(r,cells) in enumerate(zip(vals[2:],t.rows[2:]),1):
  vals=[' '.join((s or '').split()) for s in r]
  for j,(cell,v) in enumerate(zip(cells.cells,vals)):
   if cell is None:problems.append(('missing cell',i+1,ri,j));continue
   x0,y0,x1,y1=cell
   ws=[w for w in words if x0<(w[0]+w[2])/2<x1 and y0<(w[1]+w[3])/2<y1]
   other=' '.join(w[4] for w in sorted(ws,key=lambda w:(round(w[1],1),w[0])))
   if other!=v:mismatches.append((i+1,ri,j,v,other))
  if not all(vals[:3]) or not all(re.fullmatch('[1-9][0-9]*',s) for s in vals[3:]):problems.append(('invalid row',i+1,ri,vals));continue
  rows.append([i+1,ri,*vals[:3],int(vals[3]),int(vals[4])])
print('mismatches',len(mismatches),mismatches[:30],'problems',len(problems),problems[:30])
print('records',len(rows),'courses',Counter(r[2] for r in rows),'campuses',Counter(r[3] for r in rows),'category',Counter(r[4] for r in rows),'inversion',[r for r in rows if r[5]>r[6]][:10])
print('duplicate scope', [x for x,n in Counter(tuple(r[2:5]) for r in rows).items() if n>1])
assert not mismatches and not problems and all(r[5]<=r[6] for r in rows)
assert len(rows)==684 and len(set(tuple(r[2:5]) for r in rows))==684
payload=dict(issuer='National Institute of Fashion Technology',year=2023,sourceTitle='Opening & Closing CMR for Admissions - 2023',round=None,reviewedOn='2026-12-28',portal='https://www.nift.ac.in/important-updates',url='https://www.nift.ac.in/sites/default/files/2026-08/Cut%20Off%20Merit%20Rank%20for%20Admissions%20-%202023.pdf',sha256='fe6ebf18b1dc41c9be0082e2891ad08ac39b2c9a2810a85811f598afcb903f7f',pages=25,rows=rows)
Path(sys.argv[2]).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
