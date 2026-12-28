#!/usr/bin/env python3
"""Extract issuer AYUSH aggregate cutoff PDFs; independently reconcile all table cells."""
import hashlib,json,re,subprocess,sys,tempfile
import xml.etree.ElementTree as ET
from pathlib import Path
import fitz
BASE='https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/'
PDFS=[
('BAMS',153,2,'2026-11-02','11/20261102508163133.pdf','4adbc0a6d050259b47a467a43e93ecbdd463fc9fa9bc797092b63cfe29861186',11),
('BHMS',154,1,'2026-09-25','09/202609251157832083.pdf','de6d51f31486c70a5914f5303aa7b30207bacd56ad41c4e5d085bf233b322e9c',9),
('BHMS',154,3,'2026-11-02','11/202611021389600501.pdf','49222a838e92b7e60c15c4016347fc943d6c7441664d0452dea5d4417a85ce61',9)]
SPACE=lambda x:' '.join(x.split())
def extract(paths):
 records=[];documents=[];cells=0;legend_cells=0;anno=0;rev=0
 for path,(programme,pc,n,date,url,sha,ncols) in zip(paths,PDFS):
  assert hashlib.sha256(path.read_bytes()).hexdigest()==sha
  d=fitz.open(path);assert len(d)==1;p=d[0]
  title='Bachelor of Ayurveda Medicine and Surgery' if pc==153 else 'Bachelor of Homeopathy Medicine and Surgery'
  assert f'{title} 2026 [CODE-{pc}] Round- {n}' in SPACE(p.get_text())
  tables=p.find_tables().tables;assert len(tables)==2
  t,lt=tables;grid=t.extract();head=grid[0];raw=grid[1];assert len(grid)==3 and len(head)==len(raw)==ncols and head[:3]==['Sl.No.','Institute','Course'] and raw[0]=='1'
  legend=dict(lt.extract()[1:]);assert set(legend)==set(head[3:])
  assert SPACE(raw[2]).endswith(f'({programme})')
  with tempfile.TemporaryDirectory() as td:
   out=Path(td)/'bbox.html';subprocess.run(['pdftotext','-bbox-layout',str(path),str(out)],check=True)
   ns={'x':'http://www.w3.org/1999/xhtml'};page=ET.parse(out).findall('.//x:page',ns)[0]
  words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in page.findall('.//x:word',ns)]
  def check(v,cell):
   assert cell is not None
   x0,y0,x1,y1=cell
   ww=[w for w in words if x0<=(w[1]+w[3])/2<x1 and y0<=(w[2]+w[4])/2<y1]
   obs=' '.join(w[0] for w in sorted(ww,key=lambda w:(round(w[2],1),w[1])))
   assert obs==SPACE(v),(programme,n,obs,SPACE(v))
  for row,geom in zip(grid[:2],t.rows[:2]):
   for v,c in zip(row,geom.cells):check(v,c);cells+=1
  for row,geom in zip(lt.extract(),lt.rows):
   for v,c in zip(row,geom.cells):check(v,c);legend_cells+=1
  institute=SPACE(raw[1]);course=SPACE(raw[2])
  for code,printed in zip(head[3:],raw[3:]):
   printed=SPACE(printed)
   m=re.fullmatch(r'Min Rank - (\d+)(.*?)\s*Max Rank - (\d+)(.*)',printed);assert m
   a,b=int(m[1]),int(m[3]);aa,bb=m[2].strip(),m[4].strip()
   records.append(dict(programme=programme,programmeCode=pc,round=n,institute=institute,course=course,code=code,legend=legend[code],minRank=a,maxRank=b,minAnnotation=aa,maxAnnotation=bb,printed=printed))
   anno+=bool(aa or bb);rev+=a>b
  documents.append(dict(programme=programme,programmeCode=pc,round=n,listedOn=date,source=BASE+url,sha256=sha,recordCount=ncols-3,reconciledCells=2*ncols+2*(len(legend)+1)))
 return dict(schemaVersion=1,issuer='Guru Gobind Singh Indraprastha University',academicCycle='2026-27',metric='Min Rank / Max Rank (PDF source columns)',archive='https://ipu.admissions.nic.in/cut-off-2026-27/',reviewedOn='2026-12-28',recordCount=len(records),reconciledCells=cells+legend_cells,tableCells=cells,legendCells=legend_cells,annotatedRows=anno,reversedRows=rev,documents=documents,records=records)
if __name__=='__main__':
 assert len(sys.argv)==5
 d=extract(list(map(Path,sys.argv[1:4])));Path(sys.argv[4]).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
 print({k:v for k,v in d.items() if k.endswith(('Rows','Cells','Count'))})
