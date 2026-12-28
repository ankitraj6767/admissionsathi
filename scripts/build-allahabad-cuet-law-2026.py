"""Verify official indexed aggregate source notices from saved public CMS JSON and 12 PDF files.
Usage: python scripts/build-allahabad-cuet-law-2026.py law.json pdf-directory output-directory
Offline dependencies: lxml, PyMuPDF, Poppler pdftotext, Pillow and pytesseract/Tesseract.
Only aggregate score rows entered in JSON; identifiers in other rows are never copied.
"""
import hashlib,json,re,subprocess,sys,xml.etree.ElementTree as ET
from pathlib import Path
import fitz
from lxml import html
from PIL import Image, ImageOps
PORTAL='https://www.allduniv.ac.in/ug-admission-2026-law-faculty'
BASE='https://www.allduniv.ac.in'
norm=lambda x:' '.join(x.split())
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
# Transcribed visually from rendered image-only notice tables; OCR independent check below.
SCANNED=[
 [['UR','577 & Above','24/07/2026 from 06:00PM','26/07/2026 till 05:00PM'],['OBC','554 & Above','24/07/2026 from 06:00PM','26/07/2026 till 05:00PM'],['SC','530 & Above','24/07/2026 from 06:00PM','26/07/2026 till 05:00PM'],['ST','436 & Above','24/07/2026 from 06:00PM','26/07/2026 till 05:00PM']],
 [['UR','569 to 576','27/07/2026 from 18:00','28/07/2026 till 18:00'],['OBC','535 to 553','27/07/2026 from 18:00','28/07/2026 till 18:00'],['SC','503 to 529','27/07/2026 from 18:00','28/07/2026 till 18:00'],['ST','400 to 435','27/07/2026 from 18:00','28/07/2026 till 18:00']]
]
def scan(page,n):
    pix=page.get_pixmap(matrix=fitz.Matrix(.65,.65))
    image=Image.frombytes('RGB',(pix.width,pix.height),pix.samples).convert('L')
    xs,ys=([107,190,358,580,777,978],[990,1042,1094,1146,1198]) if n==1 else ([124,220,410,665,896,1131],[733,792,852,912,972])
    facts=[]
    for i,(y0,y1) in enumerate(zip(ys,ys[1:])):
        for j in range(1,5):
            crop=ImageOps.expand(image.crop((xs[j]+12,y0+7,xs[j+1]-12,y1-7)),15,fill=255)
            crop=crop.resize((crop.width*3,crop.height*3));import io
            buffer=io.BytesIO();crop.save(buffer,format='PNG')
            result=subprocess.check_output(['tesseract','stdin','stdout','--psm','6'],input=buffer.getvalue(),stderr=subprocess.DEVNULL).decode()
            assert norm(result)==SCANNED[n-1][i][j-1],(n,i,j)
        facts.append([i+1,*SCANNED[n-1][i]])
    return facts
def main():
    index,folder,out=map(Path,sys.argv[1:]);data=json.loads(index.read_text());assert data['slug']=='ug-admission-2026-law-faculty' and data['isPublished']
    doc=html.fromstring(data['content']);meta={}
    for tr in doc.xpath('//tr'):
        t=norm(tr.text_content());m=re.match(r'(\d\d-\d\d-\d{4}) (\d+)(st|nd|rd|th)\s*Cut-off B.A. LL.B.',t)
        if m:meta[int(m[2])]=(m[1],m[2]+m[3],BASE+tr.xpath('.//a')[0].get('href'))
    assert set(meta)==set(range(1,13))
    notices=[]; verified_cells=0
    for n in range(1,13):
        path=folder/f'law-{n}.pdf';d=fitz.open(path);assert len(d)==1;p=d[0];date,ordinal,url=meta[n]
        excluded=[]
        if n<=2:
            facts=scan(p,n);heading=ordinal;pdfdate=date.replace('-','.')
        else:
            content=norm(p.get_text());heading=re.search(r'The (\d+(?:st|nd|rd|th)) Merit',content).group(1)
            pdfdate=re.search(r'Date:\s*([\d.]+)',content).group(1)
            t=p.find_tables().tables[0];rows=t.extract()
            xml=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',str(path),'-']))
            words=[((float(w.attrib['xMin'])+float(w.attrib['xMax']))/2,(float(w.attrib['yMin'])+float(w.attrib['yMax']))/2,w.text or '') for w in xml.iter() if w.tag.split('}')[-1]=='word']
            facts=[]
            for i,row in enumerate(rows[2:],2):
                if row[1] not in ('UR','EWS','OBC','SC','ST'):
                    assert row[1] in ('Employee Ward','SPORTS','PH')
                    excluded.append(row[1]);continue
                for j,rect in enumerate(t.rows[i].cells):
                    x0,y0,x1,y1=rect;selected=norm(' '.join(v for x,y,v in words if x0<=x<x1 and y0<=y<y1))
                    assert selected==norm(row[j]),(n,i,j)
                    verified_cells+=1
                assert re.fullmatch(r'\d+(?:\.\d+)?(?:(?: to | & Above$)\d*(?:\.\d+)?)?',row[2]),n
                facts.append([i-1,*map(norm,row[1:])])
        assert pdfdate==date.replace('-','.') and heading==('4th' if n==5 else ordinal)
        notices.append({'indexOrdinal':ordinal,'pdfHeading':heading,'date':pdfdate,'url':url,'sha256':digest(path),'sourceMethod':'visual and cell OCR' if n<=2 else 'ruled table and independent Poppler bbox','excludedCategories':excluded,'rows':facts})
    assert [len(n['rows']) for n in notices]==[4,4,5,5,4,3,3,4,5,3,3,2] and verified_cells==185
    assert [n['excludedCategories'] for n in notices if n['excludedCategories']]==[['Employee Ward'],['SPORTS','PH'],['PH']]
    manifest={'index':PORTAL,'notices':notices}
    out.mkdir(parents=True,exist_ok=True);p=out/'allahabad-cuet-law-2026.json';p.write_text(json.dumps(manifest,separators=(',',':'),ensure_ascii=False)+'\n');print(p.stat().st_size,digest(p))
if __name__=='__main__':main()
