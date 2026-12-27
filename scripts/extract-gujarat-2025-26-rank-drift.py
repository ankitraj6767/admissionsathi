#!/usr/bin/env python3
"""Reproduce exact Gujarat retrospective 2025/2026 NEET rank matches; input PDF explicitly supplied.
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

SOURCE = "https://medadmgujarat.ncode.in/web/ug2025/Compiled_Closure_UG_2025-26.pdf?V=1"
PORTAL = "https://medadmgujarat.org/ug/home.aspx"
SHA = "f40c64e0dfa53f6dfedd1b1c61da77aa657e7722c2592f0ac72831c726a9f7c0"
PAGE_ROWS = [55,56,35]
CATEGORIES = [('OPEN',2,6),('SC',6,11),('ST',11,16),('SE',16,21),('EW',21,26)]
SECTIONS = ['MEDICAL','DENTAL']
LABEL = re.compile(r'([A-Z0-9]+) - (GQ|MQ|NQ|LQ|AQ)')
DECIMAL = re.compile(r'\d+(?:\.\d+)?')
INTEGER = re.compile(r'[1-9]\d*')
EDGES = [288.3,316.7,345.15,373.6,412.4,440.8,469.2,497.7,526.1,561.6,590.1,618.5,647.0,675.4,710.6,739.0,767.4,795.9,824.3,861.0,889.5,917.9,946.4,976.4]
HEAD = ['Inst.Label','Inst.Name','Neet\nPercentile','Neet\nScore','Neet\nRank','Gen.\nMerit No'] + ['Neet\nPercentile','Neet\nScore','Neet\nRank','Gen.\nMerit\nNO','Cat.\nMerit\nNO']*3 + ['Neet\nPercentile','Neet\nScore','Neet\nRank','Gen.\nMerit\nNO','Cat.\nMerit NO']

def extract(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == SHA, "Source bytes changed; re-review required"
    with tempfile.TemporaryDirectory() as tmp:
        bbox = Path(tmp)/"source.html"
        subprocess.run(["pdftotext","-bbox-layout",str(pdf),str(bbox)],check=True)
        ns = {'x':'http://www.w3.org/1999/xhtml'}
        poppler = ET.parse(bbox).findall('.//x:page',ns)
    source = fitz.open(pdf)
    assert len(source)==len(poppler)==3
    counts = collections.Counter()
    section_counts = collections.Counter()
    published = []
    repaired = 0
    seen = set()
    section = None
    section_idx = 0
    for page_no,(page,bp,expected) in enumerate(zip(source,poppler,PAGE_ROWS),1):
        tables = page.find_tables().tables
        assert len(tables)==1 and tables[0].col_count==26
        grid=tables[0].extract()
        assert grid[0][0]=='Institutewise Last Rank of UG-2025' and grid[2]==HEAD
        assert [grid[1][i] for _,i,_ in CATEGORIES]==[c for c,_,_ in CATEGORIES]
        assert '99999 indicate the seat had been converted according to the rules of the admission committee' in ' '.join(page.get_text().split())
        words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in bp.findall('.//x:word',ns)]
        left=collections.defaultdict(list)
        for word in words:
            if word[1]<65 and word[2]>60:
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
                if abs(v[2]-y)<.3 and v[1]>240 and DECIMAL.fullmatch(v[0]):
                    indexes=[j for j,x in enumerate(EDGES) if abs(v[3]-x)<.12]
                    assert len(indexes)==1 and not obs[indexes[0]],(page_no,label,v)
                    obs[indexes[0]]=v[0]
            # Only 10 known percentile strings contain an extraction-induced
            # space immediately after the decimal point. Permit only those
            # coordinates and require exact independent Poppler agreement.
            for j in range(24):
                v=row[j+2]
                if v!=obs[j]:
                    assert (page_no,label) in [(1,'VALMED - GQ'),(2,'BHARMED - GQ')] and j in (0,4,9,14,19)
                    assert re.fullmatch(r'\d+\. \d+',v) and v.replace('. ','.')==obs[j]
                    row[j+2]=obs[j];repaired+=1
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
    assert section_idx==2 and repaired==10
    assert counts=={'published':306,'converted':52,'blankOrZero':366,'meritOnly':6}
    assert section_counts=={'MEDICAL':111,'DENTAL':35}

    assert sum(counts.values())==146*5
    return published,dict(counts),dict(section_counts)

def join(prior, counts, section_counts, target):
    key=lambda r:tuple(r[f] for f in ('course','code','quota','category'))
    fields=['id','course','code','quota','collegeName','category','percentile','score','rank','page','row']
    digest=hashlib.sha256(json.dumps([[r[f] for f in fields] for r in target['records']],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
    assert target['sourceSha256']=='a8d0a8149ebb67e5a7a701bddc293b08215110bcd5584579231ae81d84fcaf34'
    assert digest=='f4dba16d043d4274750967e762da047b2ec062c9e165011a30f87cc16a347e87'
    before={key(r):r for r in prior}
    after={key(r):r for r in target['records']}
    assert len(before)==306 and len(after)==564
    pairs=[]; exclusions=collections.Counter()
    for new in after.values():
        old=before.get(key(new))
        if new['course'] not in SECTIONS:
            exclusions['ayushOutOfScope']+=1;continue
        if old is None:
            exclusions['noPriorCompleteTriple']+=1;continue
        if new['collegeName']!=old['collegeName']:
            exclusions['labelConflict']+=1;continue
        pairs.append(dict(id=new['id'],course=new['course'],code=new['code'],quota=new['quota'],category=new['category'],collegeName=new['collegeName'],rank2025=old['rank'],rank2026=new['rank'],page2025=old['page'],row2025=old['row'],page2026=new['page'],row2026=new['row']))
    exclusions['priorOnly']=sum(k not in after for k in before)
    assert exclusions=={'ayushOutOfScope':254,'noPriorCompleteTriple':15,'labelConflict':73,'priorOnly':11}
    assert len(pairs)==222
    return dict(schemaVersion=1,issuer='Admission Committee for Professional Undergraduate Medical Educational Courses, Gujarat',reviewedOn='2026-12-28',source2025=SOURCE,source2026=target['source'],portal=PORTAL,source2025Sha256=SHA,source2026Sha256=target['sourceSha256'],priorPages=3,priorRows=146,priorCategoryCells=730,priorCounts=counts,priorSectionRows=section_counts,targetCompleteRecords=564,exclusions=dict(exclusions),records=pairs)

if __name__=='__main__':
    assert len(sys.argv)==4, 'Usage: python extract-gujarat-2025-26-rank-drift.py reviewed-2025.pdf reviewed-2026-manifest.json output.json'
    result=join(*extract(Path(sys.argv[1])),json.loads(Path(sys.argv[2]).read_text()))
    Path(sys.argv[3]).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(len(result['records']),result['priorCounts'],result['exclusions'])
