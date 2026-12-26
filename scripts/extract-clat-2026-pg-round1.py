"""Read only the published CLAT 2026 PG provisional list 1 cutoff summary tables.
No applicant rows, admit card identifiers, or inferred reservation ranks emitted.
"""
import argparse,hashlib,json,re,subprocess,multiprocessing
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from html import unescape
import pdfplumber

parser=argparse.ArgumentParser()
parser.add_argument('--index',required=True,type=Path)
parser.add_argument('--pdf-dir',required=True,type=Path)
parser.add_argument('--output',required=True,type=Path)
args=parser.parse_args()
source='https://clat2026.consortiumofnlus.ac.in/clat-2026/first-list.html'
expected_prefix='https://s3.ap-south-1.amazonaws.com/files2026.consortiumofnlus.ac.in/list1/PG-'
links=re.findall(r'<a href="(https://s3\.ap-south-1\.amazonaws\.com/files2026\.consortiumofnlus\.ac\.in/list1/PG-[^"]+\.pdf)"[^>]*>(.*?)</a>',args.index.read_text(),re.I|re.S)
assert len(links)==26 and len(set(x[0] for x in links))==26
def clean(v):return ' '.join(v.split())
def extract(item):
 i,(url,rawname)=item
 label=clean(unescape(rawname))
 assert url.startswith(expected_prefix) and label
 pdfpath=args.pdf_dir/f'{i:02}.pdf'
 cutoffs=[]; group=None; summary_from=None;summary_to=None
 with pdfplumber.open(pdfpath) as pdf:
  count=len(pdf.pages)
  # Summary tables are at the end of every reviewed issuer PDF.
  for page in pdf.pages[-2:]:
   for table in page.extract_tables():
    for ridx,row in enumerate(table):
     if not row or row[0]!='Reservation':continue
     columns=[row.index(name) for name in ['Reservation','Seats','AIR Cut-Off','Category Rank Cut-Off']]
     assert columns==sorted(columns),(i,'summary header',row)
     summary_from=page.page_number if summary_from is None else summary_from
     summary_to=page.page_number
     for cells in table[ridx+1:]:
      values=[cells[c] for c in columns]
      name,seats,air,category=values
      if not name:continue
      if name.startswith('Note :'):break
      if name=='Vertical Reservation':group='vertical';continue
      if name in ['Horizontal Reservation','Horizontals Reservation']:group='horizontal';continue
      assert group and seats and re.fullmatch(r'\d+',seats),(i,'unexpected cutoff row',values)
      assert all(cells[k] in [None,''] for k in range(len(cells)) if k not in columns),(i,'ambiguous cutoff grid',cells)
      def valid(v):
       return v is None or v=='' or v in ['**','-'] or re.fullmatch(r'\d+',v)
      assert valid(air) and valid(category),(i,'non-rank cutoff',values)
      # Preserve exact source marker as text; missing ranks are never zero.
      if air=='**' or category=='**':
       assert group=='horizontal' and air==category=='**',(i,'unexpected deemed fulfilled',values)
      for val in (air,category):
       if val and val.isdigit():assert int(val)>0,(i,'nonpositive rank')
      cutoffs.append(dict(reservation=clean(name.replace('-\n','-')),type=group,seats=int(seats),air=air or None,categoryRank=category or None,sourcePage=page.page_number))
 assert summary_from is not None and cutoffs,(i,'no official summary table')
 assert len({(x['reservation'],x['type']) for x in cutoffs})==len(cutoffs),(i,'duplicate exact category')
 # Independent source layout: compare every numeric/rank-marker sequence after
 # the cutoff title and before Note. No candidate line is read into output.
 txt=subprocess.run(['pdftotext','-layout','-f',str(max(1,count-1)),'-l',str(count),str(pdfpath),'-'],capture_output=True,text=True,check=True).stdout
 tail=txt.split('Cut-Off Rank Table',1)[1].split('Note :',1)[0]
 observed=[]
 for line in tail.splitlines():
  # Numeric summary values occupy the columns separated by large gaps.
  m=re.search(r'\s{2,}(\d+)\s{2,}(?:(\d+|\*\*)\s{2,})?(\d+|\*\*|-)\s*$',line)
  if m: observed.append([m.group(1),m.group(2),m.group(3)])
 expected=[[str(x['seats']),x['air'],x['categoryRank']] for x in cutoffs]
 assert observed==expected,(i,'layout validation differs',observed,expected)
 return dict(id=i,label=label,sourceUrl=url,sourceSha256=hashlib.sha256(pdfpath.read_bytes()).hexdigest(),sourcePages=[summary_from,summary_to],cutoffs=cutoffs)

with ProcessPoolExecutor(max_workers=2,mp_context=multiprocessing.get_context('fork')) as pool:
 rows=list(pool.map(extract,enumerate(links,1)))
 assert len(rows)==26
data=dict(schemaVersion=1,reviewedOn='2026-12-27',exam='CLAT 2026 PG',round='First Provisional Allotment List',sourceIndex=source,entries=rows)
args.output.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print('programmes',len(rows),'cutoff rows',sum(len(r['cutoffs']) for r in rows),'numeric AIR rows',sum(str(x['air']).isdigit() for r in rows for x in r['cutoffs']),'numeric category ranks',sum(str(x['categoryRank']).isdigit() for r in rows for x in r['cutoffs']))
