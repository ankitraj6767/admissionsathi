#!/usr/bin/env python3
"""Reconcile Maharashtra BUMS, O.T. and B.A.S.L.P. complete source sections aggregate first/last rank and mark slots."""
import hashlib,json,re,sys,subprocess,tempfile,collections
from pathlib import Path
import xml.etree.ElementTree as ET
import fitz
SHA='a75272ef1b6619fc9c41ee22311c609a9ff0d98f4425ad523a55410442a3a433'
SOURCE='https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf'
CATS=['SC','ST','VJ','NT1','NT2','NT3','OBC','SEBC','EWS','OPEN','D1','D2','D3','PH','MKB','NRI']
SLOTS=[(q,k) for q in CATS for k in (('first','last') if CATS.index(q)<10 else ('last',))]
EDGES=[140.25,165.09,189.86,214.64,239.47,264.25,289.02,313.86,338.63,363.41,385.56,410.33,435.11,459.94,481.96,506.73,526.05,548.06,572.90,597.67,619.69,641.76,663.78,685.85,710.63,732.72]
NS={'x':'http://www.w3.org/1999/xhtml'}
def read(words,first,count):
    # Input independent extractor word tuples xMin,yMin,xMax,yMax,text.
    lines=collections.defaultdict(list)
    for w in words:lines[round(w[1],1)].append(w)
    anchors=sorted(y for y,l in lines.items() if any(w[4]=='A' and 100<w[0]<112 for w in l))
    assert len(anchors)==count
    result=[]
    # The printed F/L labels independently pin the column locations.
    header=[w for w in words if w[4] in ('F','L') and w[0]>130]
    header.sort(key=lambda w:w[0])
    assert len(header)==26 and [w[4] for w in header]==['F' if k=='first' else 'L' for q,k in SLOTS]
    assert all(abs(w[2]-e)<.15 for w,e in zip(header,EDGES))
    for idx,y in enumerate(anchors,1):
        aa=sorted(lines[y],key=lambda w:w[0])
        mm=[l for yy,l in lines.items() if abs(yy-y-5.2)<.2]
        assert len(mm)==1;mm=sorted(mm[0],key=lambda w:w[0])
        assert any(w[4]=='M' and 100<w[0]<112 for w in mm)
        left=[w[4] for w in aa if w[0]<105];assert int(left[0])==first+idx-1 and re.fullmatch(r'\d{4}',left[1]);code=left[1]
        # Name continuation may extend onto score baseline and a third line.
        boundary=anchors[idx] if idx<len(anchors) else y+15.6
        extra=[]
        for yy,l in sorted(lines.items()):
            if y+.2<yy<boundary-.3:
                extra.extend(w[4] for w in sorted(l,key=lambda w:w[0]) if 54<w[0]<105 and not w[4].startswith('===') and not w[4].startswith('LEGEND'))
        name=' '.join(left[2:]+extra);assert name
        def numeric(line,is_marks=False):
            values=[None]*26
            for w in line:
                if w[0]<117:continue
                assert re.fullmatch(r'-?\d+' if is_marks else r'\d+',w[4]),w
                distance,j=min((abs(w[2]-e),j) for j,e in enumerate(EDGES))
                assert distance<3.3 and values[j] is None,(idx,w,distance,j)
                values[j]=int(w[4])
            return values
        ranks=numeric(aa);marks=numeric(mm,True)
        assert all(a is not None or m is None for a,m in zip(ranks,marks)),(idx,code,ranks,marks)
        assert all(a is None or 0<a<=3000000 for a in ranks)
        assert all(m is None or -720<=m<=720 for m in marks)
        result.append((first+idx-1,code,name,ranks,marks))
    return result
def extract(path):
    assert hashlib.sha256(path.read_bytes()).hexdigest()==SHA
    doc=fitz.open(path);assert len(doc)==36
    with tempfile.TemporaryDirectory() as td:
        out=Path(td)/'bbox.html';subprocess.run(['pdftotext','-bbox-layout',str(path),str(out)],check=True)
        bp=ET.parse(out).findall('.//x:page',NS);assert len(bp)==36
    records=[];summary=collections.Counter();codes=set()
    for page,course,typ,first,count,lo,hi in [(15,'B.U.M.S.','GOVERNMENT/AIDED',1,3,56,139),(15,'B.U.M.S.','PRIVATE',1,5,139,243),(21,'O.T.','GOVERNMENT/AIDED',1,4,56,144),(21,'B.A.S.L.P.','GOVERNMENT/AIDED',1,2,144,201)]:
        p=doc[page-1]
        text=' '.join(p.get_text().split());assert f'{course} {typ} COLLEGES' in text or f'{course}{typ} COLLEGES' in text
        if page in (15,21):assert 'LEGEND: F-FIRST, L-LAST, A-AIR NUMBER, M-MARKS OBTAINED.' in text
        fw=[]
        for w in p.get_text('words'):
            x0,y0,x1,y1=fitz.Rect(w[:4])*p.rotation_matrix;fw.append((x0,y0,x1,y1,w[4]))
        pw=[(*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax')),w.text) for w in bp[page-1].findall('.//x:word',NS)]
        rows=read([w for w in fw if lo<w[1]<hi],first,count);other=read([w for w in pw if lo<w[1]<hi],first,count)
        assert rows==other,(page,[(a,b) for a,b in zip(rows,other) if a!=b][:1])
        for sr,code,name,airs,marks in rows:
            assert code not in codes;codes.add(code);summary['rows'+typ]+=1
            for j,q in enumerate(CATS):
                if j<10:
                    a,b=airs[2*j:2*j+2];m,n=marks[2*j:2*j+2]
                    assert (a is None)==(b is None),(page,sr,q)
                    if a is None:summary['pairedBlank']+=1;continue
                    assert a<=b and (m is None or n is None or m>=n),(page,sr,q,a,b,m,n)
                    if m is None or n is None:summary['partialMarks']+=1
                    summary['paired']+=1
                    records.append(dict(page=page,sr=sr,code=code,name=name,course=course,instituteType=typ,quota=q,firstAir=a,lastAir=b,firstMarks=m,lastMarks=n))
                else:
                    a=airs[j+10];m=marks[j+10]
                    if a is None:summary['lastBlank']+=1;continue
                    summary['lastOnly']+=1
                    if m is None:summary['partialMarks']+=1
                    records.append(dict(page=page,sr=sr,code=code,name=name,course=course,instituteType=typ,quota=q,firstAir=None,lastAir=a,firstMarks=None,lastMarks=m))
    assert len(codes)==14 and summary['paired']+summary['pairedBlank']==140 and summary['lastOnly']+summary['lastBlank']==84
    print(summary)
    return dict(schemaVersion=1,issuer='Maharashtra State Common Entrance Test Cell',cycle='2025-2026',metric='A-AIR NUMBER; M-MARKS OBTAINED; F-FIRST; L-LAST',source=SOURCE,sourceSha256=SHA,sourcePages=[15,21],reviewedOn='2026-12-28',collegeCodes=14,pairedRows=summary['paired'],lastOnlyRows=summary['lastOnly'],pairedBlank=summary['pairedBlank'],lastBlank=summary['lastBlank'],reconciledNumericSlots=728,partialMarks=summary['partialMarks'],records=records)
if __name__=='__main__':
    assert len(sys.argv)==3
    data=extract(Path(sys.argv[1]));Path(sys.argv[2]).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
