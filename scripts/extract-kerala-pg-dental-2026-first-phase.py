#!/usr/bin/env python3
"""Reproduce CEE Kerala aggregate Phase 1 last-rank source, with independent text audit."""
import hashlib,json,re,subprocess,sys,tempfile,collections
import xml.etree.ElementTree as ET
from pathlib import Path
import fitz
SHA='721fdba5ec367778775a91a23e2aa8f5fcc7a02cac9111c5fe34032480832fa1'
SOURCE='https://cee.kerala.gov.in/mds2026/list/lastrank_final.pdf'
PORTAL='https://cee.kerala.gov.in/mds2026/last_rank'
CATS=['SM','EZ','MU','BH','LA','DV','VK','BX','KN','KU','SC','ST','EW']
HEAD=['Name of College',None,'Type',*CATS,'Other Categories']
NS={'x':'http://www.w3.org/1999/xhtml'}
SPACE=lambda s:' '.join(s.split()) if s is not None else None
def extract(path):
    assert hashlib.sha256(path.read_bytes()).hexdigest()==SHA
    doc=fitz.open(path);assert len(doc)==7
    with tempfile.TemporaryDirectory() as td:
        out=Path(td)/'bbox.html';subprocess.run(['pdftotext','-bbox-layout',str(path),str(out)],check=True)
        pages=ET.parse(out).findall('.//x:page',NS);assert len(pages)==7
    records=[];course=None;keys=set();counts=collections.Counter();codes=set();courses=set()
    for page,(p,bp) in enumerate(zip(doc,pages),1):
        title=SPACE(p.get_text());assert 'First Phase Allotment' in title and '05/09/2026' in title
        words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in bp.findall('.//x:word',NS)]
        tables=p.find_tables().tables;assert len(tables)==1
        t=tables[0];assert t.col_count==17
        for j,(raw,geometry) in enumerate(zip(t.extract(),t.rows),1):
            row=[SPACE(v) for v in raw]
            # Independently reconstruct text using Poppler word centroids and
            # printed PDF table border coordinates. Verify all physical cells,
            # including merged headers, line wraps, dashes and Other Categories.
            assert len(row)==len(geometry.cells)==17
            for k,cell in enumerate(geometry.cells):
                if cell is None:assert row[k] is None;continue
                x0,y0,x1,y1=cell
                ww=[w for w in words if x0<=(w[1]+w[3])/2<x1 and y0<=(w[2]+w[4])/2<y1]
                obs=' '.join(w[0] for w in sorted(ww,key=lambda q:(round(q[2],1),q[1])))
                assert obs==row[k],(page,j,k,obs,row[k])
                counts['physicalCells']+=1
            if row[0]=='Name of College':
                assert row==HEAD;counts['headers']+=1;continue
            if all(v is None for v in row[1:]):
                assert row[0] in ['Conservative Dentistry and Endodontics','Oral & Maxillo Facial Surgery','Oral Medicine & Radiology','Oral Pathology & Microbiology','Orthodontics and Dentofacial Orthopaedics','Pedodontics and Preventive Dentistry','Periodontology','Prosthodontics and Crown and Bridge','Public Health Dentistry'];course=row[0];counts['headings']+=1;courses.add(course);continue
            assert course and re.fullmatch(r'[A-Z]{3}',row[0]) and row[1] and row[2] in ('G','S')
            code,name,typ=row[:3];k=(course,code);assert k not in keys;keys.add(k);codes.add(code)
            ranks=dict(zip(CATS,row[3:16]))
            assert all(v=='-' or re.fullmatch(r'[1-9]\d*',v) for v in ranks.values())
            counts['namedNumeric']+=sum(v!='-' for v in ranks.values())
            counts['namedDashes']+=sum(v=='-' for v in ranks.values())
            counts['otherNonblank']+=bool(row[16])
            records.append(dict(page=page,tableRow=j,course=course,collegeCode=code,collegeName=name,typeCode=typ,ranks=ranks,otherCategoriesRaw=row[16]))
    assert len(records)==120 and len(courses)==9 and counts['headers']==counts['headings']==12
    print(len(codes),counts)
    return dict(schemaVersion=1,issuer='Office of the Commissioner for Entrance Examinations, Thiruvananthapuram',exam='PG Dental Courses 2026',phase='First Phase Allotment',metric='Last Rank',publishedOn='2026-09-05',reviewedOn='2026-12-28',source=SOURCE,portal=PORTAL,sourceSha256=SHA,sourcePages=7,sourceRows=len(records),collegeCodes=len(codes),programmeHeadings=len(courses),namedNumeric=counts['namedNumeric'],namedDashes=counts['namedDashes'],otherNonblank=counts['otherNonblank'],physicalCells=counts['physicalCells'],records=records)
if __name__=='__main__':
    assert len(sys.argv)==3
    d=extract(Path(sys.argv[1]));Path(sys.argv[2]).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
