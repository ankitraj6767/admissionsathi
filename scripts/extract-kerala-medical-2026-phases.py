#!/usr/bin/env python3
"""Reconcile official CEE Kerala KEAM Medical First/Second Phase tables."""
import hashlib,json,re,subprocess,sys,tempfile,collections
import xml.etree.ElementTree as ET
from pathlib import Path
import fitz
META=[
('phase1','First Phase Allotment','2026-08-27','19fdfb9a684324dfd4d0991f9c2a75795b7d6a1805e38f12d99c4364c6c418e8',3,'https://www.cee.kerala.gov.in/keam2026/list/lastrank/lastrank_mmmd_p1.pdf'),
('phase2','Second Phase Allotment','2026-09-14','f5a897f1f2029cef1ee1a226f7b7e1ff8848a04ee93b4597e1d3e09ba1f1fd3f',4,'https://cee.kerala.gov.in/keam2026/list/lastrank/lastrank_mmmd_p2.pdf'),
]
# Exact complete SHA is verified before text extraction for each independent source.
CATS=['SM','EZ','MU','BH','LA','DV','VK','BX','KN','KU','SC','ST','EW']
HEAD=['Name of College',None,'Type',*CATS,'Other Categories']
NS={'x':'http://www.w3.org/1999/xhtml'}
SPACE=lambda s:' '.join(s.split()) if s is not None else None
def extract(paths):
    phases=[]
    for path,(key,label,date,sha,n,source) in zip(paths,META):
        assert hashlib.sha256(path.read_bytes()).hexdigest()==sha,(key,'source changed')
        doc=fitz.open(path);assert len(doc)==n
        with tempfile.TemporaryDirectory() as td:
            out=Path(td)/'bbox.html';subprocess.run(['pdftotext','-bbox-layout',str(path),str(out)],check=True)
            pages=ET.parse(out).findall('.//x:page',NS);assert len(pages)==n
        records=[];course=None;keys=set();counts=collections.Counter();codes=set()
        for page,(p,bp) in enumerate(zip(doc,pages),1):
            title=SPACE(p.get_text());assert label in title and date[8:10]+'/'+date[5:7]+'/'+date[:4] in title,(key,page,title[-150:])
            words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in bp.findall('.//x:word',NS)]
            tables=p.find_tables().tables;assert len(tables)==1
            t=tables[0];assert t.col_count==17
            for j,(raw,geometry) in enumerate(zip(t.extract(),t.rows),1):
                row=[SPACE(v) for v in raw];assert len(row)==len(geometry.cells)==17
                for k,cell in enumerate(geometry.cells):
                    if cell is None:assert row[k] is None;continue
                    x0,y0,x1,y1=cell
                    ww=[w for w in words if x0<=(w[1]+w[3])/2<x1 and y0<=(w[2]+w[4])/2<y1]
                    obs=' '.join(w[0] for w in sorted(ww,key=lambda q:(round(q[2],1),q[1])))
                    assert obs==row[k],(key,page,j,k,obs,row[k])
                    counts['physicalCells']+=1
                if row[0]=='Name of College':assert row==HEAD;counts['headers']+=1;continue
                if all(v is None for v in row[1:]):
                    assert row[0] in ('MBBS','BDS');course=row[0];counts['headings']+=1;continue
                assert course and re.fullmatch(r'[A-Z]{3}',row[0]) and row[1] and row[2] in ('G','S')
                code,name,typ=row[:3];uniq=(course,code);assert uniq not in keys;keys.add(uniq);codes.add(code)
                ranks=dict(zip(CATS,row[3:16]));assert all(v=='-' or re.fullmatch(r'[1-9]\d*',v) for v in ranks.values())
                counts['namedNumeric']+=sum(v!='-' for v in ranks.values())
                counts['namedDashes']+=sum(v=='-' for v in ranks.values())
                counts['numeric'+typ]+=sum(v!='-' for v in ranks.values())
                counts['rows'+typ]+=1;counts['otherNonblank']+=bool(row[16])
                records.append(dict(page=page,tableRow=j,course=course,collegeCode=code,collegeName=name,typeCode=typ,ranks=ranks,otherCategoriesRaw=row[16]))
        print(key,len(records),len(codes),counts)
        phases.append(dict(key=key,label=label,publishedOn=date,source=source,sourceSha256=sha,sourcePages=n,sourceRows=len(records),collegeCodes=len(codes),namedNumeric=counts['namedNumeric'],namedDashes=counts['namedDashes'],numericG=counts['numericG'],numericS=counts['numericS'],rowsG=counts['rowsG'],rowsS=counts['rowsS'],otherNonblank=counts['otherNonblank'],physicalCells=counts['physicalCells'],records=records))
    return dict(schemaVersion=1,issuer='Office of the Commissioner for Entrance Examinations, Thiruvananthapuram',exam='KEAM 2026 Medical Allotment',metric='Last Rank',reviewedOn='2026-12-28',portal='https://cee.kerala.gov.in/keam2026/last_rank',phases=phases)
if __name__=='__main__':
    assert len(sys.argv)==4
    d=extract(list(map(Path,sys.argv[1:3])));Path(sys.argv[3]).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
