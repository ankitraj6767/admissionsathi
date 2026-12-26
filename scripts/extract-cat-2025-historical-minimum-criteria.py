"""Strictly extract published past-cycle CAT 2025 source rows from exact official files.
These are not admission results, or current CAT 2026 minima.
"""
import argparse, hashlib, json, re, subprocess
from pathlib import Path
from lxml import html

parser=argparse.ArgumentParser()
parser.add_argument('--source-dir',type=Path,required=True)
parser.add_argument('--output',type=Path,required=True)
args=parser.parse_args()
root=args.source_dir
policies=[]
URLs={
'shillong':'https://www.iimshillong.ac.in/wp-content/uploads/2026/01/PGP-2026-28-Admission-Process.pdf',
'ranchi':'https://iimranchi.ac.in/media/2026/04/Admission-Criteria-2026.pdf',
'mumbai':'https://iimmumbai.ac.in/admissions/assets/admission-policy-2026-MBA.pdf',
'mumbai-os':'https://iimmumbai.ac.in/admissions/assets/admission-policy-2026-MBA-OSCM.pdf',
'mumbai-sm':'https://iimmumbai.ac.in/admissions/assets/admission-policy-2026-MBA-SM.pdf',
'visakhapatnam':'https://iimv.ac.in/programs/pgp/admissions/pgp-adms-adm-prcs-crtra',
'jammu':'https://www.iimj.ac.in/programs/post-graduate-program-pgp/admission-policy.php',
'nagpur':'https://www.iimnagpur.ac.in/admissions/mba/admissions-policy/',
'sambalpur':'https://iimsambalpur.ac.in/wp-content/uploads/2025/12/MBA-2026-28-Admission-Policy.pdf',
}
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def pdf(k,first,last):
 p=root/(k+'.pdf');t=subprocess.run(['pdftotext','-layout','-f',str(first),'-l',str(last),str(p),'-'],capture_output=True,text=True,check=True).stdout
 return p,t
def table_rows(t,labels,pattern):
 out=[]
 for label in labels:
  m=re.findall(r'^\s*'+re.escape(label)+r'\s+'+pattern+r'\s*$',t,re.M)
  assert len(m)==1,(label,m,'source drift')
  cells=[m[0]] if isinstance(m[0],str) else m[0]
  v=[float(x) if '.' in x else int(x) for x in cells];assert all(0<=x<=100 for x in v);out.append((label,v))
 return out
def row(label,varc,dilr,qa,overall,column=None):
 d=dict(categoryLabel=label,varc=varc,dilr=dilr,qa=qa,overall=overall)
 if column:d['sourceColumn']=column
 return d
def policy(id,inst,programme,k,p,page,stage,note,rows):
 policies.append(dict(id=id,institution=inst,programme=programme,examYear=2025,academicCycle='2026-28',sourceUrl=URLs[k]+(f'#page={page}' if page else ''),sourceSha256=digest(p),stage=stage,additionalCriteria=note,minimumWording='at-least',rows=rows))
def html_source(k):
 p=root/(k+'.html');d=html.parse(p);c=' '.join(d.getroot().text_content().split())
 tables=[[[' '.join(x.text_content().split()) for x in r.xpath('./th|./td')] for r in t.xpath('.//tr')] for t in d.xpath('//table')]
 assert '2026-28' in c and ('CAT 2025' in c or 'CAT-2025' in c),k
 return p,c,tables
p,t=pdf('shillong',1,1)
assert 'PGP (2026-28)' in t and 'Table 1: Minimum percentile requirements for shortlisting in various categories' in t
table=t.split('Table 1: Minimum percentile requirements for shortlisting in various categories',1)[1].split('VARC: Verbal',1)[0]
d=table_rows(table,['DA (D)','ST (T)','SC (C)','EWS (E)','OTHERS (OT)'],r'(\d+)\s+(\d+)\s+(\d+)')
policy('iims-pgp-historical','IIM Shillong','PGP','shillong',p,1,'Phase 1 preliminary screening (Table 1)','Historical CAT 2025 source lists sectional minima only. Overall percentile and normalized application rating are used in later composite scoring, not an overall minimum in this table. No CAT 2026 rule is inferred.',[row(l,*v,None) for l,v in d])
p,t=pdf('ranchi',1,1)
assert '2026-28' in t and 'CAT 2025' in t and 'just indicative' in t
d=table_rows(t.split('Table 1',1)[1].split('It should be noted',1)[0],['General','EWS','NC-OBC','SC','ST','PwD'],r'>0\s+(\d+(?:\.\d+)?)\s+>0\s+(\d+(?:\.\d+)?)\s+>0\s+(\d+(?:\.\d+)?)\s+>0\s+(\d+(?:\.\d+)?)')
policy('iimranchi-jap-historical','IIM Ranchi','MBA / MBA-BA / MBA-HRM (one common policy)','ranchi',p,1,'Indicative initial JAP shortlisting (Table 1)','Historical source explicitly calls these indicative. Positive scaled scores in all sections and total are required. The common JAP shortlist and subsequent institute merit list/profile/PI are separate. No CAT 2026 rule is inferred.',[row(l,*v) for l,v in d])
for k,programme,first,last in [('mumbai','MBA',2,3),('mumbai-os','MBA (Operations and Supply Chain Management)',3,3),('mumbai-sm','MBA (Sustainability Management)',2,2)]:
 p,t=pdf(k,first,last)
 assert 'CAT 2025' in t and 'Table 1: Minimum requirements of CAT percentiles for Stage I' in t,k
 d=table_rows(t.split('Table 1: Minimum requirements of CAT percentiles for Stage I',1)[1].split('Please note',1)[0],['OPEN','NC-OBC','EWS','SC','ST','PwD'],r'≥(\d+)\s+≥(\d+)\s+≥(\d+)\s+≥(\d+)')
 policy('iim'+k+'-historical','IIM Mumbai',programme,k,p,first,'Stage I minimum percentile requirements (Table 1)','Historical CAT 2025 policy only. Actual shortlisting cutoffs may have been higher, and degree eligibility, academic/work profile, PI and final composite are separate. No CAT 2026 rule is inferred.',[row(l,*v) for l,v in d])
