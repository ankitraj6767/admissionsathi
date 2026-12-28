"""Rebuild DU Faculty of Law ILC CLAT-based aggregate cutoff notices.
Usage: python scripts/build-du-clat-ilc-2026.py index.html pdf-directory output-directory
Dependencies PyMuPDF, Poppler and lxml. Only aggregate source documents.
"""
import collections,hashlib,json,re,subprocess,sys,xml.etree.ElementTree as ET
from pathlib import Path
from lxml import html
import fitz
INDEX='https://admission.uod.ac.in/?UG-Admissions='
BULLETIN='https://admission.uod.ac.in/userfiles/downloads/2026/30042026_Bulletin-of-Information_BA-LLB-BBA-LLB_compressed.pdf'
SPECS=[
 ('regular1','First Round of Allocation ILC','First round of Allocation (Cut Off based on CLAT Score)','01 June 2026',['B.A. LL.B. (H)','BB.A. LL.B. (H)'],[7,7]),
 ('regular2','Cutoff for the Second Round','Second round of Allocation','10 June 2026',['B.A. LL.B. (H)','B.B.A. LL.B. (H)'],[7,7]),
 ('regular3','Cutoff for the Third Round','Third round of Allocation','22 June 2026',['B.A. LL.B. (H)','B.B.A. LL.B. (H)'],[7,7]),
 ('spot1','Cutoff for Spot Round of CLAT based admissions','SPOT ROUND- I','9.7. 2026',['B.B.A. LL.B. (H)'],[7]),
 ('spot2','Cut Off for Spot Admission Round - II','SPOT ADMISSION ROUND- II','16 July 2026',['1. B.A. LL.B. (Hons.)','2. B.B.A. LL.B. (Hons.)'],[7,7]),
 ('spot3','Cut Off for Spot Admission Round - III','SPOT ROUND 3','23.7. 2026',['B.A. LL.B. (H)','B.B.A. LL.B. (H)'],[1,7])
]
norm=lambda s:' '.join(s.split())
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
    index,folder,out=map(Path,sys.argv[1:]);s=html.parse(str(index));links={norm(a.text_content()):a.get('href') for a in s.xpath('//a') if a.get('href')}
    assert links['Bulletin of Information for BA LL.B. and BBA LL.B.']==BULLETIN
    bulletin=folder/'bulletin.pdf'
    text=norm(subprocess.check_output(['pdftotext','-f','10','-l','10',str(bulletin),'-'],text=True))
    assert 'will be based solely on the scores obtained in CLAT-2026, subject to the fulfilment of eligibility criteria' in text
    assert 'The University will only consider the score obtained in CLAT-2026 for the purpose of allocations.' in norm(subprocess.check_output(['pdftotext','-f','16','-l','16',str(bulletin),'-'],text=True))
    notices=[];count=collections.Counter();cells=0
    for key,label,heading,date,programmes,sizes in SPECS:
        p=folder/(key+'.pdf');d=fitz.open(p);assert len(d)==1
        page=d[0];txt=page.get_text();other=norm(subprocess.check_output(['pdftotext','-layout',str(p),'-'],text=True))
        for val in [heading,date,*programmes]:
            assert val in norm(txt) and val in other,(key,val)
        t=page.find_tables().tables;assert len(t)==len(programmes)
        xml=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',str(p),'-']))
        words=[((float(w.attrib['xMin'])+float(w.attrib['xMax']))/2,(float(w.attrib['yMin'])+float(w.attrib['yMax']))/2,w.text or '') for w in xml.iter() if w.tag.split('}')[-1]=='word']
        groups=[]
        for i,(table,programme,size) in enumerate(zip(t,programmes,sizes),1):
            rows=table.extract();assert len(rows)==size
            for j,row in enumerate(rows):
                assert len(row)==2 and row[0]==['UR','OBC','SC','ST','EWS','PwBD','CW'][j]
                for k,(x0,y0,x1,y1) in enumerate(table.rows[j].cells):
                    independent=norm(' '.join(v for x,y,v in words if x0<=x<x1 and y0<=y<y1))
                    assert independent==norm(row[k]),(key,i,j,k);cells+=1
                value=row[1]
                if re.fullmatch(r'\d+(?:\.\d+)?',value):count['numeric']+=1
                elif value in ('NO VACANCY','No Vacancy'):count['vacancy']+=1
                else:assert row[0]=='CW' and value in ('Upto Priority IV','Upto Priority V (viii)','Upto Priority VI');count['priority']+=1
            groups.append({'programme':programme,'sourceTable':i,'rows':rows})
        notices.append({'key':key,'indexLabel':label,'heading':heading,'date':date,'url':links[label],'sha256':digest(p),'groups':groups})
    assert sum(count.values())==71 and cells==142
    data={'index':INDEX,'bulletin':BULLETIN,'bulletinSha256':digest(bulletin),'notices':notices}
    out.mkdir(exist_ok=True,parents=True);p=out/'du-clat-ilc-2026.json';p.write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False)+'\n')
    print(count,cells,p.stat().st_size,digest(p))
if __name__=='__main__':main()
