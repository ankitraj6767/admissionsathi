"""Extract current 2027–29 IIM CAT numerical minimum tables from official documents.
Uses exact source labels; does not infer candidate eligibility or shortlist outcomes.
"""
import argparse,hashlib,json,re,subprocess
from pathlib import Path
from lxml import html

parser=argparse.ArgumentParser()
parser.add_argument('--source-dir',type=Path,required=True)
parser.add_argument('--output',type=Path,required=True)
args=parser.parse_args();root=args.source_dir
policies=[]
urls={
'iima':'https://iima.ac.in/sites/default/files/2026-09/AdmissionProcedure_PGP_1009_2026.pdf',
'iima-fabm':'https://iima.ac.in/sites/default/files/2026-09/AdmissionProcedure_PGP-FABM_1009_2026.pdf',
'iiml':'https://www.iiml.ac.in/sites/default/files/2026-12/IIML%20Admission%20Policy%20Batch%202027-2029.pdf',
'iimi':'https://iimidr.ac.in/wp-content/uploads/2026/11/Admissions-Procedure-PGP-2027-29-Batch.pdf',
'iimi-hrm':'https://iimidr.ac.in/wp-content/uploads/2026/12/Admissions-Procedure-PGP-HRM-2027-29-Batch.pdf',
'iimk':'https://iimk.ac.in/uploads/programsmenu/PGP%20Admissions%20Policy%2027-29%20%281%29_20261208042925.pdf',
'iimc':'https://www.iimcal.ac.in/programs/pgp/admission/admission-policy/admission-procedure-for-domestic-candidates',
'iimg':'https://www.iimg.ac.in/admission-process/',
'iimam-mba':'https://www.iimamritsar.ac.in/academics/mba/admission',
'iimam-ba':'https://iimamritsar.ac.in/academics/mba-ba/admission-process',
'iimam-hr':'https://www.iimamritsar.ac.in/academics/mba-hr/admission-process',
'iimr':'https://www.iimrohtak.ac.in/panel/assets/images/prospectus/17982697367201.pdf',
'iimk-finance':'https://iimk.ac.in/uploads/programsmenu/PGP-Finance%20Admissions%20Policy_2027-2029%20Batch_20261208041642.pdf',
}
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def extract_pdf(key,page,title,labels,columns,stop):
 path=root/(key+'.pdf')
 text=subprocess.run(['pdftotext','-layout','-f',str(page),'-l',str(page),str(path),'-'],capture_output=True,text=True,check=True).stdout
 assert title in text,(key,'table title changed')
 table=text.split(title,1)[1].split(stop,1)[0]
 result=[]
 for label in labels:
  match=re.findall(r'^\s*'+re.escape(label)+r'\s+'+r'\s+'.join([r'(\d{1,3}(?:\.\d{1,2})?)']*columns)+r'\s*$',table,re.M)
  assert len(match)==1,(key,label,'source numeric row drift',match)
  cells=[match[0]] if isinstance(match[0],str) else match[0]
  vals=[float(v) if '.' in v else int(v) for v in cells]
  assert all(0<=v<=100 for v in vals)
  result.append((label,vals))
 return result,sha(path)
def row(label,varc,dilr,qa,overall,route=None,class10=None,class12=None):
 r=dict(categoryLabel=label,varc=varc,dilr=dilr,qa=qa,overall=overall)
 if route:r['sourceColumn']=route
 if class10 is not None:r['class10Minimum']=class10
 if class12 is not None:r['class12Minimum']=class12
 return r
def policy(id,institution,programme,key,page,digest,stage,note,rows,strict=False):
 policies.append(dict(id=id,institution=institution,programme=programme,examYear=2026,academicCycle='2027-29',sourceUrl=urls[key]+(f'#page={page}' if page else ''),sourceSha256=digest,
  stage=stage,additionalCriteria=note,minimumWording='above' if strict else 'at-least',rows=rows))
labels=['General, EWS','NC-OBC','SC','ST']
data,h=extract_pdf('iima',4,'Table 4: Minimum Cut-offs of CAT-2026 Percentile',labels,4,'Legend:')
policy('iima-pgp','IIM Ahmedabad','PGP','iima',4,h,'Minimum CAT percentile cutoffs (Table 4)',
 'The policy uses an academic application-rating and composite process before AWT/PI and final selection. Check the full academic, category, age and application conditions; reaching the listed figures is not a shortlist.',
 [row(label,v[i+1],v[i+1],v[i+1],v[i],route) for label,v in data for i,route in [(0,'Non-PwD CAT cut-off'),(2,'PwD CAT cut-off')]])
