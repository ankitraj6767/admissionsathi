#!/usr/bin/env python3
"""Independently reconcile all official Maharashtra NURSING SML and marks cells."""
import hashlib,json,re,sys,subprocess,tempfile,collections
from pathlib import Path
import xml.etree.ElementTree as ET
import fitz
SHA='a75272ef1b6619fc9c41ee22311c609a9ff0d98f4425ad523a55410442a3a433'
SOURCE='https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf'
PAIRED=['SC','ST','VJ','NT1','NT2','NT3','OBC','SEBC','EWS','OPEN']
LAST=['D1','D2','D3','PH']
G_EDGES=[160.30,189.63,218.91,248.24,277.52,306.79,336.13,365.4,394.74,424.01,450.18,479.45,508.73,538.06,564.1,593.43,616.23,642.26,671.54,700.87,726.91,752.95,778.98,805.08]
P_EDGES=[180.36,214.14,247.97,281.81,315.58,349.42,383.19,417.02,450.86,484.63,514.77,548.60,582.44,616.21,646.27,680.10,706.38,736.43,770.26,804.04]
PAGES=[(22,1,17),(23,1,21),(24,22,21),(25,43,21),(26,64,21),(27,85,21),(28,106,21),(29,127,18),(30,145,21),(31,166,21),(32,187,21),(33,208,17),(34,225,21),(35,246,21),(36,267,11)]
NS={'x':'http://www.w3.org/1999/xhtml'}
def read(words,gov,first,count):
    ax=121.24 if gov else 135.27;step=6.18 if gov else 7.14;left_name=58 if gov else 63
    edges=G_EDGES if gov else P_EDGES;cats=PAIRED+LAST if gov else PAIRED
    slots=[(q,k) for q in cats for k in (('first','last') if q in PAIRED else ('last',))]
    lines=collections.defaultdict(list)
    for w in words:lines[round(w[1],1)].append(w)
    anchors=sorted(y for y,l in lines.items() if any(w[4]=='S' and abs(w[0]-ax)<.5 for w in l))
    assert len(anchors)==count
    header=sorted([w for w in words if w[4] in ('F','L') and 75<w[1]<83 and w[0]>150],key=lambda w:w[0])
    assert len(header)==len(edges) and [w[4] for w in header]==['F' if k=='first' else 'L' for q,k in slots]
    assert all(abs(w[2]-e)<.15 for w,e in zip(header,edges))
    result=[]
    for idx,y in enumerate(anchors,1):
        aa=sorted(lines[y],key=lambda w:w[0])
        mm=[l for yy,l in lines.items() if abs(yy-y-step)<.22]
        assert len(mm)==1;mm=sorted(mm[0],key=lambda w:w[0])
        assert any(w[4]=='M' and abs(w[0]-ax)<.5 for w in mm)
        left=[w[4] for w in aa if w[0]<ax-.5];assert int(left[0])==first+idx-1 and re.fullmatch(r'\d{4}',left[1]);code=left[1]
        boundary=anchors[idx] if idx<len(anchors) else y+step*3
        extra=[]
        for yy,l in sorted(lines.items()):
            if y+.2<yy<boundary-.3:
                extra.extend(w[4] for w in sorted(l,key=lambda w:w[0]) if left_name<w[0]<ax-.5 and not w[4].startswith('===') and not w[4].startswith('LEGEND'))
        name=' '.join(left[2:]+extra);assert name
        def numeric(line,is_marks=False):
            values=[None]*len(edges)
            for w in line:
                if w[0]<ax+14:continue
                # Literal printed strings, no decimal normalization.
                assert re.fullmatch(r'-?\d+(?:\.\d+)?' if is_marks else r'\d+(?:\.\d+)?',w[4]),w
                distance,j=min((abs(w[2]-e),j) for j,e in enumerate(edges))
                assert distance<(3.6 if gov else 4.1) and values[j] is None,(idx,w,distance,j)
                values[j]=w[4]
            return values
        sml=numeric(aa);marks=numeric(mm,True)
        result.append((first+idx-1,code,name,sml,marks))
    return result
