#!/usr/bin/env python3
"""Reproduce independently reconciled public BCECEB PGMAC AYUSH aggregate tables."""
import hashlib,json,re,subprocess,sys,tempfile
import xml.etree.ElementTree as ET
from pathlib import Path
from decimal import Decimal
import fitz
META=[
('round2','Round 2','070bee7e8df186b0cff1bc4292c14844631ef4ceec7ad09c5b3fe47d754c0a81',[67,26],'OPENING AND CLOSING RANK OF PGMAC[AYURVEDA / HOMOPATH / UNANI]-2026 ROUND-2',[11.76,52.92,225.48,305.4,336.96,380.52,418.08,488.16,556.44,610.68,663.24,720.0,775.2],42.12),
('round3','Round 3','378d0f63ae1dde43438d3ebaaf1995c1e1938c96a38b9567db869e0968c028b9',[38],'OPENING AND CLOSING RANK OF PGMAC [AYUSH]-2026 ROUND-3',[11.76,52.92,225.48,304.44,336.0,379.56,417.12,487.2,555.48,609.72,662.28,719.04,774.24],62.04),
('stray1','Stray vacancy round 1','d4feffea88911011550d438624aef4f95e64562ac5ed0145a9738484b0f15ce0',[4],'OPENING AND CLOSING RANK OF PGMAC[AYURVEDA/UNANI]-2026 STRAY VACANCY ROUND-I',[14.82,64.8,164.28,206.64,264.96,305.04,398.88,490.44,563.16,633.48,709.56,783.54],64.68),
]
NS={'x':'http://www.w3.org/1999/xhtml'}
COURSES={'AYURVEDA','HOMEOPATHY','UNANI'}
CATEGORIES={'UR','SC','BC','EBC','EWS','RCG'}
SPACE=lambda s:' '.join(s.split())
def extract(paths):
    rounds=[]
    for i,(path,(key,label,sha,counts,title,edges,start)) in enumerate(zip(paths,META),2):
        assert hashlib.sha256(path.read_bytes()).hexdigest()==sha
        doc=fitz.open(path);assert len(doc)==len(counts)
        with tempfile.TemporaryDirectory() as td:
            out=Path(td)/'bbox.html';subprocess.run(['pdftotext','-bbox-layout',str(path),str(out)],check=True)
            pages=ET.parse(out).findall('.//x:page',NS);assert len(pages)==len(counts)
        records=[];keys=set();cols=12 if i<4 else 11;ci=3 if i<4 else 2
        for page,(p,bp,count) in enumerate(zip(doc,pages,counts),1):
            assert title in SPACE(p.get_text())
            tables=p.find_tables().tables;assert len(tables)==1 and tables[0].col_count==cols
            grid=tables[0].extract()
            head=(['COURSE'] if i<4 else [])+['INSTITUTE','BRANCH','CATEGORY','COURSE TYPE','SEAT TYPE','AIAPGET OPENING RANK','AIAPGET CLOSING RANK','UR OPENING RANK','UR CLOSING RANK','CAT OPENING RANK','CAT CLOSING RANK']
            assert grid.pop(0)==head and len(grid)==count
            words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in bp.findall('.//x:word',NS)]
            ys=sorted(w[2] for w in words if edges[ci]<=w[1]<edges[ci+1] and w[0] in CATEGORIES and w[2]>start-.3)
            assert len(ys)==count
            prev=start-.5
            for row,(r,y) in enumerate(zip(grid,ys),1):
                obs=[]
                for col in range(cols):
                    ww=[w for w in words if edges[col]<=w[1]<edges[col+1] and prev+.3<w[2]<=y+.3]
                    obs.append(' '.join(w[0] for w in sorted(ww,key=lambda x:(round(x[2],1),x[1]))))
                assert obs==[SPACE(s) for s in r],(key,page,row,obs,r)
                prev=y
                course=obs[0] if i<4 else None
                inst,branch,cat,ctype,seat=obs[ci-2:ci+3]
                assert course in COURSES|{None} and inst and branch and cat in CATEGORIES and ctype in ('OPEN','INSTITUTIONAL') and seat in (('OPEN SEAT','FEMALE SEAT') if i<4 else ('OPEN',))
                k=(course,inst,branch,cat,ctype,seat);assert k not in keys;keys.add(k)
                off=ci+3;assert obs[off] and obs[off+1]
                for j in range(off,cols,2):
                    aa,bb=obs[j:j+2];assert bool(aa)==bool(bb)
                    if aa:
                        pattern=r'[1-9]\d*(?:\.5)?' if i==4 and j==off else r'[1-9]\d*'
                        assert re.fullmatch(pattern,aa) and re.fullmatch(pattern,bb) and Decimal(aa)<=Decimal(bb)
                records.append(dict(page=page,row=row,course=course,institute=inst,branch=branch,category=cat,courseType=ctype,seatType=seat,openingAiapgetRank=obs[off],closingAiapgetRank=obs[off+1]))
        rounds.append(dict(key=key,label=label,title=title,source=f'https://bceceboard.bihar.gov.in/pdf_Web/PGAAC26_OCR_R{i}.pdf',sourceSha256=sha,sourcePages=len(counts),sourceRows=sum(counts),sourceColumns=cols,coursePublished=i<4,records=records))
    assert sum(len(r['records']) for r in rounds)==135
    return dict(schemaVersion=1,issuer='Bihar Combined Entrance Competitive Examination Board',exam='PGMAC[AYUSH]-2026',metric='AIAPGET rank (source columns)',reviewedOn='2026-12-28',portal='https://www.bceceboard.bihar.gov.in/',rounds=rounds)
if __name__=='__main__':
    assert len(sys.argv)==5
    data=extract(list(map(Path,sys.argv[1:4])));Path(sys.argv[4]).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print([(r['label'],r['sourceRows']*r['sourceColumns']) for r in data['rounds']])