p,c,tables=html_source('visakhapatnam')
h=['Category','Sec 1 (VARC)','Sec 2 (DILR)','Sec 3 (QA)','Overall']
matches=[t for t in tables if len(t)>1 and t[1]==h and t[0]==['Minimum Percentile Requirements for the first shortlist (CAT – 2025) *']]
assert len(matches)==1
data=matches[0][2:];assert [r[0] for r in data]==['General','EWS','NC-OBC','SC','ST','PwD']
policy('iimv-pgp-historical','IIM Visakhapatnam','PGP','visakhapatnam',p,None,'First shortlist minimum percentiles (Table 1)','CAT 2025 source required opt-in, later detailed application and subsequent academic, CAT, diversity, work profile and PI selection stages. No CAT 2026 rule is inferred.',[row(r[0],*map(int,r[1:])) for r in data])
p,c,tables=html_source('nagpur')
h=['Category','VARC','DILR','QA','Overall'];matches=[t for t in tables if t and t[0]==h];assert len(matches)==1
data=matches[0][1:];assert [r[0] for r in data]==['General','EWS','NC-OBC','SC','ST','DAP']
policy('iimnagpur-mba-historical','IIM Nagpur','MBA','nagpur',p,None,'Stage 1 CAT eligibility minimums','Historical CAT 2025 first-stage criteria only. Application and later profile/composite/PI stages remain separate. No CAT 2026 rule is inferred.',[row(r[0],*map(int,r[1:])) for r in data])
p,c,tables=html_source('jammu')
h=['Category','Gender','Verbal Ability & Reading Comprehension Percentile','Data Interpretation & Logical Reasoning Percentile','Quantitative Ability Percentile','Overall Percentile']
matches=[t for t in tables if t and t[0]==h];assert len(matches)==1
data=matches[0][1:];assert len(data)==18
rows=[]
for i in range(0,len(data),3):
 label=['General','EWS','NC-OBC','SC','ST','PwD'][i//3]
 assert [r[0] for r in data[i:i+3]]==[label,'','']
 assert [r[1] for r in data[i:i+3]]==['Male','Female','Transgender']
 rows.extend(row(label,*map(int,r[2:]),r[1]) for r in data[i:i+3])
policy('iimj-mba-historical','IIM Jammu','MBA','jammu',p,None,'PI shortlist listed percentiles (gender-specific table)','Historical CAT 2025 category and exact gender-column source scope. No gender or category is inferred by the checker. Institute may revise thresholds and uses CAT, PI and profile selection separately. No CAT 2026 rule is inferred.',rows)
p,t=pdf('sambalpur',2,2)
assert 'CAT 2025' in t and 'MBA 2026-28' in t
assert 'For male candidates having at least one year of relevant work experience, and for all the female candidates' in t and 'minimum overall percentile in the General Category will be reduced to 85' in t
data=table_rows(t.split('Table 1: Minimum percentiles applicable to CAT 2025',1)[1].split('# For male',1)[0],['General','EWS','NC-OBC','SC','ST','DAP'],r'(\d+)#?')
rows=[row(l,None,None,None,v[0],'Standard listed row' if l=='General' else None) for l,v in data]
rows.insert(1,row('General',None,None,None,85,'Female OR male with at least one year of relevant work experience'))
policy('iimsambalpur-mba-historical','IIM Sambalpur','MBA','sambalpur',p,2,'Stage 1 aggregate percentile (Table 1 and footnote)','Historical CAT 2025 overall-only table; General category exception is printed in the source footnote. Work-experience or gender eligibility is not inferred. Thresholds may change, and later application/PI/merit profile criteria apply. No CAT 2026 rule is inferred.',rows)
assert len(policies)==9 and sum(len(p['rows']) for p in policies)==66
args.output.write_text(json.dumps(dict(schemaVersion=1,reviewedOn='2026-12-27',exam='CAT 2025',academicCycle='2026-28',policies=policies),ensure_ascii=False,indent=2)+'\n')
print('Historical institutions',len({p['institution'] for p in policies}),'policies',len(policies),'rows',sum(len(p['rows']) for p in policies))
