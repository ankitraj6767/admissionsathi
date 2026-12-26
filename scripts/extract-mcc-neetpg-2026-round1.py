"""Extract aggregate observed allotment rank extrema from MCC Round 1 final PDF.
No candidate category or individual allotment record is emitted.
"""
import argparse,hashlib,json,re,subprocess
from pathlib import Path
from collections import Counter,defaultdict
import fitz

parser=argparse.ArgumentParser()
parser.add_argument('--pdf',required=True,type=Path)
parser.add_argument('--output',required=True,type=Path)
args=parser.parse_args()
source='https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/10/202610241746468472.pdf'
source_index='https://mcc.nic.in/document/final-allotment-result-for-pg-counselling-round-1-dated-24-10-2026/'
# Exact PDF table rectangle columns: SNo, Rank, Allotted Quota, Allotted
# Institute, Course, Allotted Category, Candidate Category, Remarks.
edges=[0,44.91,89.82,179.63,538.88,651.15,696.06,752.18,842]
def normalize(words):
 return ' '.join(w[4] for w in sorted(words,key=lambda w:(round(w[1],1),w[0])))
groups={}; statuses=Counter(); serials=[]; previous_rank=0
with fitz.open(args.pdf) as pdf:
 assert len(pdf)==1735
 for pidx,page in enumerate(pdf):
  if pidx==0:continue # official quota/category legends and note
  words=page.get_text('words')
  bounds=sorted(set((round(d['rect'].y0,2),round(d['rect'].y1,2)) for d in page.get_drawings()
   if abs(d['rect'].x0)<.05 and abs(d['rect'].x1-44.91)<.05 and d['rect'].y1>d['rect'].y0))
  assert bounds,(pidx+1,'missing source grid')
  # Rebuild cells from source rectangle geometry; check row IDs exactly.
  for y0,y1 in bounds:
   cells=[[] for _ in range(8)]
   for w in words:
    yc=w[1]+(w[3]-w[1])/2;xc=w[0]+(w[2]-w[0])/2
    if y0<=yc<y1:
     matching=[k for k in range(8) if edges[k]<=xc<edges[k+1]]
     assert len(matching)==1,(pidx+1,'word outside reviewed source grid')
     cells[matching[0]].append(w)
   serial,rank,quota,institute,course,category,_candidate_category,remark=map(normalize,cells)
   if serial=='SNo':continue
   assert serial.isdigit() and rank.isdigit(),(pidx+1,'numeric serial/rank expected',serial,rank)
   n,r=int(serial),int(rank)
   assert n==len(serials)+1 and r>previous_rank,(pidx+1,'serial/rank ordering mismatch',n,r,previous_rank)
   serials.append((n,r));previous_rank=r
   statuses[remark]+=1
   if remark!='Allotted':continue
   assert quota and institute and course and category,(pidx+1,'incomplete allotment key',n)
   key=(quota,institute,course,category)
   if key not in groups:groups[key]=dict(firstRank=r,lastRank=r,firstPage=pidx+1,lastPage=pidx+1,allotmentCount=1)
   else:
    g=groups[key];g['lastRank']=r;g['lastPage']=pidx+1;g['allotmentCount']+=1
 assert len(serials)==28723,(len(serials),'reviewed serial count drift')
# Independent Poppler verifies every rank and serial, ensuring the grid parser
# did not omit source records. No individual rank list is written to disk.
layout=subprocess.run(['pdftotext','-layout',str(args.pdf),'-'],check=True,stdout=subprocess.PIPE,text=True).stdout
pairs=[]
for page in layout.split('\f')[1:]:
 for line in page.splitlines():
  m=re.match(r'^\s*(\d+)\s+(\d+)\s+\S',line)
  if m and m.start(1)<=5 and m.start(2)<=15:pairs.append((int(m.group(1)),int(m.group(2))))
assert pairs==serials,(len(pairs),len(serials),'independent serial/rank validation mismatch')
rows=[dict(quota=k[0],institution=k[1],programme=k[2],allottedCategory=k[3],**v) for k,v in groups.items()]
rows.sort(key=lambda x:(x['quota'],x['institution'],x['programme'],x['allottedCategory']))
data=dict(schemaVersion=1,reviewedOn='2026-12-27',exam='NEET PG 2026',round='MCC final Round 1',sourceUrl=source,sourceIndex=source_index,sourceSha256=hashlib.sha256(args.pdf.read_bytes()).hexdigest(),sourcePages=1735,sourceRecordCount=len(serials),remarks=dict(statuses),rows=rows)
keys=['quota','institution','programme','allottedCategory']
names=['quotas','institutionLabels','programmeLabels','allottedCategories']
values={name:sorted({r[k] for r in rows}) for k,name in zip(keys,names)}
indexes={k:{v:i for i,v in enumerate(values[name])} for k,name in zip(keys,names)}
data.update(values)
data['rowFields']=['quotaIndex','institutionIndex','programmeIndex','allottedCategoryIndex','firstRank','lastRank','firstPage','lastPage','allotmentCount']
data['rows']=[[indexes[k][r[k]] for k in keys]+[r[k] for k in data['rowFields'][4:]] for r in rows]
args.output.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
print('source records',len(serials),'remarks',statuses,'aggregate groups',len(rows),'institutions',len({r['institution'] for r in rows}),'programme labels',len({r['programme'] for r in rows}),'quota',sorted({r['quota'] for r in rows}),'allotted categories',sorted({r['allottedCategory'] for r in rows}))
