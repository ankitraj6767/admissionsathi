'''Rebuild official Maharashtra MBA/MMS Round II 2026 primary-pool Stage-I facts from an exact pinned PDF. Requires Poppler pdftotext.'''
import re,collections,sys,hashlib,subprocess,json
from pathlib import Path
assert len(sys.argv)==3, 'Usage: python script.py PDF OUTPUT.json'
src=Path(sys.argv[1]);SOURCE_HASH='71fda79be9ffae5257958b2d5a43df51127408a620af664880a0424a64afe7e6'
assert hashlib.sha256(src.read_bytes()).hexdigest()==SOURCE_HASH,'Official PDF changed; re-review required'
pages=subprocess.check_output(['pdftotext','-layout',str(src),'-']).decode('utf-8').split('\f')[:-1]
assert len(pages)==526
header_re=re.compile(r'\b(?:GOPENH|GOPENO|GOPENS)\b')
contexts={'GOPENH':'Home University Seats Allotted to Home University Candidates','GOPENO':'Other Than Home University Seats Allotted to Other Than Home University Candidates','GOPENS':'State Level Seats'}
summary=collections.Counter();rows=[];bad=[];seen={};unq=set()
for page,p in enumerate(pages,1):
 lines=p.splitlines()
 inst=re.search(r'^(\d{4,5}) - (.+)$',p,re.M); prog=re.search(r'^(\d{10}[A-Z]{0,2}) - (.+)$',p,re.M)
 if not inst or not prog:bad.append(('header',page));continue
 ik,inn=inst.groups();pk,pn=prog.groups()
 unq.add((ik,pk))
 for i,line in enumerate(lines):
  match=header_re.search(line)
  if not match:continue
  cat=match[0]
  prev=next((x.strip() for x in reversed(lines[:i]) if x.strip()),'')
  if prev!=contexts[cat]:summary[cat,'other-context']+=1;continue
  summary[cat,'target-column']+=1
  # Stage IV can precede Stage I in statewide tables. Find exact Stage-I
  # inside the current table block; never borrow a later pool.
  relevant=[]
  for j,l in enumerate(lines[i+1:],i+1):
   st=l.strip()
   if not st:continue
   if re.match(r'^(?:Home University Seats|Other Than Home University Seats|State Level Seats|Minority Seats|Legends)',st) or re.search(r'\b(?:GOPENH|GOPENO|GOPENS)\b',st):break
   relevant.append((j,l))
  stageidx=[z for z,(_,l) in enumerate(relevant) if l.strip()=='Stage-I']
  if len(stageidx)!=1 or stageidx[0]==0 or stageidx[0]+1>=len(relevant):
   summary[cat,'no-exact-stage-I']+=1;bad.append(('no-stage-I',page,cat,[(a,b.strip()[:100]) for a,b in relevant[:10]]));continue
  z=stageidx[0];(j,ranks),(k,stage),(l,scores)=relevant[z-1:z+2]
  # Header column centre and exact numeric field centre must be within 4 chars.
  center=(match.start()+match.end()-1)/2
  vals=[m for m in re.finditer(r'\b\d+\b',ranks) if abs((m.start()+m.end()-1)/2-center)<=4]
  scr=[m for m in re.finditer(r'\((\d+(?:\.\d+)?)\)',scores) if abs((m.start()+m.end()-1)/2-center)<=4]
  if not vals and not scr:summary[cat,'blank']+=1;continue
  if len(vals)!=1 or len(scr)!=1:
   summary[cat,'mismatch']+=1;bad.append(('mismatch',page,cat,center,ranks,scores));continue
  rank=int(vals[0][0]);score=scr[0][1]
  if not 1<=rank or not 0<=float(score)<=100:bad.append(('invalid',page,cat,rank,score));continue
  key=(ik,pk,cat)
  if key in seen:bad.append(('duplicate',page,cat,seen[key]));continue
  seen[key]=page
  rows.append(dict(page=page,instituteCode=ik,institute=inn,choiceCode=pk,programme=pn,category=cat,rank=rank,score=score,headerLine=i+1,rankLine=j+1,scoreLine=l+1))
  summary[cat,'numeric']+=1
print('unique',len(unq),'pages',len(pages),'rows',len(rows),'summary',summary)
assert not bad,bad[:5]
print('programmes represented',len({(r['instituteCode'],r['choiceCode']) for r in rows}),'institutes represented',len({r['instituteCode'] for r in rows}),'institutes all',len({x[0] for x in unq}))
print('example rows',rows[:3],rows[-3:])
print('rank min-max',min(r['rank'] for r in rows),max(r['rank'] for r in rows),'score min-max',min(float(r['score']) for r in rows),max(float(r['score']) for r in rows))
import xml.etree.ElementTree as ET
ns={'x':'http://www.w3.org/1999/xhtml'}
root=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',str(src),'-']))
bbox=[]
for page in root.findall('.//x:page',ns):
 words=[]
 for w in page.findall('.//x:word',ns):
  a=w.attrib
  x,y=(float(a['xMin'])+float(a['xMax']))/2,(float(a['yMin'])+float(a['yMax']))/2
  words.append((w.text,x,y))
 bbox.append(words)
errors=[]
for row in rows:
 words=bbox[row['page']-1]
 heads=[(x,y) for t,x,y in words if t==row['category']]
 ranks=[(x,y) for t,x,y in words if t==str(row['rank'])]
 scores=[(x,y) for t,x,y in words if t=='('+row['score']+')']
 stages=[y for t,x,y in words if t=='Stage-I']
 matches=[]
 for hx,hy in heads:
  for rx,ry in ranks:
   for sx,sy in scores:
    if abs(hx-rx)<1 and abs(hx-sx)<1 and hy<ry and 12<sy-ry<14 and ry-hy<140 and any(abs((ry+sy)/2-y)<0.1 for y in stages):
     matches.append((hx,hy,rx,ry,sx,sy))
 if len(matches)!=1:errors.append((row,matches))
 else:
  row['xCenterPt']=round(matches[0][0],3)
  row['stageYCenterPt']=round((matches[0][3]+matches[0][5])/2,3)
assert not errors,errors[:3]
assert len(rows)==648 and len(unq)==429 and len({x[0] for x in unq})==399
assert len({(r['instituteCode'],r['choiceCode']) for r in rows})==419
assert len({r['instituteCode'] for r in rows})==391
assert summary==collections.Counter({('GOPENH','target-column'):306,('GOPENH','numeric'):306,('GOPENO','target-column'):239,('GOPENO','numeric'):239,('GOPENS','target-column'):103,('GOPENS','numeric'):103,('GOPENH','other-context'):8,('GOPENO','other-context'):56})
payload=dict(schemaVersion=1,examYear=2026,academicYear='2026-27',reviewedOn='2026-12-28',round='CAP Round-II',stage='Stage-I',issuer='Directorate of Technical Education, Maharashtra State, Mumbai',source='https://mbaproject26api.4pindia.com/platform_api_26/common/getFile?filename=PG_MBA_CAP2_Cutoff_All_Institutes_2026_27.pdf&flag=11&round=cap2&course_name=mba',portal='https://mba2026.mahacet.org.in/mba_26/home',authority='https://cetcell.mahacet.org/cap-_2026-27/',sourceSha256=SOURCE_HASH,sourcePages=526,allChoiceScopes=429,allInstitutes=399,poolColumns=712,crossPoolExcluded=64,records=rows)
Path(sys.argv[2]).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
print('All 648 unique target pairs independently match PDF bbox coordinates; manifest written')