def extract(path):
    assert hashlib.sha256(path.read_bytes()).hexdigest()==SHA
    doc=fitz.open(path);assert len(doc)==36
    with tempfile.TemporaryDirectory() as td:
        out=Path(td)/'bbox.html';subprocess.run(['pdftotext','-bbox-layout',str(path),str(out)],check=True)
        bp=ET.parse(out).findall('.//x:page',NS);assert len(bp)==36
    institutions=[];records=[];summary=collections.Counter();codes=set()
    for page,first,count in PAGES:
        p=doc[page-1];gov=page==22;typ='GOVERNMENT/AIDED' if gov else 'PRIVATE';cats=PAIRED+LAST if gov else PAIRED
        text=' '.join(p.get_text().split());assert f'NURSING {typ} COLLEGES' in text
        if page==36:assert 'LEGEND: F-FIRST, L-LAST, S-SML NUMBER, M-MARKS OBTAINED.' in text
        fw=[]
        for w in p.get_text('words'):
            x0,y0,x1,y1=fitz.Rect(w[:4])*p.rotation_matrix;fw.append((x0,y0,x1,y1,w[4]))
        pw=[(*(float(w.attrib[k]) for k in ('xMin','yMin','xMax','yMax')),w.text) for w in bp[page-1].findall('.//x:word',NS)]
        rows=read(fw,gov,first,count);other=read(pw,gov,first,count)
        assert rows==other,(page,[(a,b) for a,b in zip(rows,other) if a!=b][:1])
        for sr,code,name,sml,marks in rows:
            assert code not in codes;codes.add(code)
            base=dict(page=page,sr=sr,code=code,name=name,instituteType=typ)
            summary['institutions'+typ]+=1
            blank=all(v is None for v in sml+marks)
            institutions.append(dict(**base,allBlank=blank))
            summary['allBlank']+=blank
            summary['slots']+=len(sml)+len(marks)
            for j,q in enumerate(cats):
                paired=j<10
                if paired:a,b=sml[2*j:2*j+2];m,n=marks[2*j:2*j+2]
                else:a,m=None,None;b=sml[j+10];n=marks[j+10]
                if not any(v is not None for v in (a,b,m,n)):
                    summary['pairedBlank' if paired else 'lastBlank']+=1;continue
                summary['paired' if paired else 'lastOnly']+=1
                if (paired and any(v is None for v in (a,b,m,n))) or (not paired and (b is None or n is None)):summary['partial']+=1
                summary['decimalSml']+=sum(v is not None and '.' in v for v in (a,b))
                records.append(dict(**base,quota=q,firstSml=a,lastSml=b,firstMarks=m,lastMarks=n))
    assert len(codes)==294 and summary['slots']==11896
    assert summary['paired']+summary['pairedBlank']==2940 and summary['lastOnly']+summary['lastBlank']==68
    print(summary)
    return dict(schemaVersion=1,issuer='Maharashtra State Common Entrance Test Cell',cycle='2025-2026',course='NURSING',metric='S-SML NUMBER; M-MARKS OBTAINED; F-FIRST; L-LAST',source=SOURCE,sourceSha256=SHA,sourcePages=list(range(22,37)),reviewedOn='2026-12-28',collegeCodes=len(codes),governmentInstitutions=17,privateInstitutions=277,fullyBlankInstitutions=summary['allBlank'],pairedRows=summary['paired'],lastOnlyRows=summary['lastOnly'],pairedBlank=summary['pairedBlank'],lastBlank=summary['lastBlank'],partialRows=summary['partial'],decimalSmlCells=summary['decimalSml'],reconciledSlots=summary['slots'],institutions=institutions,records=records)
if __name__=='__main__':
    assert len(sys.argv)==3
    data=extract(Path(sys.argv[1]));Path(sys.argv[2]).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
