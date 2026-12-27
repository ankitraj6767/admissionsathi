"""Rebuild exact official XLRI XAT 2024/2025 interview cutoff tables. PyMuPDF and Poppler required."""
import fitz,xml.etree.ElementTree as ET,json,hashlib,sys,subprocess
from pathlib import Path
sha={'2024':'1372a65b43e311a2ac35eb9d07e6dc0e5eccba81739aaacb8e7588cabffee2aa','2024press':'204a212a3f271b9241361cff87cd9428f8beabb214b9133323702134603acbb4','2025':'b98b8e64feafc3f7b3b8630f4dcc2e89377f53cccdda1cd547a970296f3d6e5b'}
# Direct source tables have some decorative/merged grid columns; verify only six logical columns by exact coordinates.
scopes=[('2024','BM',1,0,7,8,list(range(9,13)),[0,2,3,4,5,6]),('2024','HRM',1,1,0,1,list(range(2,6)),list(range(6))),('2024press','BM',1,0,0,1,list(range(2,6)),[0,1,3,5,7,9]),('2024press','HRM',1,0,8,9,list(range(10,14)),[0,2,4,6,8,10]),('2025','BM',1,0,0,1,list(range(2,6)),list(range(6))),('2025','HRM',2,0,0,1,list(range(2,6)),list(range(6)))]
assert len(sys.argv)==5, "Usage: python script.py XAT2024_TABLE XAT2024_PRESS XAT2025_PRESS OUTPUT_JSON"
paths=dict(zip(sha,sys.argv[1:4]));out={}
for f,expected in sha.items():assert hashlib.sha256(Path(paths[f]).read_bytes()).hexdigest()==expected
for f,programme,page,ti,title,header,ris,cis in scopes:
 p=fitz.open(paths[f])[page-1];t=p.find_tables().tables[ti];rows=t.extract();pageXml=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',paths[f],'-'])).findall('.//{*}page')[page-1]
 words=[(float(w.get('xMin')),float(w.get('yMin')),float(w.get('xMax')),float(w.get('yMax')),w.text) for w in pageXml.findall('.//{*}word')]
 data=[];problems=[]
 def cell(ri,ci):
  txt=' '.join(rows[ri][ci].split());x0,y0,x1,y1=t.rows[ri].cells[ci]
  ws=[w for w in words if x0<(w[0]+w[2])/2<x1 and y0<(w[1]+w[3])/2<y1]
  b=' '.join(w[4] for w in sorted(ws,key=lambda w:(round(w[1],1),w[0])))
  if txt!=b:problems.append((ri,ci,txt,b))
  return txt
 heading=cell(title,0);assert heading==f'XLRI {programme} PROGRAM INTERVIEW CUTOFFS {f[:4]} (PERCENTILES)'
 assert [cell(header,c) for c in cis]==['STREAM','GENDER','TOTAL','QA','VALR','DM']
 for ri in ris:data.append([cell(ri,c) for c in cis])
 print(f,programme,'page',page,'verified cells',1+6+len(data)*6,'issues',problems)
 assert not problems
 out[(f,programme)]=data
assert out[('2024','BM')]==out[('2024press','BM')] and out[('2024','HRM')]==out[('2024press','HRM')]
payload=dict(issuer='XLRI — Xavier School of Management',reviewedOn='2026-12-28',sources=[
dict(year=2024,url='https://xatonline.in/assets/pdf/XAT-2024-Cut-Off-for-XLRI.pdf',sha256=sha['2024'],pages=1,corroborationUrl='https://www.xatonline.in/assets/pdf/XLRI-Announces-XAT%202024-Cutoffs-for-BM-HRM.pdf',corroborationSha256=sha['2024press'],tables=[dict(programme=x,page=1,rows=out[('2024',x)])for x in ['BM','HRM']]),
dict(year=2025,url='https://xatonline.in/assets/pdf/Press_Release_XLRI%20Cutoffs.pdf',sha256=sha['2025'],pages=3,corroborationUrl=None,corroborationSha256=None,tables=[dict(programme=x,page=i+1,rows=out[('2025',x)])for i,x in enumerate(['BM','HRM'])])])
Path(sys.argv[4]).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
