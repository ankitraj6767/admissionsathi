"""Official CU Jammu UG 2026 aggregate notices; reproduce 11/12 indexed source PDF scopes.
Usage: python scripts/build-cujammu-cuet-2026.py index.html pdf-directory output-directory
Dependencies: lxml, pdfplumber, PyMuPDF, Poppler, Pillow, Tesseract.
"""
import collections,hashlib,io,json,re,subprocess,sys,xml.etree.ElementTree as ET
from pathlib import Path
from lxml import html
import fitz,pdfplumber
from PIL import Image,ImageOps
INDEX='https://cujammu.ac.in/en/ugadmissions/'
BASE='https://cujammu.ac.in/static/homepage/admissions/2026_27/UG/'
norm=lambda x:' '.join((x or '').split())
SPECS=[
 ('1st_cutoff_10P.pdf','III','17.07.2026',1,'subject',10),
 ('1st_cutoff_7P.pdf','IV','17.07.2026',1,'average',7),
 ('2nd_cutoff_6P.pdf','V','21.07.2026',2,'average',6),
 ('2nd_cutoff_9P.pdf','VI','21.07.2026',2,'subject',9),
 ('3rd_cutoff_4P.pdf','VII','24.07.2026',3,'average',4),
 ('3rd_cutoff_9P.pdf','VIII','24.07.2026',3,'subject',9),
 ('4th_cutoff_4P.pdf','X','28.07.2026',4,'average',4),
 ('4th_cutoff_9P.pdf','XI','28.07.2026',4,'subject',9),
 ('5th_cutoff_ug.pdf','XIV','31.07.2026',5,'subject',6),
 ('5th_cut_off_2P.pdf','XIX','05.08.2026',5,'average',2),
 ('6th_cut_off_8P.pdf','XX','05.08.2026',6,'subject',8)
]
# Independently visually transcribed image-only tables; below verifies every substantive cell via OCR.
SCAN={
 '2nd_cutoff_6P.pdf':[
 ['B.Voc (Banking and Financial Services)','91.68','37.35','*','48.56','56.70'],
 ['B.A.(Hons) (Defence and Strategic Studies)','97.18','34.43','*','41.20','47.27'],
 ['Bachelor of Arts(Hons) (Journalism and Mass Communication)','22.35','*','*','*','*'],
 ['Bachelor of Arts(Hons) (Public Policy and Public Administration)','127.93','34.31','*','77.61','78.27'],
 ['Bachelor of Arts(Hons) (Social Work)','29.11','*','*','18.80','24.53'],
 ['Integrated Programmes (Integrated BBA- MBA)','111.71','64.13','50.66','64.65','40.84']],
 '2nd_cutoff_9P.pdf':[
 ['Bachelor of Arts(Hons) (English Literature)','130.83','71.94','90.47','106.34','118.97'],
 ['Integrated B.Sc (Hons) M.Sc Botany','206.12','141.23','142.09','163.36','195.00'],
 ['Integrated B.Sc (Hons) - M.Sc Chemistry','153.85','90.43','70.63','83.96','53.60'],
 ['Integrated B.Sc (Hons) - M.Sc Physics','88.33','57.65','43.09','40.41','32.82'],
 ['Integrated B.Sc (Hons) - M.Sc Zoology','221.73','179.96','180.99','205.55','203.75'],
 ['Integrated B.Sc. (Hons) - M.Sc. Economics','93.73','*','41.65','59.97','*'],
 ['Integrated B.Sc. (Hons.) - M.Sc. - Environmental Sciences','158.37','96.96','23.69','105.26','86.19'],
 ['Integrated B.Sc. (Hons.)-M.Sc. - Mathematics','88.55','42.75','36.17','42.94','*'],
 ['Integrated B.Sc.-M.Sc.(Biotechnology)','231.38','228.30','214.75','218.00','205.14']]
}
def scan(path):
    f=path.name;doc=fitz.open(path);pg=doc[0];scale=1400/pg.rect.width;pix=pg.get_pixmap(matrix=fitz.Matrix(scale,scale));image=Image.frombytes('RGB',(pix.width,pix.height),pix.samples).convert('L')
    ys=[817,850,905,961,1017,1045,1101] if '6P' in f else [739,795,823,852,880,909,964,1020,1075,1108]
    xs=[229,306,729,831,932,1023,1123,1223]
    facts=[]
    for i,(y0,y1) in enumerate(zip(ys,ys[1:])):
        for j in range(1,7):
            crop=ImageOps.expand(image.crop((xs[j]+5,y0+3,xs[j+1]-5,y1-3)),12,fill=255);crop=crop.resize((crop.width*2,crop.height*2))
            b=io.BytesIO();crop.save(b,format='PNG')
            value=norm(subprocess.check_output(['tesseract','stdin','stdout','--psm','6'],input=b.getvalue(),stderr=subprocess.DEVNULL).decode())
            assert value==SCAN[f][i][j-1],(f,i,j,value)
        facts.append([i+1,*SCAN[f][i]])
    return facts
