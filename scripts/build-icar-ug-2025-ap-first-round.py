"""Rebuild complete bounded Andhra Pradesh domicile/First Round ICAR UG cohort. PyMuPDF and Poppler required."""
import fitz,xml.etree.ElementTree as ET,json,re,hashlib,sys,subprocess,tempfile
from collections import Counter
from decimal import Decimal
from pathlib import Path
assert len(sys.argv)==3, 'Usage: python script.py OFFICIAL_PDF OUTPUT_JSON'
path=sys.argv[1]
assert hashlib.sha256(Path(path).read_bytes()).hexdigest()=='90549bee804e920ae7bfcb81472f6a43d2fed0f79fbb0e8f68538281129f4980'
pages=ET.fromstring(subprocess.check_output(['pdftotext','-f','1','-l','6','-bbox-layout',path,'-'])).findall('.//{*}page');rows=[];mismatches=[];noncohort=[]
for i,p in enumerate(fitz.open(path)):
 if i>=6:break
 t=p.find_tables().tables[0]
 assert t.col_count==9
 # ICAR watermark is nonhorizontal grey 30pt, original content horizontal black 10.099pt.
 spans=[];water=0
 for b in p.get_text('rawdict')['blocks']:
  for l in b.get('lines',[]):
   for s in l['spans']:
    if l['dir']==(1.0,0.0) and s['color']==0 and abs(s['size']-10.0991)<0.01:spans.extend((*c['bbox'],c['c']) for c in s['chars'])
    elif l['dir']==(0.7071067690849304,-0.7071067690849304) and s['color']==13882323 and abs(s['size']-30)<0.01:water+=1
    else:raise ValueError((i+1,'unexpected font/dir',l['dir'],s))
 assert water==30
 words=[];water_words=0
 for w in pages[i].findall('.//{*}word'):
  box=[float(w.get(f)) for f in ['xMin','yMin','xMax','yMax']];height=round(box[3]-box[1],2)
  if height==12.32:words.append((*box,w.text))
  elif height in (20.60,26.75) and w.text in ('IC','AR'):water_words+=1
  else:raise ValueError((i+1,'unexpected bbox',w.text,height))
 assert water_words==60
 for j,r in enumerate(t.rows):
  extracted=[]
  for k,(x0,y0,x1,y1) in enumerate(r.cells):
   def extract(ws):
    selections=[w for w in ws if x0<(w[0]+w[2])/2<x1 and y0<(w[1]+w[3])/2<y1]
    return ' '.join(' '.join(w[4].strip() for w in sorted(selections,key=lambda w:(round(w[1],1),w[0]))).split())
   chars=[w for w in spans if x0<(w[0]+w[2])/2<x1 and y0<(w[1]+w[3])/2<y1]
   lines={}
   for char in chars:lines.setdefault(round(char[1],1),[]).append(char)
   def line_text(line):
    # Duplicate partially rendered glyph overlays occupy identical coordinates. Retain one exact
    # non-space glyph per bbox, discard synthetic blank spans, reconstruct visible word gaps.
    unique={tuple(round(v,3) for v in w[:4])+(w[4],):w for w in line if w[4].strip()}
    glyphs=sorted(unique.values(),key=lambda w:w[0]);out=''
    for n,w in enumerate(glyphs):
     if n and w[0]-glyphs[n-1][2]>1.2:out+=' '
     out+=w[4]
    return out
   a=' '.join(' '.join(line_text(line) for _,line in sorted(lines.items())).split());b=extract(words)
   if a!=b:mismatches.append((i+1,j+1,k+1,a,b))
   extracted.append(a)
  if j==0:
   assert extracted==['Allotment Round','Domacile State Name','Course Name','Universty Name','Allotted Category','Cut Off Marks Three Subjects Start','Cut Off Marks Three Subjects End','CutOff OverAll Rank Start','CutOff OverAll Rank End'],extracted
   continue
  if extracted[:2]!=['First Round','Andhra Pradesh']:noncohort.append([i+1,j+1,*extracted[:3]]);continue
  assert all(extracted[:5])
  assert all(re.fullmatch(r'[0-9]+\.[0-9]{7}',v) for v in extracted[5:7]),extracted
  assert all(re.fullmatch('[1-9][0-9]*',v) for v in extracted[7:]),extracted
  assert Decimal(extracted[5])<=Decimal(extracted[6]) and int(extracted[7])<=int(extracted[8])
  rows.append([i+1,j+1,*extracted])
print('rows',len(rows),'mismatches',len(mismatches),mismatches[:20],'noncohort',noncohort)
print('courses',Counter(r[4] for r in rows),'uni labels',len(set(r[5] for r in rows)),'categories',Counter(r[6] for r in rows),'dupes',[x for x,n in Counter(tuple(r[2:7]) for r in rows).items() if n>1])
assert len(rows)==70 and not mismatches
assert len(noncohort)==4 and len(set(tuple(r[2:7]) for r in rows))==70
# Verify cohort completeness independently across the entire published source without storing other rows.
wanted=Counter({1:12,2:15,3:12,4:11,5:11,6:9})
fitz_hits=Counter()
pdf=fitz.open(path)
assert len(pdf)==886
for i,p in enumerate(pdf):
 spans=[s for b in p.get_text('dict')['blocks'] for l in b.get('lines',[]) if l['dir']==(1.0,0.0) for s in l['spans']]
 rr=[s for s in spans if 18<(s['bbox'][0]+s['bbox'][2])/2<75 and s['text'].strip()=='First Round']
 d=[s for s in spans if 75<(s['bbox'][0]+s['bbox'][2])/2<168 and s['text'].strip()=='Andhra Pradesh']
 for v in d:
  if any(abs(v['bbox'][1]-r['bbox'][1])<0.5 for r in rr):fitz_hits[i+1]+=1
assert fitz_hits==wanted,fitz_hits
with tempfile.TemporaryDirectory() as tmp:
 xml=Path(tmp)/'all.xhtml'
 subprocess.run(['pdftotext','-bbox-layout',path,str(xml)],check=True)
 poppler_hits=Counter();page_no=0
 for _,page in ET.iterparse(xml,events=('end',)):
  if page.tag.rsplit('}',1)[-1]!='page':continue
  page_no+=1;lines={}
  for w in page.findall('.//{*}word'):
   x0,y0,x1,y1=[float(w.get(f)) for f in ['xMin','yMin','xMax','yMax']]
   if round(y1-y0,2)!=12.32:continue
   x=(x0+x1)/2
   if 18<x<168:lines.setdefault(round(y0,1),[[],[]])[0 if x<75.78 else 1].append((x0,w.text))
  for a,b in lines.values():
   if ' '.join(v for _,v in sorted(a))=='First Round' and ' '.join(v for _,v in sorted(b))=='Andhra Pradesh':poppler_hits[page_no]+=1
  page.clear()
 assert page_no==886 and poppler_hits==wanted,poppler_hits
payload=dict(issuer='ICAR Admission Counseling',year=2025,title='Cut off - CUET (ICAR-UG) - 2025',round='First Round',domicile='Andhra Pradesh',portal='https://icarcounseling.com/',url='https://icarcounseling.com/Images/ICAR-UG-Counseling-CUT-OFF-2025.pdf?a=2',sourceSha256='90549bee804e920ae7bfcb81472f6a43d2fed0f79fbb0e8f68538281129f4980',sourcePages=886,reviewedOn='2026-12-28',targetPages=[1,2,3,4,5,6],rows=rows)
Path(sys.argv[2]).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
