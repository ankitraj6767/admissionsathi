'''Rebuild exact COMEDK architecture 2026 aggregate cells from four pinned PDFs and official rank-scope notice.
Usage: python script.py R1.pdf R2.pdf R3.pdf R4.pdf notice.pdf OUTPUT.json
Requires PyMuPDF and Poppler pdftotext.
'''
import fitz,re,collections,xml.etree.ElementTree as ET,subprocess,json,hashlib,sys
from pathlib import Path
assert len(sys.argv)==7
notice_hash='30ec51284d67eb9ca9e4e3a9140f43051cc3817a5620662f34057759c7586474'
assert hashlib.sha256(Path(sys.argv[5]).read_bytes()).hexdigest()==notice_hash,'rank-list notice changed'
notice_text=subprocess.check_output(['pdftotext','-layout',sys.argv[5],'-']).decode()
assert 'Two Rank lists will be generated' in notice_text and 'Paper 2A' in notice_text and 'Paper 2B' in notice_text
ns={'x':'http://www.w3.org/1999/xhtml'}
normal=lambda s:' '.join(s.split())
urls=['https://comedk.org/uploads/Architecture-Cut_off_Ranks_after_Round-1_Allotment_Notified_on_12.08.2026.pdf','https://comedk.org/uploads/Architecture-Cut-off-Ranks-After-Round-2-Allotment_Notified-on-20.08.2026.pdf','https://www.comedk.org/uploads/Architecture-Cut-off-Ranks-After-Round-3%20-Allotment.%20Notified-on%20-02.09.2026.pdf','https://www.comedk.org/uploads/Architecture-Cut-off-Ranks-After-Round-4-Allotment-Notified-on-09.09.2026.pdf']
hashes=['16843990b6d1ae028231eade82cf9341b5cd8f3aee3b6ac63371ee8176fdbc21','e5297ba2d26c8917e6a30b4183c869dd27bc288ae763c0b5f7e0ac5117ef028a','b64eec4ef9e77b92f60cfe9d444693a3e50c54edc4b946519069fbf7f8687807','a98d897314ac07d73681f327f725ed67baa2762f7d432dc13d92600e6d603e52']
dates=['2026-08-12','2026-08-20','2026-09-02','2026-09-09']
rows=[];cells=[];sources=[];allcolleges={};allbranches={};allkeys={}
for round in range(1,5):
 path=sys.argv[round]
 assert hashlib.sha256(open(path,'rb').read()).hexdigest()==hashes[round-1]
 bbox=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',path,'-'])).findall('.//x:page',ns)
 textpages=subprocess.check_output(['pdftotext','-layout',path,'-']).decode().split('\f')[:-1]
 day=dates[round-1].split('-');date='.'.join(day[::-1])
 assert all(f'Round {round} Allotment' in x and date in x and 'Architecture' in x for x in textpages)
 counts=collections.Counter();keys=set();colleges={};branches={}
 d=fitz.open(path);assert len(d)==(2 if round==1 else 1)
 for i,p in enumerate(d,1):
  words=[]
  for w in bbox[i-1].findall('.//x:word',ns):
   a=w.attrib;words.append((w.text,(float(a['xMin'])+float(a['xMax']))/2,(float(a['yMin'])+float(a['yMax']))/2))
  tt=p.find_tables().tables;assert len(tt)==1;t=tt[0]
  table=t.extract();assert [normal(x) for x in table[0][:3]]==['College Code','College Name','Seat Type']
  bs=[]
  for c,h in enumerate(table[0][3:],3):
   m=re.fullmatch(r'([A-Z]+)\s*-\s*(.+)',normal(h));assert m
   code,label=m.groups()
   assert code not in branches or branches[code]==label
   branches[code]=label;bs.append((code,label,c))
  for ri,row in enumerate(table[1:],1):
   code,school,cat=map(normal,row[:3])
   assert re.fullmatch(r'E\d{3}',code) and cat in (['GM','KKR'] if round==1 else ['KKR'] if round==2 else ['GM'])
   assert code not in colleges or colleges[code]==school;colleges[code]=school
   for bc,label,ci in bs:
    key=(code,bc,cat);assert key not in keys;keys.add(key)
    val=normal(row[ci]);x0,y0,x1,y1=t.rows[ri].cells[ci]
    ww=[w for w,x,y in words if x0<x<x1 and y0<y<y1]
    cells.append([round,code,bc,cat,int(val) if val else None,i,ri+1,ci+1])
    if val=='':assert ww==[],(round,i,ri,ci,ww);counts[(cat,'blank')]+=1;continue
    assert re.fullmatch(r'[1-9][0-9]*',val) and ww==[val],(round,i,ri,ci,val,ww)
    counts[(cat,'numeric')]+=1
    rows.append(dict(round=round,collegeCode=code,college=school,branchCode=bc,branch=label,category=cat,rank=int(val),page=i,row=ri+1,column=ci+1))
 assert len(colleges)==19 and len(branches)==4 and len(keys)==19*4*(2 if round==1 else 1)
 assert counts==[collections.Counter({('GM','numeric'):22,('GM','blank'):54,('KKR','numeric'):8,('KKR','blank'):68}),collections.Counter({('KKR','numeric'):4,('KKR','blank'):72}),collections.Counter({('GM','numeric'):17,('GM','blank'):59}),collections.Counter({('GM','numeric'):8,('GM','blank'):68})][round-1],counts
 allcolleges[round]=colleges;allbranches[round]=branches;allkeys[round]=keys
 sources.append(dict(round=round,publishedOn=dates[round-1],url=urls[round-1],sha256=hashes[round-1],pages=len(d),matrixCells=len(keys),numeric=sum(n for (c,s),n in counts.items() if s=='numeric'),blank=sum(n for (c,s),n in counts.items() if s=='blank')))
 print(round,'verified',counts,'branches',branches)
assert len(rows)==59
assert len(cells)==380
assert all(allcolleges[1]==allcolleges[r] and allbranches[1]==allbranches[r] for r in (2,3,4))
# Reconciliation exact numeric subsets; no category crosswalk.
rr1={(r['collegeCode'],r['branchCode'],r['category']):r for r in rows if r['round']==1}
for r,expected in [(2,(4,3,1)),(3,(17,17,0)),(4,(8,8,0))]:
 rrx={(x['collegeCode'],x['branchCode'],x['category']):x for x in rows if x['round']==r}
 assert rrx.keys()<=rr1.keys()
 assert (len(rrx),sum(v['rank']>rr1[k]['rank'] for k,v in rrx.items()),sum(v['rank']==rr1[k]['rank'] for k,v in rrx.items()))==expected
payload=dict(schemaVersion=1,year=2026,reviewedOn='2026-12-28',issuer='COMEDK',portal='https://www.comedk.org/counselling-document-2026',rankNotice='https://comedk.org/uploads/NOTIFICATION-ARCHITECTURE-2026-COUNSELLING-PROCESS-NOTIFIED-ON-22-JUNE-2026%20final.pdf',rankNoticeSha256=notice_hash,sources=sources,branches=[dict(code=k,label=v) for k,v in sorted(allbranches[1].items())],colleges=[dict(code=k,label=v) for k,v in sorted(allcolleges[1].items())],cells=cells)
Path(sys.argv[6]).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
print('380/380 cells and exact rank-list scopes verified')
