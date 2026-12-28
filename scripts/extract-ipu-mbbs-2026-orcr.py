#!/usr/bin/env python3
"""Reconcile public NIC MBBS ORCR table and issuer-linked round1–3 PDF cells.
Input HTML may include dynamic form state; never retain it or any non-table field.
"""
from html.parser import HTMLParser
import hashlib,json,re,subprocess,sys,tempfile,collections
import xml.etree.ElementTree as ET
from pathlib import Path
import fitz,lxml.html
SOURCE='https://admissions.nic.in/admiss/admissions/orcrjacd/116302621'
ARCHIVE='https://ipu.admissions.nic.in/cut-off-2026-27/'
TITLE='GGSIPU Bachelor of Medicine & Bachelor of Surgery (MBBS) 2026 [PROG.CODE-103]-Counselling'
PROGRAM='Bachelor of Medicine & Bachelor of Surgery (MBBS)'
HEAD=['Sr.No','Round','Institute','Academic Program Name','Quota','Category','Gender','Opening Rank','Closing Rank']
PDFS=[
(1,'2026-08-27','https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/08/20260827300118955.pdf','48790184f0782acd7f0ff94cc502f2ed63ef481b080103b72bd9a05765c1aa4e',25),
(2,'2026-09-15','https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/09/20260915603423442.pdf','2625a7b95e699ffb574f4bb14d8dfd6bcfaa8fd0a79079f3914c5beb269ffe24',23),
(3,'2026-10-08','https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/10/202610081609171604.pdf','a1b55842b239e0e0db75be49c004a7bf8ab6ef069290db9ebb002b27fcd37cfc',25),
]
# These explicit code meanings were printed in the Round 1 and Round 2 legend.
# The ORCR record is identified independently by unique institute/round/rank endpoints;
# this scope matching additionally checks the published label, not guessed code parsing.
CODES={
'NOIAAI':('ARMY','All India','Indian Army'),'BCDFHS':('DELHI OBC DEFENCE','Home State','BC Defence'),'BCNOHS':('DELHI OBC','Home State','OBC'),'BCPHHS':('DELHI OBC PWD','Home State','BC PH'),'EWNOHS':('DELHI EWS','Home State','EWS'),'OPDFHS':('DELHI GENERAL DEFENCE','Home State','Open Defence'),'OPNOHS':('DELHI GENERAL','Home State','Open'),'OPPHHS':('DELHI GENERAL PWD','Home State','Open PH'),'SCDFHS':('DELHI SC DEFENCE','Home State','SC Defence'),'SCNOHS':('DELHI SC','Home State','SC'),'SCPHHS':('DELHI SC PWD','Home State','SC PH'),'STNOHS':('DELHI ST','Home State','ST'),'SCNOOS':('OUTSIDE DELHI SC','Other State','SC')}
SPACE=lambda s:' '.join(s.split())
class TableParser(HTMLParser):
    def __init__(self):super().__init__(convert_charrefs=True);self.table=False;self.row=None;self.cell=None;self.rows=[]
    def handle_starttag(self,tag,attrs):
        if tag=='table' and dict(attrs).get('id')=='ORCRGridView':assert not self.table;self.table=True
        elif self.table and tag=='tr':self.row=[]
        elif self.table and tag in ('td','th'):self.cell=[]
    def handle_data(self,data):
        if self.table and self.cell is not None:self.cell.append(data)
    def handle_endtag(self,tag):
        if self.table and tag in ('td','th'):
            assert self.row is not None and self.cell is not None
            self.row.append(SPACE(''.join(self.cell)));self.cell=None
        elif self.table and tag=='tr':
            assert self.row is not None;self.rows.append(self.row);self.row=None
        elif self.table and tag=='table':self.table=False
