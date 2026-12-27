#!/usr/bin/env python3
"""Reproduce Bihar 2026 UGMAC Round 2 official aggregate MBBS/BDS NEET rank pairs.
Requires PyMuPDF and Poppler. Explicit reviewed source; no network or applicant lists.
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

SOURCE='https://bceceboard.bihar.gov.in/pdf_Web/UGMAC26_OCR_R2.pdf'
PORTAL='https://www.bceceboard.bihar.gov.in/'
SHA='cc5fb179f028d653a99f5ef32c8193044f4de1830da55093bf8d46693dc11265'
HEAD=['INSTITUTE','COURSE','SEAT TYPE','CATEGORY','NEET OPENING RANK','NEET CLOSING RANK','UR OPENING RANK','UR CLOSING RANK','CAT OPENING RANK','CAT CLOSING RANK']
PAGE_ROWS=[49,52,50,42,42,9]
EDGES=[7.4,175.8,251.4,295.44,339.96,427.92,513.12,591.48,667.08,749.4,829.2]
CATEGORIES=['UR','SC','EWS','EBC','BC','ST','RCG','DQ','NRI','MM','SM','WQ']
INTEGER=re.compile(r'[1-9]\d*')
SPACE=lambda s:' '.join(s.split())

def extract(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==SHA,'Source changed; full re-review required'
    doc=fitz.open(pdf);assert len(doc)==6
    with tempfile.TemporaryDirectory() as tmp:
        bbox=Path(tmp)/'poppler.html'
        subprocess.run(['pdftotext','-bbox-layout',str(pdf),str(bbox)],check=True)
        ns={'x':'http://www.w3.org/1999/xhtml'}
        pages=ET.parse(bbox).findall('.//x:page',ns)
    assert len(pages)==6
    records=[];courses=collections.Counter();keys=set()
    for page_no,(p,bp,expected) in enumerate(zip(doc,pages,PAGE_ROWS),1):
        assert 'ROUND-2 OPENING AND CLOSING RANK OF UGMAC-2026' in SPACE(p.get_text())
        assert f'Page No:- {page_no} / 6' in SPACE(p.get_text())
        tables=p.find_tables().tables
        assert len(tables)==1 and tables[0].col_count==10
        grid=tables[0].extract()
        assert grid[0]==HEAD and len(grid)==expected+1
        # Independent Poppler reconstruction of all ten columns, including
        # wrapped institution names and blank UR/CAT cells. Seat-type baseline
        # marks the final text line of each row in this reviewed document.
        words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in bp.findall('.//x:word',ns)]
        ys=sorted(v[2] for v in words if EDGES[2]<v[1]<EDGES[3] and v[0] in ('General','Female') and v[2]>38)
        assert len(ys)==expected
        prev=38
        for i,(row,y) in enumerate(zip(grid[1:],ys),1):
            obs=[]
            for j in range(10):
                ww=[v for v in words if EDGES[j]<=v[1]<EDGES[j+1] and prev+.3<v[2]<=y+.3]
                obs.append(' '.join(v[0] for v in sorted(ww,key=lambda x:(round(x[2],1),x[1]))))
            assert obs==[SPACE(v) for v in row],(page_no,i,obs,row)
            prev=y
            institute,course,seat,category=obs[:4]
            key=tuple(obs[:4])
            assert institute and key not in keys and seat in ('General','Female') and category in CATEGORIES
            keys.add(key);courses[course]+=1
            assert all(INTEGER.fullmatch(v) for v in obs[4:6])
            for j in (4,6,8):
                aa,bb=obs[j:j+2]
                assert bool(aa)==bool(bb)
                if aa: assert INTEGER.fullmatch(aa) and INTEGER.fullmatch(bb) and 0<int(aa)<=int(bb)<=3000000
            if course not in ('M.B.B.S.','B.D.S.'):continue
            records.append(dict(id=f'{page_no}:{i}',institute=institute,course=course,seatType=seat,category=category,openingNeetRank=int(obs[4]),closingNeetRank=int(obs[5]),page=page_no,row=i))
    assert courses=={'M.B.B.S.':201,'B.D.S.':15,'B.V.Sc. & A.H.':19,'B.F.Sc.':6,'B.F.Sc.(Self Finance)':3}
    assert len(records)==216 and len(keys)==244 and len({r['institute'] for r in records})==35
    assert max(collections.Counter((r['course'],r['seatType'],r['category']) for r in records).values())==27
    return dict(schemaVersion=1,issuer='Bihar Combined Entrance Competitive Examination Board',exam='UGMAC-2026',round='Round 2',reviewedOn='2026-12-28',source=SOURCE,portal=PORTAL,sourceSha256=SHA,metric="NEET rank (source columns)",sourcePages=6,sourceRows=244,courseRows=dict(courses),includedRows=216,excludedOtherCourseRows=28,institutionLabels=35,records=records)

if __name__=='__main__':
    assert len(sys.argv)==3,'Usage: python extract-bihar-ugmac-2026-round2-ranks.py reviewed.pdf output.json'
    d=extract(Path(sys.argv[1]))
    Path(sys.argv[2]).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
    print(d['courseRows'],d['includedRows'],d['excludedOtherCourseRows'])
