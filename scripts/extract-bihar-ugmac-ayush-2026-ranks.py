#!/usr/bin/env python3
"""Reproduce independently reconciled public BCECEB UGMAC AYUSH aggregate tables."""
import hashlib,json,re,subprocess,sys,tempfile
import xml.etree.ElementTree as ET
from pathlib import Path
import fitz

META=[
('round1','Round 1','0aa562f7102373a57b3e8213e1ec7e7836984f1bdeaa8a9331cef8c8e34028c4',[52,5],'ROUND-1',[15.63,305.34,336.18,374.94,411.66,484.98,556.14,622.62,687.06,756.66,824.37],40.38),
('round2','Round 2','6446c9cf1a2c04dfc5e9eb8ee9bc8219ba831f3e5c9bfef71b14aef0462c1ea9',[51,4],'ROUND-2',[12.75,256.86,287.22,325.38,361.5,433.74,503.82,569.34,632.82,701.46,768.09],44.58),
('round3','Round 3','c078ae0b729a2e704b67f5093604bf3ae9887fa8515208dd5d13d419f49936cd',[41,6],'ROUND-3',[14.19,247.38,278.22,316.98,363.06,436.38,507.54,574.02,638.46,708.06,775.77],63.9),
('stray1','Stray vacancy round 1','6262966de2fb531dd9c14c180f3511aad0646b52cb4c635cf403dc206d6879d5',[15],'STRAY VACANCY ROUND-1',[11.67,244.86,275.7,314.46,360.54,433.86,505.02,571.5,635.94,705.54,773.25],54.66),
('stray2','Stray vacancy round 2','6c8c24f0ae3192f14a37ed5ece8c1f9f9b284b4f9f270d36fe0229a20f216018',[12],'STRAY VACANCY ROUND-2',[11.91,273.54,303.42,340.98,385.62,456.66,525.66,590.1,652.5,720.06,785.73],63.42),
('stray3','Stray vacancy round 3','c8ec5ba32b332bd3a4adcedb9e836744baf1fda8bf070ce0d43b18e53df3bd65',[7],'STRAY VACANCY ROUND-III',[12.75,221.58,269.82,301.26,345.9,440.34,530.1,593.1,651.42,717.42,779.49],63.54),
]
NS={'x':'http://www.w3.org/1999/xhtml'}
COURSES={'B.A.M.S.','B.H.M.S.','B.U.M.S.'}
CATEGORIES={'UR','SC','BC','EBC','EWS','RCG','ST','DQ'}
SPACE=lambda s:' '.join(s.split())
def extract(paths):
    rounds=[]
    for i,(path,(key,label,sha,counts,title,edges,start)) in enumerate(zip(paths,META),1):
        assert hashlib.sha256(path.read_bytes()).hexdigest()==sha
        doc=fitz.open(path);assert len(doc)==len(counts)
        title='OPENING AND CLOSING RANK OF UGMAC[AYUSH]-2026 '+title
        with tempfile.TemporaryDirectory() as td:
            out=Path(td)/'bbox.html';subprocess.run(['pdftotext','-bbox-layout',str(path),str(out)],check=True)
            pages=ET.parse(out).findall('.//x:page',NS);assert len(pages)==len(counts)
        records=[];keys=set()
        for page,(p,bp,count) in enumerate(zip(doc,pages,counts),1):
            assert title in SPACE(p.get_text())
            tables=p.find_tables().tables;assert len(tables)==1 and tables[0].col_count==10
            grid=tables[0].extract()
            head=['INSTITUTE','COURSE','CATEGORY','SEAT TYPE'] if i!=6 else ['INSTITUTE','Course Name\n_','Category','Seat Type\n_']
            head+=['NEET OPENING RANK','NEET CLOSING RANK','UR OPENING RANK','UR CLOSING RANK','CAT OPENING RANK','CAT CLOSING RANK']
            assert grid.pop(0)==head and len(grid)==count
            words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in bp.findall('.//x:word',NS)]
            ys=sorted(w[2] for w in words if edges[2]<=w[1]<edges[3] and w[0] in CATEGORIES and w[2]>start)
            assert len(ys)==count
            prev=start-.5
            for row,(r,y) in enumerate(zip(grid,ys),1):
                obs=[]
                for col in range(10):
                    ww=[w for w in words if edges[col]<=w[1]<edges[col+1] and prev+.3<w[2]<=y+.3]
                    obs.append(' '.join(w[0] for w in sorted(ww,key=lambda x:(round(x[2],1),x[1]))))
                assert obs==[SPACE(s) for s in r],(key,page,row,obs,r)
                prev=y
                inst,course,cat,seat=obs[:4]
                assert inst and course in COURSES and cat in CATEGORIES and seat in (('OPEN','FEMALE') if i<=2 else ('OPEN SEAT','FEMALE SEAT'))
                k=(inst,course,cat,seat);assert k not in keys;keys.add(k)
                assert obs[4] and obs[5]
                for j in (4,6,8):
                    aa,bb=obs[j:j+2];assert bool(aa)==bool(bb)
                    if aa:assert re.fullmatch(r'[1-9]\d*',aa) and re.fullmatch(r'[1-9]\d*',bb) and int(aa)<=int(bb)
                records.append(dict(page=page,row=row,institute=inst,course=course,category=cat,seatType=seat,openingNeetRank=int(obs[4]),closingNeetRank=int(obs[5])))
        rounds.append(dict(key=key,label=label,title=title,source=f'https://bceceboard.bihar.gov.in/pdf_Web/UGAAC26_OCR_R{i}.pdf',sourceSha256=sha,sourcePages=len(counts),sourceRows=sum(counts),sourceColumns=10,records=records))
    assert sum(len(r['records']) for r in rounds)==193
    return dict(schemaVersion=1,issuer='Bihar Combined Entrance Competitive Examination Board',exam='UGMAC[AYUSH]-2026',metric='NEET rank (source columns)',reviewedOn='2026-12-28',portal='https://www.bceceboard.bihar.gov.in/',rounds=rounds)
if __name__=='__main__':
    assert len(sys.argv)==8
    data=extract(list(map(Path,sys.argv[1:7])));Path(sys.argv[7]).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print([(r['label'],r['sourceRows']*r['sourceColumns']) for r in data['rounds']])
