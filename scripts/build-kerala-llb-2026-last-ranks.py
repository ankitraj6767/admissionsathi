"""Rebuild four CEE Kerala law aggregate source tables. Requires PyMuPDF and Poppler."""
import fitz,xml.etree.ElementTree as ET,json,re,hashlib,sys,subprocess
from collections import Counter
from pathlib import Path
source_hashes={'3-1':'ebfd41d4fc0c750740f9305e3bc5100d3d340e37e7da3b6e72964caea760d6ef','3-2':'72b8f903e9f899cfc52cb9f7657f4cef130da58a9ba7e81be201cfb2389ff6a5','5-1':'2e6d7e61cab4f66903b24735a914bc97ceaac6b145032ef6ebabb4db89957db4','5-2':'2bc8fca2e706f856543997996b0087325cf8a26f0b3d8d00461598bada4c6773'}
assert len(sys.argv)==6, "Usage: python script.py 3YEAR_P1 3YEAR_P2 5YEAR_P1 5YEAR_P2 OUTPUT_JSON"
paths=dict(zip(source_hashes,sys.argv[1:5]))
results={}
for source,sha in source_hashes.items():
 assert hashlib.sha256(Path(paths[source]).read_bytes()).hexdigest()==sha
 pages=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',paths[source],'-'])).findall('.//{*}page');rows=[];issues=[];counts=Counter()
 full=subprocess.check_output(['pdftotext','-layout',paths[source],'-']).decode().split('\f')[:-1]
 assert len(full)==len(pages)==(2 if source[0]=='3' else 5)
 assert source!='5-1' or all('First Phase Allotment (Provisional)' in p for p in full)
 date='17/08/2026' if source=='3-1' else '15/08/2026' if source=='5-1' else '03/09/2026'
 assert all(date in p and ('Three Year LLB' if source[0]=='3' else 'Integrated Five Year LLB') in p and ('First Phase Allotment' if source[2]=='1' else 'Second Phase Allotment') in p for p in full)
 for i,p in enumerate(fitz.open(paths[source])):
  tables=p.find_tables().tables
  assert len(tables)==1
  t=tables[0];rr=t.extract();programme=rr[0][0]
  assert rr[1]==['Name of College',None,'Type','SM','EZ','MU','BH','LA','DV','VK','BX','KN','KU','SC','ST','EW','Other Categories']
  words=[(float(w.get('xMin')),float(w.get('yMin')),float(w.get('xMax')),float(w.get('yMax')),w.text) for w in pages[i].findall('.//{*}word')]
  for ri,(r,cells) in enumerate(zip(rr[2:],t.rows[2:]),3):
   if r[1:] == [None]*16:
    programme=r[0] or ''
    # Exact visibly blank programme heading retained: no inferred prior heading.
    x0,y0,x1,y1=cells.bbox
    ws=[w for w in words if x0<(w[0]+w[2])/2<x1 and y0<(w[1]+w[3])/2<y1]
    assert ' '.join(w[4] for w in sorted(ws,key=lambda w:(round(w[1],1),w[0])))==programme
    continue
   if r==rr[1]:continue
   vals=[' '.join((s or '').split()) for s in r]
   for j,(cell,v) in enumerate(zip(cells.cells,vals)):
    assert cell is not None
    x0,y0,x1,y1=cell
    ws=[w for w in words if x0<(w[0]+w[2])/2<x1 and y0<(w[1]+w[3])/2<y1]
    other=' '.join(w[4] for w in sorted(ws,key=lambda w:(round(w[1],1),w[0])))
    if other!=v:issues.append((i+1,ri,j,v,other))
   assert re.fullmatch('[A-Z0-9]+',vals[0]) and vals[2] in ['G','S','A']
   for v in vals[3:16]:
    assert v=='-' or bool(re.fullmatch('[1-9][0-9]*',v)),v
    counts['dash' if v=='-' else 'numeric']+=1
   special=vals[16]
   if special:
    parts=special.split(', ')
    assert all(re.fullmatch('[A-Z0-9]+:[1-9][0-9]*',part) for part in parts),special
    counts['other category numeric']+=len(parts)
   else:counts['other empty']+=1
   rows.append([i+1,ri,programme,*vals])
 print(source,'rows',len(rows),'programmes',Counter(r[2] for r in rows),'counts',counts,'issues',len(issues),issues[:20])
 assert not issues
 assert len(set((r[2],r[3]) for r in rows))==len(rows)
 results[source]=rows
assert [len(results[k]) for k in source_hashes]==[24,24,62,62]
meta=[
 ('3-1','2026-08-17','First Phase Allotment','https://www.cee.kerala.gov.in/llb32026/list/p1_lrank_final.pdf',2),
 ('3-2','2026-09-03','Second Phase Allotment','https://cee.kerala.gov.in/llb32026/list/p2_lrank_final.pdf',2),
 ('5-1','2026-08-15','First Phase Allotment (Provisional)','https://cee.kerala.gov.in/llb52026/list/lastrank_p1.pdf',5),
 ('5-2','2026-09-03','Second Phase Allotment','https://cee.kerala.gov.in/llb52026/list/lastrank_p2_final.pdf',5)]
sources=[dict(id=id,date=date,phase=phase,url=url,sha256=source_hashes[id],pages=pages,rows=results[id]) for id,date,phase,url,pages in meta]
payload=dict(issuer='Office of the Commissioner for Entrance Examinations, Thiruvananthapuram',year=2026,reviewedOn='2026-12-28',portals=['https://cee.kerala.gov.in/llb32026/last_rank','https://cee.kerala.gov.in/llb52026/last_rank'],sources=sources)
Path(sys.argv[5]).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
