import re,json,hashlib,subprocess,argparse
from datetime import date
from pathlib import Path
parser=argparse.ArgumentParser(description='Extract official sampled CRL score/rank tables from retrieved JEE Advanced reports; no candidate identifiers are emitted.')
parser.add_argument('--pdf-dir',required=True,type=Path)
parser.add_argument('--output',required=True,type=Path)
parser.add_argument('--reviewed-on',required=True,type=date.fromisoformat)
args=parser.parse_args()
years=[]
for year in range(2021,2027):
 pdf=args.pdf_dir/f'{year}.pdf'
 # Extract report front matter locally; no source text or personal data is written.
 raw=subprocess.run(['pdftotext','-layout','-f','1','-l','35',str(pdf),'-'],check=True,stdout=subprocess.PIPE,text=True).stdout
 start=r'(?mi)^\s*(?:6\.\d+\.?\s+)?Aggregate Total Marks with Different Ranks in CRL\s*$' if year!=2022 else r'(?mi)Aggregate Total with CRL\s+CRL.*$'
 end=r'(?mi)^\s*(?:6\.\d+\.?\s+)?Aggregate Total Marks with Different Ranks in GEN-EWS\s*$' if year!=2022 else r'(?mi)Aggregate Total with\s+GEN-EWS Rank'
 m=re.search(start,raw); assert m,year
 n=re.search(end,raw[m.end():]); assert n,year
 begin=m.end();finish=begin+n.start()
 part=raw[begin:finish]
 page_from=raw[:m.start()].count('\f')+1
 page_to=raw[:finish].count('\f')+1
 by={}; repeats=[]; conflict=[]
 for line in part.splitlines():
  if not re.fullmatch(r'\s*\d+(?:\s+\d+)+\s*',line):continue
  vals=list(map(int,line.split()))
  if len(vals)%2:raise SystemExit(f'Unexpected odd table row in {year}; manual source review required')
  for r,s in zip(vals[::2],vals[1::2]):
   if not(1<=r<=100000 and 1<=s<=360): raise SystemExit(f'Unexpected out-of-range table row in {year}; manual source review required')
   if r in by:
    if by[r]==s:repeats.append([r,s])
    else:conflict.append([r,by[r],s])
   else:by[r]=s
 # invalid duplicate anchors conflict: remove both values without replacing
 for r,*_ in conflict:by.pop(r,None)
 points=sorted(by.items())
 inversions=[(x,y) for x,y in zip(points,points[1:]) if x[1]<y[1]]
 print(year,page_from,page_to,len(points),points[:2],points[-2:],'repeat',repeats,'conflicts',conflict,'inversions',inversions)
 if inversions:
  raise SystemExit('Non-monotonic evidence: inspect, no silent correction')
 years.append(dict(year=year,maxMarks=360,sourceUrl=f'https://jeeadv.ac.in/reports/{year}.pdf#page={page_from}',sourcePages=[page_from,page_to],pdfSha256=hashlib.sha256(pdf.read_bytes()).hexdigest(),duplicateIdenticalRows=repeats,conflictingRanksOmitted=conflict,rankScorePairs=points))
d=dict(schemaVersion=1,reviewedOn=args.reviewed_on.isoformat(),exam='JEE Advanced',rankList='Common Rank List (CRL)',notes=['Issuer aggregate-score tables are sampled ranks, not complete individual data. No candidate identifiers, names, or personally identifiable records retained.','Identical repeated anchors in source tables are deduplicated; missing ranks are not invented and contradictory rank values are omitted.','Scores alone are not proof of CRL eligibility; separate subject-wise qualifying thresholds apply.'],years=years)
args.output.write_text(json.dumps(d,indent=2)+'\n')
