"""Rebuild five official IPMAT aggregate source summaries. PyMuPDF and Poppler required."""
import fitz,xml.etree.ElementTree as ET,json,hashlib,sys,subprocess
from pathlib import Path
sources={'indore26':'12501595efcfe26b98ceb1a02b4fc9dae00c92ed0b61e6912e3833425fc9aed7','rohtak23':'6d6c10c1766eafc00059eaeefd53d3890dd1d9a63028c06cb9d21642a3f332b9','rohtak24':'49c121e83ed7687a5dcaaffcab15c119fcefd293b58b5ceeb624732f40de0d18','rohtak25':'e198ae6efb456ae0f0d1749ee8ddc618361acd044de23d0ffaf903c130da032d','rohtak26':'0e1470824825ac2a744c11219819ce8677f3cc788ab578ba11591e9a8f8c5806'}
assert len(sys.argv)==7, "Usage: python script.py INDORE26 ROHTAK23 ROHTAK24 ROHTAK25 ROHTAK26 OUTPUT_JSON"
paths=dict(zip(sources,sys.argv[1:6]));out={}
for f,sha in sources.items():
 assert hashlib.sha256(Path(paths[f]).read_bytes()).hexdigest()==sha
 pdf=fitz.open(paths[f]);assert len(pdf)==1;p=pdf[0];tt=p.find_tables().tables;rows=[];issues=[];n=0;merged=0
 words=[(float(w.get('xMin')),float(w.get('yMin')),float(w.get('xMax')),float(w.get('yMax')),w.text) for w in ET.fromstring(subprocess.check_output(['pdftotext','-bbox-layout',paths[f],'-'])).findall('.//{*}word')]
 for ti,t in enumerate(tt,1):
  table=[]
  for ri,(r,cells) in enumerate(zip(t.extract(),t.rows),1):
   extracted=[]
   for j,(v,cell) in enumerate(zip(r,cells.cells),1):
    if cell is None:
     assert v is None;merged+=1;extracted.append(None);continue
    assert v is not None
    a=' '.join(v.split());x0,y0,x1,y1=cell
    ws=[w for w in words if x0<(w[0]+w[2])/2<x1 and y0<(w[1]+w[3])/2<y1]
    b=' '.join(w[4] for w in sorted(ws,key=lambda w:(round(w[1],1),w[0])))
    if a!=b:issues.append((ti,ri,j,a,b))
    extracted.append(a);n+=1
   table.append(extracted)
  rows.append(table)
 print(f,'tables',len(rows),'cells',n,'merged noncells',merged,'issues',len(issues),issues[:20])
 assert len(tt)==(3 if f=='indore26' else 5)
 assert not issues
 out[f]=rows
meta=[
 ('indore26','IIM Indore',2026,'IPM 2026–31','https://iimidr.ac.in/wp-content/uploads/2026/05/RTI-Information-2026-31.pdf'),
 ('rohtak23','IIM Rohtak',2023,'IPM 2023','https://www.iimrohtak.ac.in/assets/images/IPMAT%202023%20summary.pdf'),
 ('rohtak24','IIM Rohtak',2024,'IPM 2024','https://www.iimrohtak.ac.in/assets/images/IPMAT%202024%20Summary.pdf'),
 ('rohtak25','IIM Rohtak',2025,'IPM 2025','https://iimrohtak.ac.in/assets/images/IPMAT%202025%20Summary.pdf'),
 ('rohtak26','IIM Rohtak',2026,'IPM 2026','https://www.iimrohtak.ac.in/assets/images/IPMAT%202026%20Summary.pdf')]
payload=dict(reviewedOn='2026-12-28',indorePolicy='https://iimidr.ac.in/wp-content/uploads/2026/01/AdmissionProcedure_IPM-2026-31_-Domestic-Applicants.pdf',indorePolicySha256='aee8f1ab9ca4cedd7693701d97035879ff87f4f14bdea89c9b5bda701f69c272',rohtakScoreBasis='https://admission.iimrohtak.ac.in/SignIn/ipmat',sources=[dict(id=f,institute=inst,year=y,programme=program,url=url,sha256=sources[f],tables=out[f]) for f,inst,y,program,url in meta])
Path(sys.argv[6]).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
