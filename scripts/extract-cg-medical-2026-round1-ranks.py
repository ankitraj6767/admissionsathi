#!/usr/bin/env python3
"""Reproduce official CGDME 2026 Round-1 aggregate STATE rank and score pairs.
Pinned public aggregate source; PyMuPDF and Poppler, no applicant records.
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

SOURCE='https://cdnbbsr.s3waas.gov.in/s34b4edc2630fe75800ddc29a7b4070add/uploads/2026/08/20260825134077093.pdf'
PORTAL='https://cgdme.admissions.nic.in/document/cg-state-neet-ug-mbbs-bds-2026-or-cr-round-1/'
SHA='8fb9cc78f95cf533faf595ce258496f87bc7d4731b42d0a365fa80925376b083'
HEAD=['Institute Name','Program\nName','Quota','Alloted\nCategory','Subcategory','Allotted\nGender','State\nOpening\nRank','State\nOpening\nRank NEET\nScore','State\nClosing\nRank','State\nClosing\nRank\nNEET\nScore']
TITLE='Chhattisgarh NEET UG (MBBS/BDS) 2026 Round-1 OR-CR'
PAGE_ROWS=[26,17,17,17,22,17,25,27,17,26,20,20,17,29,27,7]
EDGES=[22.9,320.39,385.67,451.69,503.53,566.53,611.08,666.76,726.04,773.58,821.4]
QUOTAS=['Govt. Quota','Management Quota','NRI Quota','Jain Minority Quota']
CATS=['UR','OBC','SC','ST','EWS','Special ST']
SUBCATS=['NO','EX','PH','FF']
INTEGER=re.compile(r'[1-9]\d*')
SPACE=lambda s:' '.join(s.split())

def extract(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==SHA,'Source bytes changed; re-review required'
    doc=fitz.open(pdf);assert len(doc)==16
    with tempfile.TemporaryDirectory() as tmp:
        bbox=Path(tmp)/'poppler.html'
        subprocess.run(['pdftotext','-bbox-layout',str(pdf),str(bbox)],check=True)
        ns={'x':'http://www.w3.org/1999/xhtml'}
        pages=ET.parse(bbox).findall('.//x:page',ns)
    assert len(pages)==16
    records=[];keys=set();courses=collections.Counter();quotas=collections.Counter();cats=collections.Counter();subs=collections.Counter();genders=collections.Counter()
    for page_no,(p,bp,expected) in enumerate(zip(doc,pages,PAGE_ROWS),1):
        tables=p.find_tables().tables
        assert len(tables)==1 and tables[0].col_count==10
        grid=tables[0].extract()
        assert SPACE(grid[0][0])==TITLE and grid[1]==HEAD and len(grid)==expected+2
        assert f'Page {page_no} of 16' in SPACE(p.get_text())
        # Independently reconstruct text/number values by Poppler program-word
        # baselines and column edges; midpoint boundaries capture wrapped
        # institute names/management quotas in this pinned layout.
        words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in bp.findall('.//x:word',ns)]
        ys=sorted(v[2] for v in words if EDGES[1]<v[1]<EDGES[2] and v[0] in ('MBBS','BDS') and v[2]>107)
        assert len(ys)==expected
        for i,(y,r) in enumerate(zip(ys,grid[2:]),1):
            lo=107 if i==1 else (ys[i-2]+y)/2
            hi=560 if i==len(ys) else (y+ys[i])/2
            obs=[]
            for j in range(10):
                ww=[v for v in words if EDGES[j]<=v[1]<EDGES[j+1] and lo<v[2]<=hi]
                obs.append(' '.join(v[0] for v in sorted(ww,key=lambda x:(round(x[2],1),x[1]))))
            assert obs==[SPACE(v) for v in r],(page_no,i,obs,r)
            name,course,quota,cat,sub,gender,opening,opening_score,closing,closing_score=obs
            assert name and course in ('MBBS','BDS') and quota in QUOTAS and cat in CATS and sub in SUBCATS and gender in ('Both','Female')
            key=tuple(obs[:6]);assert key not in keys;keys.add(key)
            assert all(INTEGER.fullmatch(v) for v in obs[6:])
            assert 0<int(opening)<=int(closing)<=3000000 and 0<int(closing_score)<=int(opening_score)<=720
            courses[course]+=1;quotas[quota]+=1;cats[cat]+=1;subs[sub]+=1;genders[gender]+=1
            records.append(dict(id=f'{page_no}:{i}',institute=name,course=course,quota=quota,category=cat,subcategory=sub,gender=gender,openingStateRank=int(opening),closingStateRank=int(closing),openingNeetScore=int(opening_score),closingNeetScore=int(closing_score),page=page_no,row=i))
    assert courses=={'MBBS':269,'BDS':62} and quotas=={'Govt. Quota':262,'Management Quota':58,'NRI Quota':10,'Jain Minority Quota':1}
    assert cats=={'UR':121,'OBC':80,'SC':61,'ST':50,'EWS':15,'Special ST':4}
    assert subs=={'NO':283,'EX':22,'PH':19,'FF':7} and genders=={'Both':196,'Female':135}
    assert len(records)==len(keys)==331 and len({r['institute'] for r in records})==28
    assert max(collections.Counter((r['course'],r['quota'],r['category'],r['subcategory'],r['gender']) for r in records).values())==21
    return dict(schemaVersion=1,issuer='Directorate of Medical Education, Chhattisgarh',exam='Chhattisgarh NEET UG (MBBS/BDS) 2026',round='Round-1',metric='State rank',reviewedOn='2026-12-28',source=SOURCE,portal=PORTAL,sourceSha256=SHA,sourcePages=16,sourceRows=331,institutionLabels=28,courseRows=dict(courses),quotaRows=dict(quotas),categoryRows=dict(cats),subcategoryRows=dict(subs),genderRows=dict(genders),records=records)

if __name__=='__main__':
    assert len(sys.argv)==3,'Usage: python extract-cg-medical-2026-round1-ranks.py reviewed.pdf output.json'
    d=extract(Path(sys.argv[1]));Path(sys.argv[2]).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
    print(len(d['records']),d['courseRows'],d['quotaRows'],d['genderRows'])
