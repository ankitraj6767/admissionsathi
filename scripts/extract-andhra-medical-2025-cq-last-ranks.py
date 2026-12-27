#!/usr/bin/env python3
"""Reproduce exact NTR UHS aggregate MBBS CQ 2025–26 historical last-rank pairs.
Requires PyMuPDF and Poppler. Explicit reviewed PDF, no network or candidate records.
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

SOURCE='https://drntr.uhsap.in/index/notification/20260507123811617.pdf'
PORTAL='https://drntr.uhsap.in/index/notification_admission'
SHA='ca2e97938aaebb7d19b0a3c413a4b1c52c4dadaa6a319f5d88210b58ff9acdae'
CATS=['BCA','BCB','BCC','BCD','BCE','EWS','MINORITY','OC','SC1','SC2','SC3','ST']
EDGES=[103.7,135.6,158.5,190.5,213.4,245.3,268.2,300.1,323.0,355.0,377.9,409.8,447.6,479.5,502.4,534.4,557.3,589.2,612.1,644.1,667.0,698.9,721.8,753.7]
P2_AREAS={'ANDHRA UNIVERSITY AREA':'AU','SRI VENKATESWARA UNIVERSITY AREA (SVU)':'SVU','STATE-WIDE INSTITUTION (SWI)':'SWI'}
TYPES=['Government','Private','Pvt-Minority']
INTEGER=re.compile(r'[1-9]\d*')
SPACE=lambda s:' '.join(s.split())

def extract(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==SHA,'Source changed; full re-review needed'
    D=fitz.open(pdf);assert len(D)==2
    with tempfile.TemporaryDirectory() as tmp:
        bbox=Path(tmp)/'poppler.html'
        subprocess.run(['pdftotext','-bbox-layout',str(pdf),str(bbox)],check=True)
        ns={'x':'http://www.w3.org/1999/xhtml'}
        pages=ET.parse(bbox).findall('.//x:page',ns)
        layout=subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True).split('\f')
    assert len(pages)==2
    grids=[]
    for page in D:
        tables=page.find_tables().tables
        assert len(tables)==1
        grids.append(tables[0].extract())
    first,second=grids
    assert len(first)==48 and all(len(r)==25 for r in first)
    assert len(second)==42 and all(len(r)==5 for r in second)
    assert first[0][0]=='Dr. NTR UNIVERSITY OF HEALTH SCIENCES, A.P., VIJAYAWADA - 520 008'
    assert 'Competent Authority Quota, 2025-26' in first[1][0]
    assert 'selected upto Phase-III (Except Special Categories)' in first[1][0]
    assert 'cannot be assessed for the year 2026-27' in first[1][0]
    assert first[3]==['']+['Score','RANK']*12
    assert re.findall(r'\b(?:BCA|BCB|BCC|BCD|BCE|EWS|MINORITY|OC|SC1|SC2|SC3|ST)\b',layout[0].splitlines()[5])==CATS
    assert second[0]==['Sl.N\no','College\nCode','Name of the College','Type','Intake for\n2025-26']
    assert second[-1]==['TOTAL',None,None,None,'6940']
    # Independently reconcile exact p2 names, codes, types and intake figures
    # against Poppler layout. Intake is only a source completeness cross-check;
    # it is NOT the CQ seat matrix and is omitted from public records.
    poppler_colleges={}
    for line in layout[1].splitlines():
        m=re.fullmatch(r'\s*(\d+)\s+([A-Z]+)\s+(.+?)\s+(Government|Private|Pvt-Minority)\s+(\d+)\s*',line)
        if m:
            serial,code,name,typ,intake=m.groups()
            assert code not in poppler_colleges
            poppler_colleges[code]=(serial,SPACE(name),typ,intake)
    by_code={};area=None;area_counts=collections.Counter();total_intake=0
    for r in second[1:-1]:
        if r[0] in P2_AREAS:
            area=P2_AREAS[r[0]]
            assert all(v is None for v in r[1:])
            continue
        serial,code,name,typ,intake=r
        assert area and int(serial)==len(by_code)+1 and typ in TYPES and code not in by_code
        assert poppler_colleges[code]==(serial,SPACE(name),typ,intake)
        by_code[code]=dict(code=code,collegeName=SPACE(name),collegeType=typ,area=area,rosterSerial=int(serial))
        area_counts[area]+=1;total_intake+=int(intake)
    assert set(by_code)==set(poppler_colleges) and len(by_code)==37
    assert area_counts=={'AU':21,'SVU':15,'SWI':1} and total_intake==6940
    # Independent Poppler bounding-box reconciliation of all 1008 printed
    # score/rank numeric positions, including both empty cells of every blank pair.
    words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in pages[0].findall('.//x:word',ns)]
    left=collections.defaultdict(list)
    for v in words:
        if v[1]<82 and 120<v[2]<565:left[round(v[2],2)].append(v)
    labels=[]
    for y,V in sorted(left.items()):
        s=' '.join(v[0] for v in sorted(V,key=lambda x:x[1]))
        if re.fullmatch(r'(?:[A-Z]+|SMCV- (?:APUR|AU|SVU))',s):labels.append((s,y))
    assert len(labels)==42 and len(first[4:46])==42
    counts=collections.Counter();records=[];scope_rows=collections.Counter();summary=None
    seen=set()
    for i,(r,(label,y)) in enumerate(zip(first[4:46],labels),1):
        if r[0]!=label:
            # The full official suffix is clipped by grid extraction. Both
            # independent Poppler bbox and layout print APUR, including R.
            assert r[0]=='SMCV- APU' and label=='SMCV- APUR' and re.search(r'^\s*SMCV- APUR\s+',layout[0],re.M)
        obs=['']*24
        for v in words:
            if abs(v[2]-y)<.3 and v[1]>82 and INTEGER.fullmatch(v[0]):
                indexes=[j for j,x in enumerate(EDGES) if abs(v[3]-x)<.12]
                assert len(indexes)==1 and not obs[indexes[0]],(label,v)
                obs[indexes[0]]=v[0]
        assert obs==r[1:],(label,obs,r[1:])
        if label in ('AU','SVU','SWI'):
            summary=label;aggregate=True
        else:
            aggregate=False
            assert summary
            if summary=='SWI':
                assert label in ('SMCV- APUR','SMCV- AU','SMCV- SVU')
                scope='SWI-'+label.split()[-1];code='SMCV'
            else:
                scope=summary;code=label
            c=by_code[code]
            assert c['area']==summary and (scope,code) not in seen
            seen.add((scope,code));scope_rows[scope]+=1
        for j,category in enumerate(CATS):
            score,rank=obs[2*j:2*j+2]
            assert bool(score)==bool(rank),(label,category,'partial pair')
            if score:
                assert INTEGER.fullmatch(score) and 0<int(score)<=720 and INTEGER.fullmatch(rank) and 0<int(rank)<=3000000
                counts['areaSummaryPairsExcluded' if aggregate else 'included']+=1
                if not aggregate:
                    records.append(dict(id=f'{i}:{category}',sourceLabel=label,scope=scope,code=code,collegeName=c['collegeName'],collegeType=c['collegeType'],rosterSerial=c['rosterSerial'],category=category,score=int(score),rank=int(rank),sourceRow=i))
            else:counts['areaSummaryBlankExcluded' if aggregate else 'collegeBlankExcluded']+=1
    assert counts=={'included':362,'collegeBlankExcluded':106,'areaSummaryPairsExcluded':35,'areaSummaryBlankExcluded':1}
    assert scope_rows=={'AU':21,'SVU':15,'SWI-APUR':1,'SWI-AU':1,'SWI-SVU':1}
    assert sum(counts.values())==42*12 and len(records)==362
    return dict(schemaVersion=1,issuer='Dr. NTR University of Health Sciences, A.P.',edition='2025–26',publishedOn='2026-05-07',reviewedOn='2026-12-28',source=SOURCE,portal=PORTAL,sourceSha256=SHA,sourcePages=2,sourceRows=42,collegeScopeRows=39,rosterColleges=37,categoryCells=504,scopeRows=dict(scope_rows),counts=dict(counts),records=records)

if __name__=='__main__':
    assert len(sys.argv)==3,'Usage: python extract-andhra-medical-2025-cq-last-ranks.py reviewed.pdf output.json'
    result=extract(Path(sys.argv[1]))
    Path(sys.argv[2]).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(result['counts'],result['scopeRows'])
