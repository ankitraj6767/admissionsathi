"""Rebuild the bounded public facts from pinned official CSV / workbook snapshots.
Usage: python scripts/build-iit-jam-historical-ranks.py rankv2.csv MEQ26.xlsx OUTPUT.json
Requires openpyxl; inputs are never fetched implicitly.
"""
import csv, hashlib, json, re, sys
from pathlib import Path
from openpyxl import load_workbook
HASHES=('fbe453d8a0c842fac2b8861183d490e4c1f6fd1045bfd5989f0f24215fb9cc07','da86cf58805d4c187651e49f940bb2863b5ccec3a427280d334ea03624dc2065')
CATS=['GEN','OBC','SC','ST','EWS','GEN-PwD','OBC-PwD','SC-PwD','ST-PwD','EWS-PwD']
PAPERS=['BT','CY','EN','GG','MA','MS','PH']
def build(rank_path,meq_path):
 for p,h in zip((rank_path,meq_path),HASHES):
  assert hashlib.sha256(Path(p).read_bytes()).hexdigest()==h,'official source changed; new review required'
 ws=load_workbook(meq_path,read_only=True,data_only=True)['Sheet1']
 source={}
 for n,row in enumerate(ws.values,1):
  if n not in range(2,118):continue
  inst,title,paper=row[1:4]
  code=re.search(r'\((\d{4})\)',title).group(1);paper=re.search(r'\(([A-Z]{2})\)',paper).group(1)
  key=(inst,code,paper);assert key not in source and paper in PAPERS
  source[key]=(title,n)
 assert len(source)==116
 programs=[]
 for key,(title,n) in source.items():programs.append([*key,title,n])
 lookup={tuple(x[:3]):i for i,x in enumerate(programs)}
 records=[];seen=set();num=0
 with open(rank_path,newline='',encoding='utf-8') as f:
  rdr=csv.DictReader(f)
  assert rdr.fieldnames==['Round','Institute','Course ID','Paper Code']+[c+'_'+b for c in CATS for b in ['OPEN','CLOSE']]
  for n,r in enumerate(rdr,2):
   rnd=int(r['Round'].removeprefix('Round '));idx=lookup[(r['Institute'],r['Course ID'],r['Paper Code'])]
   assert 1<=rnd<=6 and (rnd,idx) not in seen;seen.add((rnd,idx))
   pairs=[]
   for c in CATS:
    a,b=r[c+'_OPEN'],r[c+'_CLOSE']
    if a==b=='-':pairs.append(None);continue
    assert re.fullmatch(r'[1-9][0-9]*',a) and re.fullmatch(r'[1-9][0-9]*',b) and int(a)<=int(b)
    pairs.append([int(a),int(b)]);num+=1
   records.append([rnd,idx,n,pairs])
 assert len(records)==696 and num==3527 and len(seen)==696
 return dict(schemaVersion=1,year=2026,reviewedOn='2026-12-28',issuer='Indian Institute of Technology Bombay, Organizing Institute JAM 2026',rankSource='https://jam2026.iitb.ac.in/files/rankv2.csv',rankPortal='https://jam2026.iitb.ac.in/ocRank.html',meqSource='https://jam2026.iitb.ac.in/files/MEQ26.xlsx',meqPortal='https://jam2026.iitb.ac.in/admMeq.html',brochure='https://jam2026.iitb.ac.in/files/JAM2026_Admission_Brochure.pdf',rankSha256=HASHES[0],meqSha256=HASHES[1],categories=CATS,programmes=programs,records=records)
if __name__=='__main__':
 assert len(sys.argv)==4
 result=build(*sys.argv[1:3]);Path(sys.argv[3]).write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