labels=['General, EWS','NC-OBC','SC, ST','PwD (General, EWS)','PwD (NC-OBC)','PwD (SC, ST)']
data,h=extract_pdf('iima-fabm',3,'Table 1: Minimum Cut-offs of CAT-2026 Percentile Ranks',labels,4,'Legend:')
policy('iima-fabm','IIM Ahmedabad','PGP-FABM','iima-fabm',3,h,'Preliminary screening (Table 1)',
 'The source says candidates must be above the listed minimums and have positive raw scores in all sections. Select the exact academic category from Table 8 and verify degree/sector requirements. Non-agricultural applicants may need the separate prescribed interest form. Later composite scoring and AWT/PI still apply.',
 [row(label,v[i+1],v[i+1],v[i+1],v[i],route) for label,v in data for i,route in [(0,'AC 1 and AC 2'),(2,'AC 3, AC 4, and AC 5')]],True)
labels=['General','EWS','NC-OBC','SC','ST','PwD']
data,h=extract_pdf('iiml',1,'Table 1: Minimum Sectional and Total Cut-off Percentile',labels,12,'VARC=Verbal')
for i,programme,id in [(0,'MBA','iiml-mba'),(4,'MBA-ABM','iiml-mba-abm'),(8,'MBA-SM','iiml-mba-sm')]:
 note='Only Stage 1a listed percentiles are compared. Stage 1b uses CAT scaled scores, academics and other profile criteria; WAT/PI and final composite selection still apply.'
 if i==8:note+=' MBA-SM also requires at least 24 months of work experience.'
 policy(id,'IIM Lucknow',programme,'iiml',1,h,'Stage 1a eligibility for WAT–PI (Table 1)',note,[row(label,*v[i:i+4]) for label,v in data])
for key,programme,id in [('iimi','PGP','iimi-pgp'),('iimi-hrm','PGP-HRM','iimi-hrm')]:
 data,h=extract_pdf(key,3,'Table 1: CAT 2026 Sectional and Overall Percentile Cut-offs',labels,4,'Legend:')
 policy(id,'IIM Indore',programme,key,3,h,'Stage I eligibility (Table 1)',
  'Verify CAT and degree eligibility. Stage II uses programme-specific composite scoring, including academic marks, CAT scores, diversity and work experience as specified, and personal interview/final selection.',
  [row(label,v[2],v[1],v[0],v[3]) for label,v in data])
data,h=extract_pdf('iimk',1,'Table 1: Minimum Eligibility Criteria',['GEN','OBC-NCL/EWS','SC','ST/PwD'],4,'* The percentage')
policy('iimk-pgp','IIM Kozhikode','PGP','iimk',1,h,'Stage 1 registration minimum eligibility (Table 1)',
 'The policy requires positive scaled CAT scores in all sections, separate Class X/XII marks, graduation 60% or the stated CA/CMA/CS alternative, and registration. Special pandemic marks conditions may apply. Later composite shortlisting and interviews remain separate.',
 [row(label,v[1],v[1],v[1],v[0],class10=v[2],class12=v[3]) for label,v in data])
path=root/'iimc.html';doc=html.parse(path)
content=' '.join(doc.getroot().text_content().split())
assert 'Admission Policy for the MBA Programme (Batch 2027-29)' in content and 'CAT 2026' in content
options=[]
for t in doc.xpath('//table'):
 rows=[[' '.join(c.text_content().split()) for c in r.xpath('./th|./td')] for r in t.xpath('.//tr')]
 if rows and len(rows[0])==5 and rows[0][0]=='Category' and 'VARC' in rows[0][1] and 'DILR' in rows[0][2] and 'QA' in rows[0][3] and rows[0][4]=='Overall Percentile':options.append(rows)
assert len(options)==1
data=options[0][1:]
assert [r[0] for r in data]==['OPEN','EWS','NC-OBC','SC','ST','PwD']
for r in data:assert len(r)==5 and all(re.fullmatch(r'≥\d{1,3}',v) for v in r[1:])
policy('iimc-mba','IIM Calcutta','MBA','iimc',None,sha(path),'Stage I minimum CAT percentile requirements (Table 1)',
 'The policy requires non-negative raw scores in all three sections and academic eligibility. Actual shortlisting cutoffs may be much higher. Stage II composite and PI/WAT, academics/diversity and final selection are separate.',
 [row(r[0],*map(lambda v:int(v[1:]),r[1:])) for r in data])
# Distinct current programme policies, never reuse last-cycle thresholds.
def html_tables(key):
 path=root/(key+'.html');doc=html.parse(path)
 content=' '.join(doc.getroot().text_content().split())
 tables=[[[' '.join(c.text_content().split()) for c in r.xpath('./th|./td')] for r in t.xpath('.//tr')] for t in doc.xpath('//table')]
 return path,content,tables
