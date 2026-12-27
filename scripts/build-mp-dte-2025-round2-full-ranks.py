"""Rebuild official MP DTE BTech aggregate ranks. Requires PyMuPDF and Poppler."""
import fitz,xml.etree.ElementTree as ET,json,re,hashlib,subprocess,sys
from collections import Counter
from pathlib import Path
assert len(sys.argv)==3, 'Usage: python script.py OFFICIAL_PDF OUTPUT_JSON'
assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()=='20818f26d633712cb8215beff72a74b3c733e301a4544a64015c630566810c5c'
pages=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',sys.argv[1],'-'])).findall('.//{*}page')
rows=[];mismatches=[];problems=[]
assert len(pages)==71
for i,p in enumerate(fitz.open(sys.argv[1])):
 tt=p.find_tables().tables
 if len(tt)!=1:problems.append(('table count',i+1,len(tt)));continue
 t=tt[0]; rr=t.extract()
 heading=' '.join(' '.join((r[0] or '').split()) for r in rr[:4]);assert 'BACHELOR OF TECHNOLOGY' in heading and 'SECOND ROUND - 2025' in heading and 'JEE MAIN COMMON MERIT RANK' in heading and '21.07.2025' in heading
 words=[(float(w.get('xMin')),float(w.get('yMin')),float(w.get('xMax')),float(w.get('yMax')),w.text) for w in pages[i].findall('.//{*}word')]
 for r,cells in zip(rr,t.rows):
  if not (r[0] or '').isdigit():continue
  vals=[' '.join((s or '').split()) for s in r]
  for j,(cell,v) in enumerate(zip(cells.cells,vals)):
   if cell is None:problems.append(('cell missing',i+1,r[0],j));continue
   x0,y0,x1,y1=cell
   ws=[w for w in words if x0<(w[0]+w[2])/2<x1 and y0<(w[1]+w[3])/2<y1]
   other=' '.join(w[4] for w in sorted(ws,key=lambda w:(round(w[1],1),w[0])))
   if other!=v:mismatches.append((i+1,r[0],j,v,other))
  if len(vals)!=12 or not all(vals[j] for j in [0,1,2,3,4,6,7,8,9,11]) or not all(re.fullmatch('[1-9][0-9]*',vals[j]) for j in [0,6,7,11]):problems.append(('invalid row',i+1,vals));continue
  rows.append([i+1,int(vals[0]),*vals[1:6],int(vals[6]),int(vals[7]),*vals[8:11],int(vals[11])])
 print(i+1,'rows',len(rows),'mismatches',len(mismatches),'problems',len(problems),flush=True)
print('mismatches',len(mismatches),mismatches[:50],'problems',len(problems),problems[:50])
print('records',len(rows),'institutes',len(set(r[2] for r in rows)),'branch labels',len(set(r[5] for r in rows)),'domicile',Counter(r[11] for r in rows),'FW',Counter(r[4] for r in rows),'national',Counter(r[6] for r in rows),'total allotted',sum(r[-1] for r in rows),'inversions',[r for r in rows if r[7]>r[8]])
print('duplicate scope', [x for x,n in Counter(tuple(r[2:7]+r[9:12]) for r in rows).items() if n>1])
assert [r[1] for r in rows]==list(range(1,2795))
assert not mismatches and not problems
assert len(rows)==2794 and len(set(tuple(r[2:7]+r[9:12]) for r in rows))==2794 and all(r[7]<=r[8] for r in rows)
payload=dict(issuer='Directorate of Technical Education, Madhya Pradesh',year=2025,round=2,rankKind='JEE MAIN COMMON MERIT RANK',scope='BACHELOR OF TECHNOLOGY — OPENING AND CLOSING RANK SECOND ROUND - 2025 — BASED ON JEE MAIN COMMON MERIT RANK',publishedOn='2025-07-21',reviewedOn='2026-12-28',url='https://dte.mponline.gov.in/Portal/Services/OnlineCounselling/NW/Utilities/InitailizeCommonView.aspx?UserType=C&src=%2FQuick+Links%2FOnlineCounselling%2F2025%2FOPCL%2FBE%2FBE_SR_2025.pdf',sha256='20818f26d633712cb8215beff72a74b3c733e301a4544a64015c630566810c5c',pages=71,rows=rows)
Path(sys.argv[2]).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
