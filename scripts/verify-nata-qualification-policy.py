"""Independent checks of NATA source facts. PDF 2025 mark scale page additionally requires visual review (documented)."""
import fitz,hashlib,subprocess,xml.etree.ElementTree as ET,sys,json
from pathlib import Path
assert len(sys.argv)==3,'Usage: python script.py NATA2025_PDF NATA2026_V2_PDF'
old,new=sys.argv[1:]
assert hashlib.sha256(Path(old).read_bytes()).hexdigest()=='c06d964fe6ef782acadff5dbf83a724703394a90f94f5efa1f85f8fa7c594260'
assert hashlib.sha256(Path(new).read_bytes()).hexdigest()=='23a6c7a83793d82c01b6fe82b1b7bdeec1cc8729343e4202763548f92d448c9a'
assert len(fitz.open(old))==27 and len(fitz.open(new))==33
checks=[
(old,14,['A minimum of 20 marks must be secured in PART A','A minimum of 30 marks must be secured in PART B','70 marks out of 200','all three conditions']),
(new,7,['up to two attempts in Phase 1','one attempt in Phase 2','only Raw scores shall be generated without any Percentile']),
(new,9,['Phase-1 NATA Scores (with best Raw Score & Percentile Score)','Phase-2 NATA Scores (with Raw Score only)']),
(new,17,['No minimum Raw Score is prescribed for qualifying in NATA 2026','non-zero Percentile Score']),
(new,32,['V2.0','10.04.2026'])]
for path,page,phrases in checks:
 a=' '.join(fitz.open(path)[page-1].get_text().split())
 b=' '.join(subprocess.check_output(['pdftotext','-f',str(page),'-l',str(page),path,'-']).decode(errors='replace').split())
 for phrase in phrases:assert phrase in a and phrase in b,(page,phrase)
 print(f'PDF page {page}: {len(phrases)} phrases independently confirmed')
p=fitz.open(new)[7];t=p.find_tables().tables[0]
xml=ET.fromstring(subprocess.check_output(['pdftotext','-f','8','-l','8','-bbox-layout',new,'-']))
words=[(float(w.get('xMin')),float(w.get('yMin')),float(w.get('xMax')),float(w.get('yMax')),w.text) for w in xml.findall('.//{*}word')]
n=0;merged=0;out=[]
for r,geo in zip(t.extract(),t.rows):
 row=[]
 for v,cell in zip(r,geo.cells):
  if cell is None:assert v is None;merged+=1;row.append(None);continue
  x0,y0,x1,y1=cell;ws=[w for w in words if x0<(w[0]+w[2])/2<x1 and y0<(w[1]+w[3])/2<y1]
  a=' '.join(v.split());b=' '.join(w[4] for w in sorted(ws,key=lambda w:(round(w[1],1),w[0])))
  assert a==b,(a,b);n+=1;row.append(a)
 out.append(row)
facts=json.loads((Path(__file__).resolve().parents[1]/'data/verified/nata-2025-2026-qualification-policy.json').read_text())
assert out==facts['source2026']['carryoverTable'] and n==10 and merged==2
print('2026 carryover p8: 10/10 cells independently matched, 2 merged noncells; visual review of 2025 page8 must remain explicit')