for key,programme in [('iimam-mba','MBA'),('iimam-ba','MBA-BA'),('iimam-hr','MBA-HR')]:
 path,content,tables=html_tables(key)
 assert 'Admission Policy for '+programme+' Batch of 2027-29' in content and 'CAT 2026' in content and 'positive (greater than zero) raw score' in content
 header=['Category','Quantitative Aptitude (Percentile)','Data Interpretation & Logical Reasoning (Percentile)','Verbal & Reading Comprehension (Percentile)','Total (Overall Percentile)']
 matched=[t for t in tables if t and t[0]==header]
 assert len(matched)==1 and matched[0][1]==['','Section-1','Section-2','Section-3','']
 data=matched[0][2:]
 assert [r[0] for r in data]==['General','EWS','Non Creamy Other Backward Classes (NC-OBC)','Scheduled Castes (SC)','Scheduled Tribes (ST)','Persons with Disabilities (PwD)']
 assert all(len(r)==5 and all(v.isdecimal() and 0<=int(v)<=100 for v in r[1:]) for r in data)
 policy(key,'IIM Amritsar',programme,key,None,sha(path),'Stage 1 first shortlist minimums (Table 1)',
  'Positive raw score in each CAT section and degree eligibility are required. Academic marks, CAT performance, work experience, diversity, interview and final composite stage also apply; numerical screening is not an interview call.',
  [row(r[0],int(r[3]),int(r[2]),int(r[1]),int(r[4])) for r in data])
path,content,tables=html_tables('iimg')
assert 'MBA 2027-2029 Batch' in content and 'CAT-2026' in content and 'positive (greater than zero) raw score' in content
matched=[t for t in tables if t and t[0]==['Category','Non-PwBD CAT Cut-off','PwBD CAT Cut-off']]
assert len(matched)==1
assert matched[0][1]==['Overall Percentile','Section-wise Percentile(VARC, DILR, QA)','Overall Percentile','Section-wise Percentile(VARC, DILR, QA)']
data=matched[0][2:]
assert [r[0] for r in data]==['GENERAL','EWS','NC-OBC','SC','ST']
assert all(len(r)==5 and all(v.isdecimal() and 0<=int(v)<=100 for v in r[1:]) for r in data)
policy('iimg-mba','IIM Guwahati','MBA','iimg',None,sha(path),'Stage 1 CAT eligibility (Table I)',
 'Positive raw score in every CAT section and basic academic eligibility are required. Application, composite profile scoring and interview scores are separate conditions.',
 [row(r[0],int(r[i+1]),int(r[i+1]),int(r[i+1]),int(r[i]),route) for r in data for i,route in [(1,'Non-PwBD CAT Cut-off'),(3,'PwBD CAT Cut-off')]])
labels=['General','EWS','NC-OBC','SC','ST','DAP-General','DAP-EWS','DAP-NC-OBC','DAP-SC','DAP-ST']
data,h=extract_pdf('iimr',6,'Table-1: Minimum eligibility criteria based on CAT Score-2026',labels,1,'2. IIM Rohtak')
# Missing sectional thresholds are explicitly null, never fabricated as 0.
policy('iimr-pgp','IIM Rohtak','PGP','iimr',6,h,'Stage I aggregate percentile registration minimum (Table 1)',
 'The source lists overall percentile only in Table 1. It explicitly states that reaching this registration threshold does not ensure a PI shortlist. Separate application, interview, diversity and final selection rules apply.',
 [row(label,None,None,None,v[0]) for label,v in data])
data,h=extract_pdf('iimk-finance',1,'Table 1: Minimum Eligibility Criteria',['GEN','OBC-NCL/EWS','SC','ST/PwD'],5,'*The percentage')
finance_text=subprocess.run(['pdftotext','-layout','-f','1','-l','1',str(root/'iimk-finance.pdf'),'-'],capture_output=True,text=True,check=True).stdout
assert 'PGP-Finance Admissions Policy and Procedure for 2027-2029 Batch' in finance_text and 'CAT 2026' in finance_text and 'higher than the minimum specified' in finance_text
policy('iimk-pgp-finance','IIM Kozhikode','PGP-Finance','iimk-finance',1,h,'Stage 1 registration sectional eligibility (Table 1 and footnote)',
 'All sectional percentiles must be higher than the listed minimums (footnote 2); the table has no overall percentile minimum. Positive scaled scores, Class X/XII minimums, degree or professional-qualification criteria and pre-interview registration also apply. Only the CAT route is compared here; no interview call is inferred.',
 [row(label,v[2],v[1],v[0],None,class10=v[3],class12=v[4]) for label,v in data],True)
assert len(policies)==15
assert sum(len(p['rows']) for p in policies)==102
result=dict(schemaVersion=1,reviewedOn='2026-12-27',exam='CAT 2026',academicCycle='2027-29',policies=policies)
args.output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print('Institutions',len({p['institution'] for p in policies}),'programme policies',len(policies),'exact minimum criteria rows',sum(len(p['rows']) for p in policies))
