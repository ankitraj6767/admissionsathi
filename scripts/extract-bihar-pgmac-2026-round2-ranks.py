#!/usr/bin/env python3
"""Reproduce Bihar PGMAC 2026 revised Round-2 published aggregate NEET rank pairs.
Pinned issuer PDF; PyMuPDF and Poppler, no applicant records.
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

SOURCE='https://bceceboard.bihar.gov.in/pdf_Web/REV_PGMAC26_OCR_R2.pdf'
PORTAL='https://www.bceceboard.bihar.gov.in/'
SHA='6e688eabf2a6515cf20993f82760018fcfcb00329d60fb10a647fc93db646e2c'
HEAD=['COURSE TYPE','INSTITUTE','BRANCH','CATEGORY','SEAT TYPE','NEET OPENING RANK','NEET CLOSING RANK','UR OPENING RANK','UR CLOSING RANK','CAT OPENING RANK','CAT CLOSING RANK']
PAGE_ROWS=[70,71,71,71,71,67]
EDGES=[10.44,51.24,214.2,332.28,371.16,406.8,459.12,512.4,582.36,653.16,717.24,782.28]
TYPES=['DEGREE','DNB DEGREE','DNB DIPLOMA','DIPLOMA OPEN']
CATEGORIES=['UR','EBC','BC','SC','EWS','RCG','MM','SM','ST']
INTEGER=re.compile(r'[1-9]\d*')
SPACE=lambda s:' '.join(s.split())

def extract(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==SHA,'Source changed; fresh review required'
    doc=fitz.open(pdf);assert len(doc)==6
    with tempfile.TemporaryDirectory() as tmp:
        bbox=Path(tmp)/'poppler.html'
        subprocess.run(['pdftotext','-bbox-layout',str(pdf),str(bbox)],check=True)
        ns={'x':'http://www.w3.org/1999/xhtml'}
        pages=ET.parse(bbox).findall('.//x:page',ns)
    assert len(pages)==6
    records=[];keys=set();types=collections.Counter();codes=collections.Counter();seats=collections.Counter();branches=set();institutes=set()
    for page_no,(p,bp,expected) in enumerate(zip(doc,pages,PAGE_ROWS),1):
        assert 'REVISED OPENING AND CLOSING RANK OF PGMAC-2026 (ROUND-2)' in SPACE(p.get_text())
        assert f'Page No:- {page_no} / 6' in SPACE(p.get_text())
        tables=p.find_tables().tables;assert len(tables)==1 and tables[0].col_count==11
        grid=tables[0].extract()
        if page_no==1:assert grid.pop(0)==HEAD
        assert len(grid)==expected
        # Independent Poppler full-row reconstruction: seat-type text starts the
        # bottom baseline of each reviewed source row, including wrapped labels.
        words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in bp.findall('.//x:word',ns)]
        ys=sorted(v[2] for v in words if EDGES[4]<v[1]<EDGES[5] and v[0] in ('OPEN','FEMALE') and v[2]>29)
        assert len(ys)==expected
        prev=36 if page_no==1 else 29
        for i,(r,y) in enumerate(zip(grid,ys),1):
            obs=[]
            for j in range(11):
                ww=[v for v in words if EDGES[j]<=v[1]<EDGES[j+1] and prev+.3<v[2]<=y+.3]
                obs.append(' '.join(v[0] for v in sorted(ww,key=lambda x:(round(x[2],1),x[1]))))
            assert obs==[SPACE(v) for v in r],(page_no,i,obs,r)
            prev=y
            typ,inst,branch,code,seat=obs[:5]
            assert typ in TYPES and inst and branch and code in CATEGORIES and seat in ('OPEN SEAT','FEMALE SEAT')
            key=tuple(obs[:5]);assert key not in keys;keys.add(key)
            assert all(INTEGER.fullmatch(v) for v in obs[5:7])
            for j in (5,7,9):
                aa,bb=obs[j:j+2];assert bool(aa)==bool(bb)
                if aa:assert INTEGER.fullmatch(aa) and INTEGER.fullmatch(bb) and 0<int(aa)<=int(bb)<=3000000
            types[typ]+=1;codes[code]+=1;seats[seat]+=1;branches.add(branch);institutes.add(inst)
            records.append(dict(id=f'{page_no}:{i}',courseType=typ,institute=inst,branch=branch,category=code,seatType=seat,openingNeetRank=int(obs[5]),closingNeetRank=int(obs[6]),page=page_no,row=i))
    assert len(records)==len(keys)==421 and len(branches)==29 and len(institutes)==39
    assert types=={'DEGREE':358,'DNB DEGREE':27,'DNB DIPLOMA':31,'DIPLOMA OPEN':5}
    assert codes=={'UR':155,'EBC':84,'BC':65,'SC':57,'EWS':33,'RCG':11,'MM':9,'SM':5,'ST':2}
    assert seats=={'OPEN SEAT':332,'FEMALE SEAT':89}
    scopes=collections.Counter((r['courseType'],r['branch'],r['category'],r['seatType']) for r in records)
    assert len(scopes)==192 and max(scopes.values())==14
    return dict(schemaVersion=1,issuer='Bihar Combined Entrance Competitive Examination Board',exam='PGMAC-2026',round='Revised Round 2',metric='NEET rank (source columns)',reviewedOn='2026-12-28',source=SOURCE,portal=PORTAL,sourceSha256=SHA,sourcePages=6,sourceRows=len(records),institutionLabels=len(institutes),branchLabels=len(branches),courseTypeRows=dict(types),categoryRows=dict(codes),seatTypeRows=dict(seats),records=records)

if __name__=='__main__':
    assert len(sys.argv)==3,'Usage: python extract-bihar-pgmac-2026-round2-ranks.py reviewed.pdf output.json'
    d=extract(Path(sys.argv[1]));Path(sys.argv[2]).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
    print(len(d['records']),d['courseTypeRows'],d['seatTypeRows'])
