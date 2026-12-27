#!/usr/bin/env python3
"""Reproduce MP DME revised Round 2 aggregate MBBS/BDS rank and score pairs.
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

SOURCE='https://dme.mponline.gov.in/ql_dme/DMECounselling_Public/DMEUG/2026/Revised%20Second%20Round%20Allotment%20Opening%20Closing%202026_DME_UG_SR_REPORT_42.pdf'
PORTAL='https://dme.mponline.gov.in/portal/services/dmemp/DMEUG/Profile/ProfileLoginHome.aspx'
SHA='524db770af19cf32dbb05139a012ac4655e476b8328c831d42d106b72da9cd88'
HEAD=['INST_CODE','INST_TYPE','INST_NAME','COURSE','OPENING AI RANK','CLOSING AI RANK','OPENING NEET AI SCORE','CLOSING NEET AI SCORE','ALLOTTED CATEGORY/CLASS','TOTAL ALLOTTED','MP DOMICILE STATUS','NEED_TO_REPORT_STATUS']
TITLE='Revised Second Round Allotment Opening Closing - MP State Combined NEET UG Counselling 2026 (MBBS/BDS Course) (Date:- 11.09.2026)'
PAGE_ROWS=[26,31,43,22,23,26,24,25,26,22,24,29,25,12]
EDGES=[16.5,35.96,68.84,291.97,320.29,359.53,398.8,442.57,461.68,515.94,532.86,551.58,595.7]
CLASSES=['EWS/PH/OP','EWS/X/OP','NRI','OBC/GS/OP','OBC/PH/OP','OBC/SN/OP','OBC/X/OP','SC/GS/OP','SC/PH/OP','SC/X/OP','ST/GS/OP','ST/PH/OP','ST/SN/OP','ST/X/OP','UR/FF/OP','UR/GS/OP','UR/PH/OP','UR/SN/OP','UR/X/OP']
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
    records=[];scope_keys=set();codes={};courses=collections.Counter();doms=collections.Counter();report_counts=collections.Counter();allotted=0
    for page_no,(p,bp,expected) in enumerate(zip(doc,pages,PAGE_ROWS),1):
        tables=p.find_tables().tables
        assert len(tables)==1 and tables[0].col_count==12
        grid=tables[0].extract()
        assert SPACE(grid[0][0])==TITLE and grid[1]==HEAD and len(grid)==expected+2
        # Independently reconstruct all 12 printed columns (including multi-line
        # institution names) from Poppler word positions. Course word is the
        # bottom text baseline of each data row in this pinned source layout.
        words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in bp.findall('.//x:word',ns)]
        ys=sorted(v[2] for v in words if EDGES[3]<v[1]<EDGES[4] and v[0] in ('MBBS','BDS') and v[2]>202)
        assert len(ys)==expected
        prev=202
        for i,(r,y) in enumerate(zip(grid[2:],ys),1):
            obs=[]
            for j in range(12):
                ww=[v for v in words if EDGES[j]<=v[1]<EDGES[j+1] and prev+.5<v[2]<=y+.5]
                obs.append(' '.join(v[0] for v in sorted(ww,key=lambda x:(round(x[2],1),x[1]))))
            assert obs==[SPACE(v) for v in r],(page_no,i,obs,r)
            prev=y
            code,typ,name,course,op,cl,os,cs,cat,count,dom,report=obs
            assert INTEGER.fullmatch(code) and typ in ('GOVT','Private') and name and course in ('MBBS','BDS')
            assert cat in CLASSES and dom in ('YES','NO') and report=='YES'
            assert all(INTEGER.fullmatch(v) for v in (op,cl,os,cs,count))
            assert 0<int(op)<=int(cl)<=3000000 and 0<int(cs)<=int(os)<=720 and int(count)>0
            k=(code,typ,course,cat,dom,report)
            assert k not in scope_keys
            scope_keys.add(k)
            if code not in codes:codes[code]=(typ,name)
            assert codes[code]==(typ,name)
            courses[course]+=1;doms[dom]+=1;report_counts[report]+=1;allotted+=int(count)
            records.append(dict(id=f'{page_no}:{i}',code=code,instituteType=typ,institute=name,course=course,openingAir=int(op),closingAir=int(cl),openingScore=int(os),closingScore=int(cs),categoryClass=cat,totalAllotted=int(count),domicile=dom,needToReport=report,page=page_no,row=i))
    assert len(records)==358 and len(scope_keys)==358 and len(codes)==47
    assert courses=={'MBBS':266,'BDS':92} and doms=={'YES':348,'NO':10} and report_counts=={'YES':358} and allotted==2243
    assert max(collections.Counter((r['course'],r['instituteType'],r['categoryClass'],r['domicile'],r['needToReport']) for r in records).values())==20
    return dict(schemaVersion=1,issuer='Directorate of Medical Education, Madhya Pradesh',exam='MP State Combined NEET UG Counselling 2026',round='Revised Second Round',reportDate='2026-09-11',reviewedOn='2026-12-28',source=SOURCE,portal=PORTAL,sourceSha256=SHA,sourcePages=14,sourceRows=358,institutionCodes=47,courseRows=dict(courses),domicileRows=dict(doms),needToReportRows=dict(report_counts),publishedTotalAllotted=allotted,records=records)

if __name__=='__main__':
    assert len(sys.argv)==3,'Usage: python extract-mp-medical-2026-revised-round2.py reviewed.pdf output.json'
    d=extract(Path(sys.argv[1]));Path(sys.argv[2]).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
    print(len(d['records']),d['courseRows'],d['domicileRows'],d['needToReportRows'],d['publishedTotalAllotted'])
