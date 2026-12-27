#!/usr/bin/env python3
"""Reproduce issuer-only aggregate closure manifest; input PDF explicitly supplied.
Requires PyMuPDF and Poppler pdftotext. No candidate records or network access.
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

SOURCE = "https://medadmgujarat.ncode.in/web/ug2026/Compiled_Closure_UG_202627.pdf?V=1"
PORTAL = "https://medadmgujarat.org/ug/home.aspx"
SHA = "a8d0a8149ebb67e5a7a701bddc293b08215110bcd5584579231ae81d84fcaf34"
PAGE_ROWS = [50,44,17,33,55,46,41,30,28,28,26,24,21]
CATEGORIES = [('OPEN',2,6),('SC',6,11),('ST',11,16),('SE',16,21),('EW',21,26)]
SECTIONS = ['MEDICAL','DENTAL','AYURVEDIC','HOMEOPATHY']
LABEL = re.compile(r'([A-Z0-9]+) - (GQ|MQ|NQ|LQ|AQ)')
DECIMAL = re.compile(r'\d+(?:\.\d+)?')
INTEGER = re.compile(r'[1-9]\d*')
EDGES = [455.6,500.7,545.7,590.7,651.8,696.8,741.8,786.8,831.8,888.1,933.1,978.1,1023.1,1068.1,1123.6,1168.6,1213.6,1258.6,1303.6,1361.6,1406.6,1451.6,1496.6,1544.0]
HEAD = ['Inst.Label','Inst.Name','Neet\nPercentile','Neet\nScore','Neet\nRank','Gen.\nMerit No'] + ['Neet\nPercentile','Neet\nScore','Neet\nRank','Gen.\nMerit\nNO','Cat.\nMerit\nNO']*3 + ['Neet\nPercentile','Neet\nScore','Neet\nRank','Gen.\nMerit\nNO','Cat.\nMerit NO']

def extract(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == SHA, "Source bytes changed; re-review required"
    with tempfile.TemporaryDirectory() as tmp:
        bbox = Path(tmp)/"source.html"
        subprocess.run(["pdftotext","-bbox-layout",str(pdf),str(bbox)],check=True)
        ns = {'x':'http://www.w3.org/1999/xhtml'}
        poppler = ET.parse(bbox).findall('.//x:page',ns)
    source = fitz.open(pdf)
    assert len(source)==len(poppler)==13
    counts = collections.Counter()
    section_counts = collections.Counter()
    published = []
    seen = set()
    section = None
    section_idx = 0
    for page_no,(page,bp,expected) in enumerate(zip(source,poppler,PAGE_ROWS),1):
        tables = page.find_tables().tables
        assert len(tables)==1 and tables[0].col_count==26
        grid=tables[0].extract()
        assert grid[0][0]=='Institutewise Last Rank of UG-2026' and grid[2]==HEAD
        assert [grid[1][i] for _,i,_ in CATEGORIES]==[c for c,_,_ in CATEGORIES]
        assert '99999 indicate the seat had been converted according to the rules of the admission committee' in ' '.join(page.get_text().split())
        words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in bp.findall('.//x:word',ns)]
        left=collections.defaultdict(list)
        for word in words:
            if word[1]<100 and word[2]>100:
                left[round(word[2],2)].append(word)
        labels=[]
        for y,ww in sorted(left.items()):
            label=' '.join(w[0] for w in sorted(ww,key=lambda w:w[1]))
            if LABEL.fullmatch(label):labels.append((label,y))
        rows=[r for r in grid[3:] if LABEL.fullmatch(r[0] or '')]
        assert len(rows)==expected and [r[0] for r in rows]==[l[0] for l in labels],f"Row reconciliation failed page {page_no}"
        positions=dict(labels)
        assert len(positions)==len(rows)
        ordinal=0
        for row in grid[3:]:
            if row[0] in SECTIONS:
                assert row[0]==SECTIONS[section_idx] and all(x is None for x in row[1:])
                section=row[0];section_idx+=1
                continue
            m=LABEL.fullmatch(row[0] or '')
            assert m and section and row[1]
            label,y=row[0],positions[row[0]]
            ordinal+=1
            assert (section,label) not in seen
            seen.add((section,label));section_counts[section]+=1
            # Independent Poppler word positions reconcile all 24 numeric cells,
            # including blanks, converted markers, fractional merit and zero placeholders.
            obs=['']*24
            for v in words:
                if abs(v[2]-y)<.3 and v[1]>380 and DECIMAL.fullmatch(v[0]):
                    indexes=[j for j,x in enumerate(EDGES) if abs(v[3]-x)<.11]
                    assert len(indexes)==1 and not obs[indexes[0]],(page_no,label,v)
                    obs[indexes[0]]=v[0]
            assert obs==row[2:],(page_no,label,obs,row[2:])
            for category,start,end in CATEGORIES:
                values=row[start:end]; triple=values[:3];merits=values[3:]
                assert all(not x or DECIMAL.fullmatch(x) for x in values)
                if '99999' in merits:
                    assert not any(triple)
                    counts['converted']+=1
                elif all(triple):
                    percentile,score,rank=triple
                    assert all(merits) and DECIMAL.fullmatch(percentile) and 0<float(percentile)<=100
                    assert INTEGER.fullmatch(score) and 0<int(score)<=720
                    assert INTEGER.fullmatch(rank) and 0<int(rank)<=3000000
                    counts['published']+=1
                    published.append(dict(id=f'{page_no}:{ordinal}:{category}',course=section,code=m[1],quota=m[2],collegeName=' '.join(row[1].split()),category=category,percentile=percentile,score=int(score),rank=int(rank),page=page_no,row=ordinal))
                elif not any(triple):
                    if all(x in ('','0') for x in merits):counts['blankOrZero']+=1
                    else:counts['meritOnly']+=1
                else:raise ValueError(f"Partial NEET triple at {page_no}:{ordinal}:{category}")
    assert section_idx==4
    assert counts=={'published':564,'converted':370,'blankOrZero':1252,'meritOnly':29}
    assert section_counts=={'MEDICAL':111,'DENTAL':35,'AYURVEDIC':122,'HOMEOPATHY':175}
    assert sum(counts.values())==443*5
    return dict(schemaVersion=1,issuer='Admission Committee for Professional Undergraduate Medical Educational Courses, Gujarat',edition='2026–27',reviewedOn='2026-12-28',source=SOURCE,portal=PORTAL,sourceSha256=SHA,sourcePages=13,sourceRows=443,sectionRows=dict(section_counts),categoryCells=2215,counts=dict(counts),records=published)

if __name__=='__main__':
    assert len(sys.argv)==3, "Usage: python extract-gujarat-medical-2026-compiled-closure.py reviewed.pdf output.json"
    result=extract(Path(sys.argv[1]))
    Path(sys.argv[2]).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(result['counts'],result['sectionRows'])
