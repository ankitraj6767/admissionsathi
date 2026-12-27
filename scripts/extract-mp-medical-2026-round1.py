#!/usr/bin/env python3
"""Reproduce MP DME Round 1 aggregate MBBS/BDS rank and score pairs.
Requires PyMuPDF and Poppler. Reviewed public aggregate PDF, no individual records.
"""
import collections
import hashlib
import json
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path
import fitz

SOURCE='https://dme.mponline.gov.in/ql_dme/DMECounselling_Public/DMEUG/2026/Display%202026_%20Opening%20closing_30.pdf'
PORTAL='https://dme.mponline.gov.in/portal/services/dmemp/DMEUG/Profile/ProfileLoginHome.aspx'
SHA='e94e429301d81d668dfba23a7ec8d55a7f915def2e7965388775733ebfff4b39'
HEAD=['INST_CODE','INST_TYPE','INST_NAME','COURSE','OPENING AI RANK','CLOSING AI RANK','OPENING NEET AI SCORE','CLOSING NEET AI SCORE','ALLOTTED CATEGORY/CLASS','TOTAL ALLOTTED','MP DOMICILE STATUS']
TITLE='First Round Allotment Opening Closing - MP State Combined NEET UG Counselling 2026 (MBBS/BDS Course) (Date:- 24.08.2026)'
PAGE_ROWS=[47,47,47,47,39,36,41,37,47,37,38,39,30,9]
EDGES=[16.67,35.6,67.76,365.77,393.52,431.8,470.08,488.82,507.54,560.58,577.02,595.47]
CLASSES=['EWS/FF/OP','EWS/GS/OP','EWS/SN/OP','OBC/FF/OP','SC/FF/OP','SC/SN/OP','EWS/PH/OP','EWS/X/OP','NRI','OBC/GS/OP','OBC/PH/OP','OBC/SN/OP','OBC/X/OP','SC/GS/OP','SC/PH/OP','SC/X/OP','ST/GS/OP','ST/PH/OP','ST/SN/OP','ST/X/OP','UR/FF/OP','UR/GS/OP','UR/PH/OP','UR/SN/OP','UR/X/OP']
INTEGER=re.compile(r'[1-9]\d*')
SPACE=lambda s:' '.join(s.split())

def extract(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==SHA,'Source changed; full re-review required'
    doc=fitz.open(pdf);assert len(doc)==14
    with tempfile.TemporaryDirectory() as tmp:
        bbox=Path(tmp)/'poppler.html'
        subprocess.run(['pdftotext','-bbox-layout',str(pdf),str(bbox)],check=True)
        ns={'x':'http://www.w3.org/1999/xhtml'}
        pages=ET.parse(bbox).findall('.//x:page',ns)
    assert len(pages)==14
    records=[];scope_keys=set();codes={};courses=collections.Counter();doms=collections.Counter();allotted=0
    for page_no,(p,bp,expected) in enumerate(zip(doc,pages,PAGE_ROWS),1):
        tables=p.find_tables().tables
        assert len(tables)==1 and tables[0].col_count==11
        grid=tables[0].extract()
        assert SPACE(grid[0][0])==TITLE and grid[1]==HEAD and len(grid)==expected+2
        # Independently reconstruct all 11 printed columns (including multi-line
        # institution names) from Poppler word positions. Course word is the
        # bottom text baseline of each data row in this pinned source layout.
        words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in bp.findall('.//x:word',ns)]
        ys=sorted(v[2] for v in words if EDGES[3]<v[1]<EDGES[4] and v[0] in ('MBBS','BDS') and v[2]>170)
        assert len(ys)==expected
        prev=170
        for i,(r,y) in enumerate(zip(grid[2:],ys),1):
            obs=[]
            for j in range(11):
                ww=[v for v in words if EDGES[j]<=v[1]<EDGES[j+1] and prev+.5<v[2]<=y+.5]
                obs.append(' '.join(v[0] for v in sorted(ww,key=lambda x:(round(x[2],1),x[1]))))
            assert obs==[SPACE(v) for v in r],(page_no,i,obs,r)
            prev=y
            code,typ,name,course,op,cl,os,cs,cat,count,dom=obs
            assert INTEGER.fullmatch(code) and typ in ('GOVT','Private') and name and course in ('MBBS','BDS')
            assert cat in CLASSES and dom=='YES'
            assert all(INTEGER.fullmatch(v) for v in (op,cl,os,cs,count))
            assert 0<int(op)<=int(cl)<=3000000 and 0<int(cs)<=int(os)<=720 and int(count)>0
            k=(code,typ,course,cat,dom)
            assert k not in scope_keys
            scope_keys.add(k)
            if code not in codes:codes[code]=(typ,name)
            assert codes[code]==(typ,name)
            courses[course]+=1;doms[dom]+=1;allotted+=int(count)
            records.append(dict(id=f'{page_no}:{i}',code=code,instituteType=typ,institute=name,course=course,openingAir=int(op),closingAir=int(cl),openingScore=int(os),closingScore=int(cs),categoryClass=cat,totalAllotted=int(count),domicile=dom,page=page_no,row=i))
    assert len(records)==541 and len(scope_keys)==541 and len(codes)==47
    assert courses=={'MBBS':441,'BDS':100} and doms=={'YES':541} and allotted==6169
    assert max(collections.Counter((r['course'],r['instituteType'],r['categoryClass'],r['domicile']) for r in records).values())==20
    return dict(schemaVersion=1,issuer='Directorate of Medical Education, Madhya Pradesh',exam='MP State Combined NEET UG Counselling 2026',round='First Round',reportDate='2026-08-24',reviewedOn='2026-12-28',source=SOURCE,portal=PORTAL,sourceSha256=SHA,sourcePages=14,sourceRows=541,institutionCodes=47,courseRows=dict(courses),domicileRows=dict(doms),publishedTotalAllotted=allotted,records=records)

if __name__=='__main__':
    assert len(sys.argv)==3,'Usage: python extract-mp-medical-2026-round1.py reviewed.pdf output.json'
    d=extract(Path(sys.argv[1]));Path(sys.argv[2]).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
    print(len(d['records']),d['courseRows'],d['domicileRows'],d['publishedTotalAllotted'])
