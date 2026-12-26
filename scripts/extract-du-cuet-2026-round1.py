"""Reproduce University of Delhi 2026 UG Round 1 minimum allocation score table.
Use the exact issuer PDF, do not infer blank cells or read candidate lists.
"""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path
from decimal import Decimal
from concurrent.futures import ProcessPoolExecutor
import multiprocessing
import pdfplumber

parser=argparse.ArgumentParser()
parser.add_argument('--pdf',required=True,type=Path)
parser.add_argument('--output',required=True,type=Path)
args=parser.parse_args()
url='https://admission.uod.ac.in/userfiles/17072026-CutOff_UG_Round_One_compressed.pdf'
categories=['UR','OBC-NCL','SC','ST','EWS','SIKH','PwBD','KM','SGC','ORPHAN FEMALE','ORPHAN MALE']
columns=[3,4,7,8,9,10,11,12,13,14,17]
headers=['S.NO','COLLEGE NAME','PROGRAMME NAME','UR','','OBC-','','SC','ST','EWS','SIKH','PwBD','KM','SGC','','ORPHAN','','','ORPHAN','']
subheader=[None,None,None,None,None,'NCL',None,None,None,None,None,None,None,None,None,'FEMALE',None,None,'MALE',None]
rows=[]
continuations=[]
def label(value):return ' '.join(value.split())
def read_page(item):
 path,i=item
 with pdfplumber.open(path) as pdf:
  page=pdf.pages[i-1]
  tables=page.extract_tables()
  assert len(tables)==1,(i,'table count',len(tables))
  return i,tables[0]
with pdfplumber.open(args.pdf) as pdf:
 assert len(pdf.pages)==58,'Review changed PDF page count'
with ProcessPoolExecutor(max_workers=5,mp_context=multiprocessing.get_context('fork')) as pool:
 for i,table in pool.map(read_page,((args.pdf,i) for i in range(1,59))):
  assert table[0]==headers and table[1]==subheader,(i,'header drift',table[:2])
  for row in table[2:]:
   # Page 54 begins with the continuation of source serial 1276's
   # programme label from page 53, with no scores in that continuation.
   if i==54 and not row[0] and row[2]=='(Economics/History/Political\nScience/Philosophy))':
    assert rows[-1][0]==1276 and rows[-1][1]==53 and rows[-1][3].endswith('discipline subject from')
    assert all(value in [None,''] for pos,value in enumerate(row) if pos!=2)
    rows[-1][3]+=' '+label(row[2]);continuations.append(dict(serial=1276,fromPage=53,toPage=54))
    continue
   assert len(row)==20 and row[0] and row[0].isdigit() and int(row[0])==len(rows)+1,(i,'serial drift',row)
   serial=int(row[0]);college=label(row[1]);programme=label(row[2])
   assert college and programme and all(row[pos] in [None,''] for pos in [5,6,15,16,18,19]),(i,serial,'unexpected column content')
   scores=[]
   for pos in columns:
    value=row[pos]
    if value in [None,'']:scores.append(None);continue
    assert re.fullmatch(r'-?\d+(?:\.\d{1,4})?',value),(i,serial,'nondecimal',pos,value)
    decimal=Decimal(value)
    assert decimal.is_finite()
    scores.append(value)
   assert any(x is not None for x in scores),(i,serial,'empty record')
   rows.append([serial,i,college,programme,*scores])
assert len(rows)==1393,'Reviewed source serial count drift'
assert continuations==[dict(serial=1276,fromPage=53,toPage=54)],'Reviewed source continuation drift'
assert len({(x[2],x[3]) for x in rows})==len(rows),'Duplicate exact college/programme identity; review'
# Independent Poppler layout extraction checks every serial and displayed numeric
# sequence. Grid boundaries pin blank/category placement; this second parser
# catches omissions or altered numeric text without inferring any blank value.
layout=subprocess.run(['pdftotext','-layout',str(args.pdf),'-'],check=True,stdout=subprocess.PIPE,text=True).stdout
displayed={}
for i,page in enumerate(layout.split('\f')[:58],1):
 header=next(line for line in page.splitlines() if line.startswith('S.NO'))
 start=header.index('UR')-9
 for line in page.splitlines():
  m=re.match(r'^\s*(\d+)\s+\S',line)
  if not m:continue
  serial=int(m.group(1))
  values=re.findall(r'(?<!\S)-?\d+(?:\.\d{1,4})?(?!\S)',line[start:])
  assert serial not in displayed and values,(i,serial,'independent numeric extraction drift')
  displayed[serial]=values
assert set(displayed)==set(range(1,1394))
for row in rows:
 assert [value for value in row[4:] if value is not None]==displayed[row[0]],(row[0],'independent numeric sequence mismatch')

data=dict(schemaVersion=1,reviewedOn='2026-12-27',sourceUrl=url,sourceSha256=hashlib.sha256(args.pdf.read_bytes()).hexdigest(),academicCycle='2026-27',round='Round I',metric='Minimum allocation score',categories=categories,continuations=continuations,rows=rows)
args.output.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
print('Rows',len(rows),'Colleges',len({r[2] for r in rows}),'Programme labels',len({r[3] for r in rows}),'Nonblank values',sum(x is not None for r in rows for x in r[4:]),'Blank values',sum(x is None for r in rows for x in r[4:]))