def digital(path,ref,date,basis):
    with pdfplumber.open(path) as pdf:
        assert len(pdf.pages)==1;page=pdf.pages[0];text=norm(page.extract_text())
        assert 'CUJ/UG-Admissions/2026/'+ref in text and 'Date: '+date in text
        assert ('average marks obtained' in text) if basis=='average' else ('respective subject' in text)
        tables=[x for x in page.find_tables() if len(x.rows[0].cells)==17];assert len(tables)==1
        t=tables[0];data=t.extract();assert [data[1][j] for j in [3,6,9,12,15]]==['UR','OBC','EwS','SC','ST']
        xml=ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',str(path),'-']))
        words=[((float(w.attrib['xMin'])+float(w.attrib['xMax']))/2,(float(w.attrib['yMin'])+float(w.attrib['yMax']))/2,w.text or '') for w in xml.iter() if w.tag.split('}')[-1]=='word']
        facts=[]
        for i,row in enumerate(data[2:],2):
            vals=[]
            for j in [0,1,2,5,8,11,14]:
                x0,y0,x1,y1=t.rows[i].cells[j];v=norm(' '.join(s for x,y,s in words if x0<=x<x1 and y0<=y<y1));assert v==norm(row[j]),(path.name,i,j)
                vals.append(v)
            assert vals[0]==str(i-1)+'.'
            facts.append([i-1,*vals[1:]])
        return facts
def main():
    index,folder,out=map(Path,sys.argv[1:]);s=html.parse(str(index));links={a.get('href') for a in s.xpath('//a') if a.get('href')}
    groups=[];counts=collections.Counter()
    for f,ref,date,round,basis,n in SPECS:
        assert '/static/homepage/admissions/2026_27/UG/'+f in links
        p=folder/f;rows=scan(p) if f in SCAN else digital(p,ref,date,basis);assert len(rows)==n
        for row in rows:
            assert len(row)==7 and row[1]
            for v in row[2:]:
                assert v in ('*','-') or re.fullmatch(r'\d+(?:\.\d+)?',v)
                counts['star' if v=='*' else 'dash' if v=='-' else 'numeric']+=1
        groups.append({'source':BASE+f,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'reference':'CUJ/UG-Admissions/2026/'+ref,'date':date,'round':round,'basis':basis,'method':'visual + cell OCR' if f in SCAN else 'ruled-cell + independent bbox','rows':rows})
    assert counts=={'numeric':254,'star':109,'dash':7},counts
    assert sum(len(g['rows']) for g in groups)==74
    data={'index':INDEX,'withheldSource':BASE+'7th_cutoff_6P.pdf','categories':['UR','OBC','EwS','SC','ST'],'notices':groups}
    out.mkdir(exist_ok=True,parents=True);p=out/'cujammu-cuet-2026.json';p.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n');print(len(groups),counts,p.stat().st_size,hashlib.sha256(p.read_bytes()).hexdigest())
if __name__=='__main__':main()
