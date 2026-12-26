import argparse,json,collections,re,unicodedata,hashlib,datetime
from pathlib import Path
parser=argparse.ArgumentParser(description='Reproduce a UGC source listing snapshot from public-table-only JSON evidence; no database or network.')
parser.add_argument('--college-rows',required=True,type=Path,help='11 public UGC college table columns, in source order')
parser.add_argument('--university-rows',required=True,type=Path,help='Public displayed university fields + source ID only (no other API fields)')
parser.add_argument('--retrieved-on',required=True,type=datetime.date.fromisoformat)
parser.add_argument('--out',required=True,type=Path)
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
out=args.out
out.mkdir(parents=True,exist_ok=True)
if any(out.iterdir()): raise SystemExit('Refusing to overwrite a nonempty snapshot output directory')
if args.retrieved_on>datetime.date.today()+datetime.timedelta(days=1): raise SystemExit('Future snapshot date')
norm=lambda s: unicodedata.normalize('NFKC',str(s)).casefold().strip()
key=lambda s: re.sub(r'[^a-z0-9]','', norm(s))
compact=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
digest=lambda b:hashlib.sha256(b).hexdigest()
refs=[]
files=['nirf-2025-cohort.json']+[f'nirf-2025-cohort-{i}.json' for i in range(2,6)]+[f'official-institution-identities-{i}.json' for i in range(1,6)]+['official-nongovernment-institution-identities-1.json']
for f in files:
 for x in json.loads((root/'data/verified'/f).read_text(encoding='utf-8-sig'))['institutions']:
  refs.append((x,f))
cities=collections.defaultdict(set)
for x,f in refs:
 if x.get('city') and x.get('state'):cities[x['state']].add(x['city'])
rows=json.loads(args.college_rows.read_text(encoding='utf-8'))
universities=json.loads(args.university_rows.read_text(encoding='utf-8'))
# Accept only the displayed public fields. Never copy additional API members.
expected={'id','name','address','pincode','state','status','type','website'}
assert all(isinstance(row,list) and len(row)==11 and all(isinstance(c,str) for c in row) and row[0]==str(i) for i,row in enumerate(rows,1))
assert all(isinstance(row,dict) and set(row)==expected and all(row[k] is None or isinstance(row[k],str) for k in expected) for row in universities)
all_name=collections.Counter((key(r[1]),norm(r[5])) for r in rows)
def ownership(r):
 if norm(r[9])=='government':return 'Government'
 if norm(r[9]).replace('-',' ')=='non government' and norm(r[10])=='unaided':return 'Private'
 return None
def postal_city(r):
 atoms=[a.strip() for a in re.split('[,\n\r;]+',r[3]) if a.strip()]
 hits=set()
 for c in cities[r[5]]:
  for a in atoms:
   match=re.fullmatch(r'(.*?)\s*[-–]?\s*(\d{3}\s?\d{3})',a)
   if match and norm(match.group(1))==norm(c):hits.add(c)
 return next(iter(hits)) if len(hits)==1 else None
def valid(r):
 return len(r)==11 and all(r[i] for i in [0,1,2,3,5,6]) and all_name[(key(r[1]),norm(r[5]))]==1 and int(r[0])>0 and r[4] not in ['NA','N/A']
def eligible(r):return valid(r) and ownership(r) and postal_city(r)
selected=[r for r in rows if eligible(r)]
print('candidate source-prioritized',len(selected))
ids={r[0] for r in selected}
# Round-robin additional complete district/address rows, including small states.
groups=collections.defaultdict(list)
for r in rows:
 if valid(r) and r[0] not in ids:
  groups[r[5]].append(r)
for a in groups.values():
 a.sort(key=lambda r:(not bool(r[4]), not bool(r[7]), not bool(r[9]),int(r[0])))
pos={state:0 for state in groups}
while len(selected)<1500:
 added=0
 for state in sorted(groups):
  idx=pos[state]
  if idx<len(groups[state]):
   selected.append(groups[state][idx]);pos[state]+=1;added+=1
   if len(selected)==1500:break
 if not added:break
selected.sort(key=lambda r:int(r[0]))
univ=[[str(r['id'])]+[re.sub(r'\s+',' ',str(r[k] or '')).strip() for k in ['name','address','pincode','state','status','type','website']] for r in universities]
assert len(selected)==1500 and len(univ)>0
assert len({r[0] for r in univ})==len(univ)
assert len({(key(r[1]),norm(r[5])) for r in selected})==len(selected)
parts=[]
for kind,subset in [('colleges',selected),('universities',univ)]:
 for i in range(0,len(subset),150):
  file=f'{kind}-{i//150+1:02d}.json'
  content=compact(subset[i:i+150])+'\n'; data=content.encode('utf8');(out/file).write_bytes(data)
  parts.append({'file':file,'kind':kind,'count':len(subset[i:i+150]),'sha256':digest(data)})
meta={'version':1,'retrievedOn':args.retrieved_on.isoformat(),'issuer':'University Grants Commission, India','sources':{'collegeTable':'https://www.ugc.gov.in/colleges','universityTable':'https://www.ugc.gov.in/universitydetails/university?type=LZ1FUMk6U2JWGNLvhWfVSA%3D%3D','universityTableEndpoint':'https://www.ugc.gov.in/universitydetails/Getuniversity_details?unitypeID=0'},'observedSourceCounts':{'colleges':len(rows),'universities':len(univ)},'selectedCounts':{'colleges':len(selected),'universities':len(univ)},'sourceRowsSha256':{'colleges':digest((compact(rows)+'\n').encode()),'universities':digest((compact(univ)+'\n').encode())},'selection':'All sampled college rows with unambiguous source name within state, required public listing fields, explicit Government or Non-Government/Unaided label and city+PIN address segment from prior reviewed state/city evidence; then round-robin by state, preferring district, year and management present, source serial ascending. All displayed university rows retained with source IDs; ambiguities remain source-only. This is a retrieved source listing, not proof of active admission/whole programme approval. College row number is snapshot position, not authoritative institution code.','parts':parts}
(out/'manifest.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
print('selected college states',len(set(r[5] for r in selected)),'universities',len(univ),'parts',len(parts),'bytes',sum((out/p['file']).stat().st_size for p in parts))
print('university state count',len(set(r[4] for r in univ)), 'source eligible colleges',sum(bool(eligible(r)) for r in selected))
