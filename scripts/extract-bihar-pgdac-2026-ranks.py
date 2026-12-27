#!/usr/bin/env python3
"""Reproduce four independently published BCECEB aggregate dental rank tables."""
import hashlib, json, re, subprocess, sys, tempfile
import xml.etree.ElementTree as ET
from pathlib import Path
import fitz

META=[
('round1','Round 1','a5255f9d52a67ad876db021997d7974f1b7994421378d14ffb623b95586af21c',14,'FIRST ROUND OPENING AND CLOSING RANK OF PGDAC-2026',[8.79,163.26,364.26,400.62,435.06,503.82,570.66,633.06,693.54,758.94,822.45],54.78),
('round2','Round 2','f07b0a8d7ab57fa0af818cce9e42f0635a02c1da96a5c7f6fd29a8b9c461a9d1',9,'ROUND-2 OPENING AND CLOSING RANK OF PGAC-2026',[12.03,169.02,373.38,410.34,445.26,515.22,583.14,646.62,708.06,774.54,839.13],72.42),
('round3','Round 3','8ed9ad409782f9832fe42cafa1ea267387ca5877ea76305bee3443295f22df6b',13,'OPENING AND CLOSING RANK OF PGDAC-2026 ROUND-3',[14.67,174.18,334.02,371.58,442.62,511.62,576.06,638.46,706.02,771.69],63.54),
('stray','Stray vacancy round','5aaf5226d583e95bd14efca3e3206f2e4f461ad6e0253e0facd861891ecf19da',4,'OPENING AND CLOSING RANK OF PGDAC-2026 STRAY VACANCY ROUND',[11.67,178.74,317.46,356.82,431.22,503.58,571.14,636.54,707.22,776.01],63.90),
]
NS={'x':'http://www.w3.org/1999/xhtml'}
CATEGORIES={'UR','BC','SC','EWS','EBC'}
SPACE=lambda s:' '.join(s.split())

def extract(paths):
    rounds=[]
    for i,(path,(key,label,sha,count,title,edges,start)) in enumerate(zip(paths,META),1):
        assert hashlib.sha256(path.read_bytes()).hexdigest()==sha
        doc=fitz.open(path);assert len(doc)==1
        p=doc[0];assert title in SPACE(p.get_text())
        tables=p.find_tables().tables;assert len(tables)==1
        seat=i<=2;cols=10 if seat else 9
        grid=tables[0].extract()
        head=['INSTITUTE','BRANCH','CATEGORY']+(['SEAT TYPE'] if seat else [])+['NEET OPENING RANK','NEET CLOSING RANK','UR OPENING RANK','UR CLOSING RANK','CAT OPENING RANK','CAT CLOSING RANK']
        assert tables[0].col_count==cols and grid.pop(0)==head and len(grid)==count
        with tempfile.TemporaryDirectory() as td:
            output=Path(td)/'bbox.html';subprocess.run(['pdftotext','-bbox-layout',str(path),str(output)],check=True)
            pages=ET.parse(output).findall('.//x:page',NS);assert len(pages)==1
        words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in pages[0].findall('.//x:word',NS)]
        ys=sorted(w[2] for w in words if edges[2]<=w[1]<edges[3] and w[0] in CATEGORIES and w[2]>start)
        assert len(ys)==count
        prev=start;records=[];keys=set()
        for row,(r,y) in enumerate(zip(grid,ys),1):
            obs=[]
            for col in range(cols):
                ww=[w for w in words if edges[col]<=w[1]<edges[col+1] and prev+.2<w[2]<=y+.2]
                obs.append(' '.join(w[0] for w in sorted(ww,key=lambda x:(round(x[2],1),x[1]))))
            assert obs==[SPACE(s) for s in r],(key,row,obs,r)
            prev=y;inst,branch,cat=obs[:3];st=obs[3] if seat else None
            assert inst and branch and cat in CATEGORIES and st in ('OPEN','FEMALE',None)
            k=(inst,branch,cat,st);assert k not in keys;keys.add(k)
            offset=4 if seat else 3
            assert obs[offset] and obs[offset+1]
            for j in range(offset,cols,2):
                aa,bb=obs[j:j+2];assert bool(aa)==bool(bb)
                if aa:assert re.fullmatch(r'[1-9]\d*',aa) and re.fullmatch(r'[1-9]\d*',bb) and int(aa)<=int(bb)
            records.append(dict(row=row,institute=inst,branch=branch,category=cat,seatType=st,openingNeetRank=int(obs[offset]),closingNeetRank=int(obs[offset+1])))
        rounds.append(dict(key=key,label=label,title=title,source=f'https://bceceboard.bihar.gov.in/pdf_Web/PGDAC26_OCR_R{i}.pdf',sourceSha256=sha,sourceRows=count,sourceColumns=cols,seatTypePublished=seat,records=records))
    assert sum(len(r['records']) for r in rounds)==40
    return dict(schemaVersion=1,issuer='Bihar Combined Entrance Competitive Examination Board',exam='PGDAC-2026',metric='NEET rank (source columns)',reviewedOn='2026-12-28',portal='https://www.bceceboard.bihar.gov.in/',rounds=rounds)

if __name__=='__main__':
    assert len(sys.argv)==6,'Usage: script r1.pdf r2.pdf r3.pdf stray.pdf output.json'
    data=extract(list(map(Path,sys.argv[1:5])));Path(sys.argv[5]).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print([(r['label'],r['sourceRows']*r['sourceColumns']) for r in data['rounds']])