def extract(html,pdfs):
    # Strictly select only the published ORCR grid; never output hidden fields.
    parser=TableParser();parser.feed(html.read_text());rows=parser.rows
    root=lxml.html.parse(str(html))
    assert root.xpath('string(//*[@id="ctl00_lblSubHeader"])')==TITLE
    assert SPACE(root.xpath('string(//*[@id="ctl00_ContentPlaceHolder1_lblcont"])'))=='Total Records Found = 96'
    tables=root.xpath('//table[@id="ORCRGridView"]');assert len(tables)==1
    second=[[SPACE(x.text_content()) for x in tr.xpath('./th|./td')] for tr in tables[0].xpath('./thead/tr|./tbody/tr')]
    assert rows==second and rows.pop(0)==HEAD and len(rows)==96
    records=[];keys=set()
    for i,r in enumerate(rows,1):
        assert len(r)==9 and int(r[0])==i and r[3]==PROGRAM and r[6]=='Both'
        round_no=int(r[1].removeprefix('Round '));assert r[1]==f'Round {round_no}' and 1<=round_no<=4
        assert re.fullmatch(r'[1-9]\d*',r[7]) and re.fullmatch(r'[1-9]\d*',r[8]) and int(r[7])<=int(r[8])
        k=(round_no,r[2],r[4],r[5],r[6]);assert k not in keys;keys.add(k)
        records.append(dict(serial=i,round=round_no,institute=r[2],programme=r[3],quota=r[4],category=r[5],gender=r[6],openingRank=int(r[7]),closingRank=int(r[8]),pdfEvidence=None))
    assert collections.Counter(r['round'] for r in records)=={1:25,2:23,3:25,4:23}
    documents=[];annotated=0;reversed_count=0;total_cells=0
    for path,(n,date,url,sha,expected) in zip(pdfs,PDFS):
        assert hashlib.sha256(path.read_bytes()).hexdigest()==sha
        d=fitz.open(path);assert len(d)==1;p=d[0]
        assert f'GGSIPU Bachelor of Medicine & Bachelor of Surgery (MBBS) 2026 [CODE-103] Round- {n}' in SPACE(p.get_text())
        tables=p.find_tables().tables;t=tables[0];grid=t.extract()
        head=next(r for r in grid if len(r)>2 and r[1]=='Institute')
        if n<=2:
            legend=tables[1].extract()[1:]
            assert all(CODES[k][0]==v for k,v in legend) and set(k for k,v in legend)==set(head[3:])
        with tempfile.TemporaryDirectory() as td:
            out=Path(td)/'bbox.html';subprocess.run(['pdftotext','-bbox-layout',str(path),str(out)],check=True)
            ns={'x':'http://www.w3.org/1999/xhtml'};page=ET.parse(out).findall('.//x:page',ns)[0]
        words=[(w.text,*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax'))) for w in page.findall('.//x:word',ns)]
        matched=set();cell_count=0
        for raw,geom in zip(grid,t.rows):
            if not raw[0] or not raw[0].isdigit():continue
            assert SPACE(raw[2])==PROGRAM
            for v,cell in zip(raw,geom.cells):
                if cell is None:assert v is None;continue
                x0,y0,x1,y1=cell
                ww=[w for w in words if x0<=(w[1]+w[3])/2<x1 and y0<=(w[2]+w[4])/2<y1]
                obs=' '.join(w[0] for w in sorted(ww,key=lambda w:(round(w[2],1),w[1])))
                assert obs==SPACE(v)
                cell_count+=1
            for j,value in enumerate(raw[3:],3):
                if not value:continue
                printed=SPACE(value);m=re.fullmatch(r'Min Rank - (\d+)(.*?)Max Rank - (\d+)(.*)',printed);assert m
                a,b=int(m[1]),int(m[3]);ann_a,ann_b=m[2].strip(),m[4].strip()
                code=head[j];legend,quota,cat=CODES[code]
                match=[r for r in records if r['round']==n and r['institute']==SPACE(raw[1]) and sorted((r['openingRank'],r['closingRank']))==sorted((a,b))]
                assert len(match)==1 and match[0]['quota']==quota and match[0]['category']==cat and match[0]['serial'] not in matched
                r=match[0];matched.add(r['serial'])
                r['pdfEvidence']=dict(code=code,legend=legend,printedMinRank=a,printedMaxRank=b,minAnnotation=ann_a,maxAnnotation=ann_b,printed=printed)
                annotated+=bool(ann_a or ann_b);reversed_count+=a>b
        assert len(matched)==expected
        total_cells+=cell_count;documents.append(dict(round=n,listedOn=date,source=url,sha256=sha,matchedRows=expected,reconciledCells=cell_count))
    assert annotated==15 and reversed_count==1 and total_cells==141
    return dict(schemaVersion=1,issuer='Guru Gobind Singh Indraprastha University',academicCycle='2026-27',programmeCode=103,metric='Opening Rank / Closing Rank (ORCR source columns)',source=SOURCE,archive=ARCHIVE,reviewedOn='2026-12-28',sourceRows=96,tableCells=864,pdfMatchedRows=73,pdfReconciledCells=141,annotatedRows=15,reversedPdfRows=1,documents=documents,records=records)
if __name__=='__main__':
    assert len(sys.argv)==6
    d=extract(Path(sys.argv[1]),list(map(Path,sys.argv[2:5])));Path(sys.argv[5]).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
    print(d['sourceRows'],d['pdfMatchedRows'],d['pdfReconciledCells'],d['annotatedRows'],d['reversedPdfRows'])
