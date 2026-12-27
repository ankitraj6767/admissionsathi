#!/usr/bin/env python3
"""Complete public BCECEB UGMAC late-round aggregate table reconciliation."""
import hashlib,json,re,subprocess,sys,tempfile,collections
import xml.etree.ElementTree as ET
from pathlib import Path
import fitz
META=[
('stray','Stray Vacancy Round','e06d3e34cec063f0a1c88dec6b018c3d55ac02ea2e1c2cf3d57e1ecc8c404fa2',[57,6],'STRAY VACANCY ROUND OPENING AND CLOSING RANK OF UGMAC-2026',[14.55,234.42,300.3,338.7,372.18,447.3,517.02,583.86,645.78,716.1,781.65],38.1),
('special','Special Stray Vacancy Round','3cf6fa1288c10f074f93e7c11c9b87077730fa24372f55de3c72d215958ca1d9',[36],'SPECIAL STRAY VACANCY ROUND OPENING AND CLOSING RANK OF UGMAC-2026',[14.07,212.82,278.7,317.1,355.86,432.54,506.82,575.1,640.98,712.74,782.25],67.38),
('special2','Special Stray Vacancy Round-II','54b40a7adf1687dd9d5847ad0ee2b5416b0baf878de7023bcdda0759efe22595',[21],'OPENING AND CLOSING RANKOF UGMAC-2026 SPECIAL STRAY VACANCY ROUND-II',[12.63,204.66,251.34,290.94,331.02,410.22,486.9,557.46,625.5,699.54,771.33],67.74),
]
NS={'x':'http://www.w3.org/1999/xhtml'}
COURSES={'M.B.B.S.','B.D.S.','B.V.Sc. & A.H.','B.F.Sc.','B.F.Sc.(Self Finance)'}
CATS={'UR','DQ','SC','EWS','EBC','RCG','BC','NRI','MM','SM'}
HEAD=['INSTITUTE','COURSE','SEAT TYPE','CATEGORY','NEET OPENING RANK','NEET CLOSING RANK','UR OPENING RANK','UR CLOSING RANK','CAT OPENING RANK','CAT CLOSING RANK']
SPACE=lambda s:' '.join(s.split())
def extract(paths):
    rounds=[]
    for i,(path,(key,label,sha,counts,title,edges,start)) in enumerate(zip(paths,META),4):
        assert hashlib.sha256(path.read_bytes()).hexdigest()==sha
        doc=fitz.open(path);assert len(doc)==len(counts)
        with tempfile.TemporaryDirectory() as td:
            out=Path(td)/'bbox.html';subprocess.run(['pdftotext','-bbox-layout',str(path),str(out)],check=True)
            pages=ET.parse(out).findall('.//x:page',NS);assert len(pages)==len(counts)
        records=[];keys=set();courses=collections.Counter()
        for page,(p,bp,count) in enumerate(zip(doc,pages,counts),1):
            assert title in SPACE(p.get_text())
            tables=p.find_tables().tables;assert len(tables)==1 and tables[0].col_count==10
            grid=tables[0].extract();assert grid.pop(0)==HEAD and len(grid)==count
            words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in bp.findall('.//x:word',NS)]
            ys=sorted(w[2] for w in words if edges[3]<=w[1]<edges[4] and w[0] in CATS and w[2]>start-.3)
            assert len(ys)==count
            prev=start-.5
            for row,(r,y) in enumerate(zip(grid,ys),1):
                obs=[]
                for col in range(10):
                    ww=[w for w in words if edges[col]<=w[1]<edges[col+1] and prev+.3<w[2]<=y+.3]
                    obs.append(' '.join(w[0] for w in sorted(ww,key=lambda x:(round(x[2],1),x[1]))))
                assert obs==[SPACE(s) for s in r],(key,page,row,obs,r)
                prev=y
                inst,course,seat,cat=obs[:4]
                assert inst and course in COURSES and cat in CATS and seat in ('General','Female')
                k=(inst,course,seat,cat);assert k not in keys;keys.add(k)
                assert obs[4] and obs[5]
                for j in (4,6,8):
                    aa,bb=obs[j:j+2];assert bool(aa)==bool(bb)
                    if aa:assert re.fullmatch(r'[1-9]\d*',aa) and re.fullmatch(r'[1-9]\d*',bb) and int(aa)<=int(bb)
                courses[course]+=1
                records.append(dict(page=page,row=row,institute=inst,course=course,seatType=seat,category=cat,openingNeetRank=int(obs[4]),closingNeetRank=int(obs[5])))
        rounds.append(dict(key=key,label=label,title=title,source=f'https://bceceboard.bihar.gov.in/pdf_Web/UGMAC26_OCR_R{i}.pdf',sourceSha256=sha,sourcePages=len(counts),sourceRows=sum(counts),sourceColumns=10,courseRows=dict(courses),records=records))
    assert sum(len(r['records']) for r in rounds)==120
    return dict(schemaVersion=1,issuer='Bihar Combined Entrance Competitive Examination Board',exam='UGMAC-2026',metric='NEET rank (source columns)',reviewedOn='2026-12-28',portal='https://www.bceceboard.bihar.gov.in/',rounds=rounds)
if __name__=='__main__':
    assert len(sys.argv)==5
    data=extract(list(map(Path,sys.argv[1:4])));Path(sys.argv[4]).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print([(r['label'],r['sourceRows']*r['sourceColumns']) for r in data['rounds']])
