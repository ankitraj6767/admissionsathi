"""Rebuild COMEDK 2026 aggregate rank facts from two exact pinned issuer PDFs.
Requires PyMuPDF and Poppler pdftotext. Usage: python script.py R1.pdf R4.pdf OUTPUT.json
"""
import json,re,collections,xml.etree.ElementTree as ET,hashlib,subprocess,sys,fitz
from pathlib import Path
assert len(sys.argv)==4
source_paths=dict(zip(['r1','r4'],sys.argv[1:3]))
source_hashes={'r1':'63882516ef715cd5c8b1a0d3b962526364b264e9a60fa91473b859f7acd2188e','r4':'4a459d6a1b8c43de54d718913cebc737fad09254e0d9eb72944a8ffbdbf5f6a8'}
ns={'x':'http://www.w3.org/1999/xhtml'}
normal=lambda s:' '.join(s.split())
allfacts={};allkeys={};allbranches={};allcolleges={}
for src in ['r1','r4']:
 path=source_paths[src]
 assert hashlib.sha256(Path(path).read_bytes()).hexdigest()==source_hashes[src], 'Official COMEDK source changed; re-review required'
 with fitz.open(path) as pdf:
  assert len(pdf)==(160 if src=='r1' else 117)
  tables=[]
  for i,p in enumerate(pdf,1):
   tt=p.find_tables().tables
   assert len(tt)==1,(src,i,len(tt))
   t=tt[0]
   tables.append(dict(page=i, rows=t.extract(), cells=[[list(v) if v else None for v in row.cells] for row in t.rows]))
 bbox=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',path,'-'])).findall('.//x:page',ns)
 textpages=subprocess.check_output(['pdftotext','-layout',path,'-']).decode().split('\f')[:-1]
 assert len(textpages)==len(tables) and all(('Round 1 Allotment' if src=='r1' else 'Round 4 Allotment') in p and ('27.07.2026' if src=='r1' else '01.09.2026') in p for p in textpages)
 counts=collections.Counter();facts={};keys=set();branches={};colleges={};problems=[]
 for t in tables:
  page=t['page'];rr=t['rows'];cells=t['cells']
  words=[]
  for w in bbox[page-1].findall('.//x:word',ns):
   a=w.attrib;words.append((w.text,(float(a['xMin'])+float(a['xMax']))/2,(float(a['yMin'])+float(a['yMax']))/2))
  heads=rr[0]
  if [normal(h) for h in heads[:3]]!=['College Code','College Name','Seat Category']:problems.append(('header',src,page,heads[:3]));continue
  bs=[]
  for c,h in enumerate(heads[3:],3):
   match=re.fullmatch(r'([A-Z0-9]+)\s*-\s*(.+)',normal(h or ''))
   if not match:problems.append(('branch',src,page,c,h));continue
   code,title=match.groups();bs.append((code,title,c))
   if code in branches and branches[code]!=title:problems.append(('branch wording mismatch',code,title,branches[code]))
   branches[code]=title
  for ri,row in enumerate(rr[1:],1):
   if not all(x is not None for x in row[:3]):problems.append(('row',src,page,ri,row[:3]));continue
   code,school,cat=map(normal,row[:3])
   if not re.fullmatch('E[0-9]{3}',code) or cat not in ('GM','KKR') or (src=='r4' and cat!='GM'):problems.append(('row identity',src,page,ri,row[:3]));continue
   if code in colleges and colleges[code]!=school:problems.append(('college wording mismatch',code,school,colleges[code]))
   colleges[code]=school
   counts['table rows']+=1
   for bc,title,ci in bs:
    k=(code,bc,cat)
    if k in keys:problems.append(('duplicate matrix cell',k,page))
    keys.add(k)
    val=row[ci]
    if val is None:problems.append(('null extraction',page,ri,ci));continue
    val=normal(val)
    cell=cells[ri][ci]
    if cell is None:problems.append(('no cell geometry',page,ri,ci));continue
    x0,y0,x1,y1=cell
    word=[w for w,x,y in words if x0<x<x1 and y0<y<y1]
    if val=='':
     counts[(cat,'blank')]+=1
     if word:problems.append(('blank bbox not empty',page,ri,ci,word))
     continue
    if not re.fullmatch('[1-9][0-9]*',val):problems.append(('non-numeric',page,ri,ci,val));continue
    if word!=[val]:problems.append(('bbox mismatch',page,ri,ci,val,word))
    counts[(cat,'numeric')]+=1
    facts[k]=dict(collegeCode=code,college=school,branchCode=bc,branch=title,category=cat,rank=int(val),page=page,row=ri+1,column=ci+1)
 print(src,'pages',len(tables),'bbox',len(bbox),'branches',len(branches),'colleges',len(colleges),'keys',len(keys),'facts',len(facts),'counts',counts,'problems',len(problems),flush=True)
 assert not problems,problems[:15]
 assert len(colleges)==151 and len(branches)==76
 allfacts[src]=facts;allkeys[src]=keys;allbranches[src]=branches;allcolleges[src]=colleges
 for cat in ['GM','KKR']:
  print(cat,'rows',sum(k[2]==cat for k in facts),'matrix cells',sum(k[2]==cat for k in keys))
 assert len(keys)==len(colleges)*len(branches)*(2 if src=='r1' else 1)
a,b=allfacts.values()
assert set(allcolleges['r1'])==set(allcolleges['r4']) and set(allbranches['r1'])==set(allbranches['r4'])
gm1={k:r for k,r in a.items() if k[2]=='GM'};gm4=b
assert len(a)==1191 and len(gm1)==877 and len(gm4)==368 and gm4.keys()<=gm1.keys()
exact=[k for k in gm1.keys()&gm4.keys() if gm1[k]['college']==gm4[k]['college'] and gm1[k]['branch']==gm4[k]['branch']]
assert len(exact)==299
movement=collections.Counter('higher' if gm4[k]['rank']>gm1[k]['rank'] else 'lower' if gm4[k]['rank']<gm1[k]['rank'] else 'same' for k in exact)
assert movement=={'higher':275,'lower':24}
payload=dict(schemaVersion=1,year=2026,reviewedOn='2026-12-28',issuer='COMEDK',portal='https://www.comedk.org/counselling-document-2026',sources=[
 dict(round=1,publishedOn='2026-07-27',url='https://comedk.org/uploads/Engineering_Round-1_Cutoff_Ranks.%20Notified_on_27.07.2026.pdf',sha256=source_hashes['r1'],pages=160,matrixCells=22952,numeric=1191,blank=21761),
 dict(round=4,publishedOn='2026-09-01',url='https://www.comedk.org/uploads/Engineering-Cut-Off-Ranks-after-Round-4-Allotment-Notified-on%20-01.09.2026.pdf',sha256=source_hashes['r4'],pages=117,matrixCells=11476,numeric=368,blank=11108)],
 branches=[dict(code=k,round1=v,round4=allbranches['r4'][k]) for k,v in sorted(allbranches['r1'].items())],
 colleges=[dict(code=k,round1=v,round4=allcolleges['r4'][k]) for k,v in sorted(allcolleges['r1'].items())],
 records=[[round,r['collegeCode'],r['branchCode'],r['category'],r['rank'],r['page'],r['row'],r['column']] for round,fs in [(1,a),(4,b)] for r in fs.values()])
Path(sys.argv[3]).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
print('Verified 1,559 numeric cells and 32,869 blanks; 299 paired literal scopes')
