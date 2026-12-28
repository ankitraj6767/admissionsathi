"""Direct official DU 2026 UG Second Round aggregate table; reproduce all 48 PDF pages.
Usage: python scripts/build-du-cuet-2026-spot.py source.pdf output-directory
PyMuPDF and Poppler pdftotext required. No candidate data.
"""
import collections,hashlib,json,re,subprocess,sys,xml.etree.ElementTree as ET
from pathlib import Path
import fitz
SOURCE='https://admission.uod.ac.in/userfiles/downloads/2026/25072026_CutOff_UG_Round_Two_compressed.pdf'
SHA='d92443d8d1a125a59b1dc5b48097d1eae40797f358e5026bd10e2e63b0f73173'
CATEGORIES=['UR','OBC-NCL','SC','ST','EWS','SIKH','PwBD','KM','SGC','ORPHAN FEMALE','ORPHAN MALE']
COLS=[0,1,2,3,4,7,8,9,10,11,12,13,14,17]
OTHER=[5,6,15,16,18,19]
HEAD=['S.NO.','COLLEGE NAME','PROGRAMME NAME','UR','','OBC-','','SC','ST','EWS','SIKH','PwBD','KM','SGC','','ORPHAN','','','ORPHAN','']
SUB=[None,None,None,None,None,'NCL',None,None,None,None,None,None,None,None,None,'FEMALE',None,None,'MALE',None]
norm=lambda x:' '.join((x or '').split())
def main():
    pdf,out=map(Path,sys.argv[1:]);assert hashlib.sha256(pdf.read_bytes()).hexdigest()==SHA
    doc=fitz.open(pdf);assert len(doc)==48
    xml=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',str(pdf),'-']))
    xpages=[p for p in xml.iter() if p.tag.split('}')[-1]=='page'];assert len(xpages)==48
    facts=[];cells=0;categories=collections.Counter();continuations=[]
    for pnum,(page,xpage) in enumerate(zip(doc,xpages),1):
        tables=page.find_tables().tables;assert len(tables)==1,pnum
        t=tables[0];data=t.extract();assert data[0]==HEAD and data[1]==SUB,(pnum,data[:2])
        words=[((float(w.attrib['xMin'])+float(w.attrib['xMax']))/2,(float(w.attrib['yMin'])+float(w.attrib['yMax']))/2,w.text or '') for w in xpage.iter() if w.tag.split('}')[-1]=='word']
        for i,row in enumerate(data[2:],2):
            assert len(row)==20,(pnum,i)
            assert all(not row[j] for j in OTHER)
            for j in COLS:
                rect=t.rows[i].cells[j];assert rect is not None
                x0,y0,x1,y1=rect
                independent=norm(' '.join(v for x,y,v in words if x0<=x<x1 and y0<=y<y1))
                assert independent==norm(row[j]),(pnum,i,j,repr(independent),repr(row[j]))
                cells+=1
            if not row[0]:
                assert i==2 and facts and facts[-1][1]==pnum-1 and row[2] and all(not row[j] for j in range(20) if j!=2),(pnum,i)
                facts[-1][3]+=' '+norm(row[2]);continuations.append([facts[-1][0],facts[-1][1],pnum]);continue
            assert row[0]==str(len(facts)+1) and row[1] and row[2],(pnum,i)
            scores=[]
            for cat,j in zip(CATEGORIES,COLS[3:]):
                v=row[j];assert not v or re.fullmatch(r'-?\d+(?:\.\d{1,4})?',v),(pnum,i,j,v)
                scores.append(v or None);categories[cat]+=bool(v)
            assert any(s is not None for s in scores)
            facts.append([int(row[0]),pnum,norm(row[1]),norm(row[2]),*scores])
    assert len(facts)==1393 and cells==19516 and continuations==[[54,2,3]]
    assert len({(r[2],r[3]) for r in facts})==len(facts)
    assert sum(categories.values())==6953
    colleges=list(dict.fromkeys(r[2] for r in facts));programmes=list(dict.fromkeys(r[3] for r in facts))
    assert len(colleges)==67 and len(programmes)==221
    data={'source':SOURCE,'sourceSha256':SHA,'pages':48,'round':'SECOND ROUND OF ALLOCATION AND ADMISSIONS','categories':CATEGORIES,'colleges':colleges,'programmes':programmes,'continuations':continuations,'rows':[[r[0],r[1],colleges.index(r[2]),programmes.index(r[3]),*r[4:]] for r in facts]}
    out.mkdir(exist_ok=True,parents=True)
    combined=json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n'
    assert hashlib.sha256(combined.encode()).hexdigest()=='811162fc82be9b2f127dd7e53f646617b92f4fa85e1810eb38724fa6b9b42451'
    header={k:v for k,v in data.items() if k!='rows'};header['rows']=data['rows'][:700]
    for suffix,obj in [('part1',header),('part2',data['rows'][700:])]:
        p=out/f'du-cuet-2026-round2-{suffix}.json';p.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
        print(suffix,p.stat().st_size,hashlib.sha256(p.read_bytes()).hexdigest())
if __name__=='__main__':main()
