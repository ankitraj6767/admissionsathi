#!/usr/bin/env python3
"""Extract complete issuer Nursing cutoff PDFs and independently reconcile every cell."""
import hashlib,json,re,subprocess,sys,tempfile
import xml.etree.ElementTree as ET
from pathlib import Path
import fitz
BASE='https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/'
PDFS=[
(1,'2026-09-07','09/20260907631423136.pdf','7c9fe1e40aef77557641d5910577207e3040aaf9ae1ef95907493c06cbf6de64',8,15),
(2,'2026-09-15','09/20260915417384973.pdf','95e027034523a623807a85aefebb22b1e9309dd61ae9c91dd09a0c51a2ae7963',10,15),
(3,'2026-10-08','10/202610081713183846.pdf','ff1346e57945bcee9fe74a4c8fb9ba71ec1194a01a28d00a5a571df533e8b9f4',10,16)]
SPACE=lambda x:' '.join(x.split())
def extract(paths):
 records=[];documents=[];institutions=[];tot=0;empty=0;anns=0;reversed_count=0
 for path,(n,date,url,sha,nrows,ncols) in zip(paths,PDFS):
  assert hashlib.sha256(path.read_bytes()).hexdigest()==sha
  d=fitz.open(path);assert len(d)==1;p=d[0]
  assert f'(NEET) 2026 [CODE-115] Round- {n}' in SPACE(p.get_text())
  tables=p.find_tables().tables;t=tables[0];grid=t.extract()
  head=next(r for r in grid if r[1]=='Institute');assert len(head)==ncols
  legend=dict(tables[1].extract()[1:]) if n<=2 else {}
  assert set(legend)==set(head[3:]) if n<=2 else not legend
  with tempfile.TemporaryDirectory() as td:
   out=Path(td)/'bbox.html';subprocess.run(['pdftotext','-bbox-layout',str(path),str(out)],check=True)
   ns={'x':'http://www.w3.org/1999/xhtml'};page=ET.parse(out).findall('.//x:page',ns)[0]
  words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in page.findall('.//x:word',ns)]
  def check_cell(v,cell):
   assert cell is not None
   x0,y0,x1,y1=cell
   ww=[w for w in words if x0<=(w[1]+w[3])/2<x1 and y0<=(w[2]+w[4])/2<y1]
   obs=' '.join(w[0] for w in sorted(ww,key=lambda w:(round(w[2],1),w[1])))
   assert obs==SPACE(v),(n,obs,SPACE(v))
  # Also verify headers and printed legend independently.
  headidx=grid.index(head)
  for v,cell in zip(head,t.rows[headidx].cells):check_cell(v,cell)
  if n<=2:
   lt=tables[1]
   for lr,lg in zip(lt.extract(),lt.rows):
    for v,cell in zip(lr,lg.cells):check_cell(v,cell)
  rows=0;cnt=0;cells=0;blank=0
  for raw,geom in zip(grid,t.rows):
   if not raw[0] or not raw[0].isdigit():continue
   rows+=1;assert int(raw[0])==rows and len(raw)==ncols
   assert 'Only for Unmarried Female Candidates' in SPACE(raw[2])
   for v,cell in zip(raw,geom.cells):check_cell(v,cell);cells+=1
   inst=SPACE(raw[1]);programme=SPACE(raw[2]);institutions.append(dict(round=n,serial=rows,institute=inst,programme=programme))
   for code,value in zip(head[3:],raw[3:]):
    if not value:blank+=1;continue
    printed=SPACE(value)
    m=re.fullmatch(r'Min Rank - (\d+)(.*?)\s*Max Rank - (\d+)(.*)',printed);assert m,(n,printed)
    a,b=int(m[1]),int(m[3]);aa,bb=m[2].strip(),m[4].strip()
    records.append(dict(round=n,serial=rows,institute=inst,programme=programme,code=code,legend=legend.get(code),minRank=a,maxRank=b,minAnnotation=aa,maxAnnotation=bb,printed=printed))
    cnt+=1;anns+=bool(aa or bb);reversed_count+=a>b
  assert rows==nrows and cells==nrows*ncols and cnt+blank==rows*(ncols-3)
  tot+=cells;empty+=blank;documents.append(dict(round=n,listedOn=date,source=BASE+url,sha256=sha,instituteRows=rows,recordCount=cnt,emptyCells=blank,reconciledCells=cells,codes=[dict(code=c,legend=legend.get(c)) for c in head[3:]]))
 return dict(schemaVersion=1,issuer='Guru Gobind Singh Indraprastha University',academicCycle='2026-27',programmeCode=115,metric='Min Rank / Max Rank (PDF source columns)',archive='https://ipu.admissions.nic.in/cut-off-2026-27/',reviewedOn='2026-12-28',sourceRows=len(institutions),recordCount=len(records),reconciledCells=tot,emptyCells=empty,annotatedRows=anns,reversedRows=reversed_count,documents=documents,institutions=institutions,records=records)
if __name__=='__main__':
 assert len(sys.argv)==5
 d=extract(list(map(Path,sys.argv[1:4])));Path(sys.argv[4]).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
 print({k:v for k,v in d.items() if k.endswith(('Rows','Cells','Count'))})
