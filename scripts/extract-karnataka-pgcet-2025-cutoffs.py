"""Read only issuer's aggregate PGCET 2025 MBA/MCA last-rank PDF tables.
Each row retains exact source college code/name, programme wording, every
printed column (including '--' as null), round, seat type and PDF page.
No candidate-level data, conversion or forecast.
"""
import argparse,hashlib,json,re,subprocess
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('--source-dir',type=Path,required=True)
p.add_argument('--output',type=Path,required=True)
a=p.parse_args()
PREFIX='https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/'
scope={'R':('Rest Of karnataka',['1G','2AG','2BG','3AG','3BG','GM','NKN','SCG','STG']),'H':('371(j) Kalyana karnataka',['1H','2AH','2BH','3AH','3BH','GMH','SCH','STH'])}
rounds={'first':('First Round','PGCET 2025 FIRST ROUND ALLOTMENT CUT-OFF RANK FOR ','04-10-2025'),
        'second':('Second Round','PGCET-2025 SECOND ROUND CUT-OFF RANKS FOR ','25-10-2025'),
        'final':('Final Round','PGCET- 2025 FINAL ROUND CUT-OFF RANKS FOR ','07-11-2025')}
programmes={'B':'MBA','C':'MCA'}
# Exact expected source rows and pages. Extra/missing cells fail closed rather
# than silently shifting rank values or skipping a changed source release.
expected={
 'first':{'B':(24,293,315),'C':(15,191,193)},
 'second':{'B':(24,293,315),'C':(15,190,192)},
 'final':{'B':(24,294,316),'C':(15,191,193)},
}
docs=[]
for r,(roundname,heading,day) in rounds.items():
 for prog,programme in programmes.items():
  for s,(seat,columns) in scope.items():
   suffix=s+'_'+prog
   filename=(suffix if r=='final' else r+'_'+suffix)+'.pdf'
   url=PREFIX+('PGCET_2025_FIN_'+suffix+'.pdf' if r=='final' else 'PROF_CODE_'+prog+'_'+s+('_FIN.pdf' if r=='second' else 'kannada.pdf'))
   path=a.source_dir/filename;raw=path.read_bytes();assert raw.startswith(b'%PDF')
   extracted=subprocess.run(['pdftotext','-layout',str(path),'-'],capture_output=True,text=True,check=True).stdout
   pages=[pg for pg in extracted.split('\f') if pg.strip()]
   page_count,college_count,expected_rows=expected[r][prog]
   assert len(pages)==page_count,(filename,'page count')
   rows=[];colleges=set();timestamps=set()
   for page,txt in enumerate(pages,1):
    lines=[x.strip() for x in txt.splitlines() if x.strip()]
    if page==1:
     assert lines[:4]==['KARNATAKA EXAMINATIONS AUTHORITY','Non-Interactive Admission System - 2025-26',heading+programme,'Seat Type: '+seat+' Cut-Off Ranks'],(filename,lines[:4])
     lines=lines[4:]
    footer=re.fullmatch(r'Generated on: (\d{2}-\d{2}-\d{4} \d{2}:\d{2}:\d{2})\s+Page (\d+) of (\d+)',lines.pop())
    assert footer and footer.group(1).startswith(day) and int(footer.group(2))==page and int(footer.group(3))==page_count,(filename,'footer',page)
    timestamps.add(footer.group(1))
    i=0;page_rows=0
    while i<len(lines):
     m=re.fullmatch(r'College: (['+prog+prog.lower()+r']\d{3}) (.+)',lines[i]);assert m,(filename,page,'college identity',lines[i])
     code,name=m.groups();assert code.upper() not in colleges,(filename,code,'duplicate college')
     colleges.add(code.upper());i+=1
     assert i<len(lines) and lines[i].split()==['Course','Name',*columns],(filename,page,'shifted columns')
     i+=1;current=[]
     while i<len(lines) and not lines[i].startswith('College:'):
      line=lines[i]
      match=re.fullmatch(r'(.+?)\s+'+r'\s+'.join([r'(\d{1,6}|--)']*len(columns)),line)
      if match:
       course=match.group(1).strip();assert re.match(r'^(?:MASTER[S]? (?:IN|OF) (?:BUSINESS|COMPUTER)|BUSINESS ADMINISTRATION|MBA \(MANAGEMENT\))',course),(filename,page,'unexpected course start',course)
       vals=[None if v=='--' else int(v) for v in match.groups()[1:]]
       assert all(v is None or 0<v<=999999 for v in vals),(filename,page,'invalid rank')
       current.append(dict(course=course,ranks=vals))
      else:
       # Only continuation lines after a parsed source course row; no unnoticed
       # rank columns or headers. Preserve wording across line wrap.
       assert current and re.fullmatch(r'[A-Za-z][A-Za-z &(),.\-]*|\([A-Za-z &(),.\-]+',line),(filename,page,'unparsed row',line)
       old=current[-1]['course']
       current[-1]['course']=old+('' if old.endswith(('(','-')) else ' ')+line
      i+=1
     assert current,(filename,page,code,'no programme row')
     # Identical printed programme labels are kept separately by source ordinal; never choose or merge them.
     for n,row in enumerate(current,1):
      rows.append(dict(code=code,name=name,course=row['course'],ranks=row['ranks'],page=page,ordinal=n))
      page_rows+=1
    assert page_rows>0
   assert len(timestamps)==1 and len(colleges)==college_count and len(rows)==expected_rows,(filename,len(colleges),len(rows),'expected totals')
   numeric=sum(v is not None for row in rows for v in row['ranks'])
   docs.append(dict(id=r+'-'+s.lower()+'-'+programme.lower(),round=roundname,programme=programme,seatType=seat,sourceUrl=url,sourceSha256=hashlib.sha256(raw).hexdigest(),generatedOn=next(iter(timestamps)),pageCount=page_count,columns=columns,rows=rows,numericCells=numeric))
   print(filename,len(colleges),len(rows),numeric,'null',len(rows)*len(columns)-numeric)
manifest=dict(schemaVersion=1,reviewedOn='2026-12-27',issuer='Karnataka Examinations Authority',exam='PGCET 2025',academicCycle='2025-26',portal='https://cetonline.karnataka.gov.in/kea/pgcet2025',documents=docs)
a.output.write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+'\n')
print('TOTAL',len(docs),'pages',sum(d['pageCount'] for d in docs),'programme rows',sum(len(d['rows']) for d in docs),'numeric',sum(d['numericCells'] for d in docs),'null',sum(len(d['rows'])*len(d['columns'])-d['numericCells'] for d in docs))
