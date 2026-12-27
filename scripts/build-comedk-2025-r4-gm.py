"""Verify and rebuild exact 2025 COMEDK GM Round 4 source facts. Requires PyMuPDF and Poppler."""
import json,re,collections,xml.etree.ElementTree as ET,hashlib,subprocess,sys,fitz
from pathlib import Path
assert len(sys.argv)==3, 'Usage: python script.py OFFICIAL_PDF OUTPUT_JSON'
path=sys.argv[1]
assert hashlib.sha256(Path(path).read_bytes()).hexdigest()=='f0c9cf51286b088cfe72884d51fd921fbb24efd2bdee8dfe75da54c2b9f0df08'
ns={'x':'http://www.w3.org/1999/xhtml'}
normal=lambda s:' '.join(s.split())
bbox=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',path,'-'])).findall('.//x:page',ns)
textpages=subprocess.check_output(['pdftotext','-layout',path,'-']).decode().split('\f')[:-1]
assert len(textpages)==50 and all('Round 4 Allotment' in p and '05.09.2025' in p for p in textpages)
facts=[];keys=set();branches={};colleges={};problems=[];counts=collections.Counter()
for page,p in enumerate(fitz.open(path),1):
 tt=p.find_tables().tables
 assert len(tt)==1,(page,len(tt))
 t=tt[0];rr=t.extract()
 words=[]
 for w in bbox[page-1].findall('.//x:word',ns):
  a=w.attrib;words.append((w.text,(float(a['xMin'])+float(a['xMax']))/2,(float(a['yMin'])+float(a['yMax']))/2))
 heads=rr[0]
 assert [normal(h) for h in heads[:3]]==['College Code','College Name','Seat Category']
 bs=[]
 for c,h in enumerate(heads[3:],3):
  match=re.fullmatch(r'([A-Z0-9]+)\s*-\s*(.+)',normal(h or ''))
  if not match:problems.append(('branch',page,c,h));continue
  code,title=match.groups();bs.append((code,title,c))
  if code in branches and branches[code]!=title:problems.append(('branch wording mismatch',code,title,branches[code]))
  branches[code]=title
 for ri,row in enumerate(rr[1:],1):
  if all(not (x or '').strip() for x in row):
   x0,y0,x1,y1=t.rows[ri].bbox
   assert not [w for w,x,y in words if x0<x<x1 and y0<y<y1], 'Decorative row has printed content'
   counts['decorative blank table rows']+=1;continue
  if not all(x is not None for x in row[:3]):problems.append(('row',page,ri,row[:3]));continue
  code,school,cat=map(normal,row[:3])
  if not re.fullmatch('E[0-9]{3}',code) or cat!='GM':problems.append(('row identity',page,ri,row[:3]));continue
  if code in colleges and colleges[code]!=school:problems.append(('college wording mismatch',code,school,colleges[code]))
  colleges[code]=school
  for bc,title,ci in bs:
   k=(code,bc)
   if k in keys:problems.append(('duplicate matrix cell',k,page))
   keys.add(k)
   val=row[ci]
   if val is None:problems.append(('null extraction',page,ri,ci));continue
   val=normal(val);cell=t.rows[ri].cells[ci]
   if cell is None:problems.append(('no cell geometry',page,ri,ci));continue
   x0,y0,x1,y1=cell
   word=[w for w,x,y in words if x0<x<x1 and y0<y<y1]
   if val=='':
    counts['blank']+=1
    if word:problems.append(('blank bbox not empty',page,ri,ci,word))
    continue
   if not re.fullmatch('[1-9][0-9]*',val):problems.append(('non-numeric',page,ri,ci,val));continue
   if word!=[val]:problems.append(('bbox mismatch',page,ri,ci,val,word))
   counts['numeric']+=1
   facts.append([code,bc,int(val),page,ri+1,ci+1])
 print(page,'cells',len(keys),'problems',len(problems),flush=True)
print('schools',len(colleges),'branches',len(branches),'cells',len(keys),'count',counts,'problems',len(problems),problems[:20])
assert not problems
assert len(keys)==len(colleges)*len(branches)
assert len(colleges)==150 and len(branches)==69 and len(keys)==10350 and counts=={'blank':10025,'numeric':325,'decorative blank table rows':1}
payload=dict(issuer='COMEDK',round=4,category='GM',year=2025,publishedOn='2025-09-05',reviewedOn='2026-12-28',portal='https://www.comedk.org/counselling-document-2025',url='https://www.comedk.org/uploads/Engineering-Cut-Off-Rank-after.pdf',sha256='f0c9cf51286b088cfe72884d51fd921fbb24efd2bdee8dfe75da54c2b9f0df08',pages=50,matrixCells=10350,numeric=325,blank=10025,colleges=colleges,branches=branches,records=facts)
Path(sys.argv[2]).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
