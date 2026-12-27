"""Rebuild full Gujarat MBA closure source. Requires PyMuPDF and Poppler."""
import fitz,xml.etree.ElementTree as ET,json,re,hashlib,sys,subprocess
from pathlib import Path
from collections import Counter
from decimal import Decimal
assert len(sys.argv)==3, 'Usage: python script.py OFFICIAL_PDF OUTPUT_JSON'
path=sys.argv[1]
assert hashlib.sha256(Path(path).read_bytes()).hexdigest()=='6e36dcb2aa2f811d981d925b9ef81ffd89975b1839edc733d5ece14d80a19f63'
pages=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',path,'-'])).findall('.//{*}page');rows=[];issues=[];cells=0;merged=0;stat=Counter();anomalies=[]
for i,p in enumerate(fitz.open(path)):
 t=p.find_tables().tables[0];rr=t.extract();identity=None;identityBox=None
 assert rr[0][5::4]==['OPEN','OPEN-PH','EWS','SEBC','SC','ST','DS']
 words=[(float(w.get('xMin')),float(w.get('yMin')),float(w.get('xMax')),float(w.get('yMax')),w.text) for w in pages[i].findall('.//{*}word')]
 for ri,(r,geo) in enumerate(zip(rr[2:],t.rows[2:]),3):
  vals=[]
  for j,(v,cell) in enumerate(zip(r,geo.cells)):
   if cell is None:assert v is None;vals.append(None);merged+=1;continue
   a=' '.join((v or '').split());x0,y0,x1,y1=cell
   ws=[w for w in words if x0<(w[0]+w[2])/2<x1 and y0<(w[1]+w[3])/2<y1]
   b=' '.join(w[4] for w in sorted(ws,key=lambda w:(round(w[1],1),w[0])))
   if a!=b:issues.append((i+1,ri,j,a,b))
   vals.append(a);cells+=1
  if all(v is not None for v in vals[:4]):
   identity=vals[:4];identityBox=geo.cells[:4]
   if not re.fullmatch('[0-9]{6}',identity[0]):print('unusual id',identity)
   status='identity'
  else:
   assert all(v is None for v in vals[:4]) and identity and identityBox
   y0,y1=geo.cells[4][1],geo.cells[4][3]
   assert all(box[1]<=y0+0.1 and box[3]>=y1-0.1 for box in identityBox),(i+1,ri,identityBox,geo.cells[4])
   status='merged identity';stat[status]+=1
  assert vals[4] in ('HS','AI'),(i+1,ri,vals)
  groups=[vals[j:j+4] for j in range(5,33,4)]
  assert len(groups)==7
  for k,g in enumerate(groups):
   if all(v=='' or v=='-' for v in g):stat['no numeric group']+=1
   elif all(re.fullmatch(r'[0-9]+(?:\.[0-9]+)?',v or '') for v in g):
    stat['numeric group']+=1
    if Decimal(g[0])>Decimal(g[2]) or Decimal(g[1])<Decimal(g[3]):anomalies.append((i+1,ri,k,g))
   else:stat['partial']+=1;anomalies.append((i+1,ri,k,g))
  rows.append([i+1,ri,*identity,vals[4],status,groups])
print('rows',len(rows),'physical cells',cells,'merged',merged,'issues',len(issues),issues[:20],'stats',stat,'anomalies',len(anomalies),anomalies)
print('identity',len(set(tuple(r[2:6]) for r in rows)),'institutes',len(set(r[2] for r in rows)),'programmes',Counter(r[5] for r in rows),'quota',Counter(r[6] for r in rows),'duplicates',[k for k,n in Counter(tuple(r[2:7]) for r in rows).items()if n>1])
assert not issues
assert len(rows)==87 and cells==2855 and merged==16 and stat=={'no numeric group':464,'numeric group':145,'merged identity':4} and len(anomalies)==5
payload=dict(issuer='Admission Committee for Professional Courses, Gujarat [ACPC]',academicYear='2025-26',title='MBA Opening-Closing Rank/Score after online Admission Process on Government Seats : A.Y. 2025-26',publishedOn='2026-05-25',reviewedOn='2026-12-28',source='https://cdnbbsr.s3waas.gov.in/s35938b4d054136e5d59ada6ec9c295d7a/uploads/2026/05/20260525220497095.pdf',index='https://gujacpc.admissions.nic.in/document/25-05-2026-closure-of-mba-2025-26-after-online-rounds/',sourceSha256='6e36dcb2aa2f811d981d925b9ef81ffd89975b1839edc733d5ece14d80a19f63',pages=3,categories=['OPEN','OPEN-PH','EWS','SEBC','SC','ST','DS'],rows=rows)
Path(sys.argv[2]).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
