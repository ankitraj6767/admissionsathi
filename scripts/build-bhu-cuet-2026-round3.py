"""Rebuild aggregate facts from two downloaded official portal HTML snapshots and linked CSV.
Usage: python scripts/build-bhu-cuet-2026-round3.py portal1.html portal2.html round3.csv output-directory
Requires lxml. No candidate data or network access.
"""
import csv, hashlib, json, re, sys
from collections import Counter
from decimal import Decimal
from pathlib import Path
from lxml import html

PORTAL = 'https://admission.bhu.ac.in/en/cutoff/UG/2026'
CSV = 'https://storage.bhu.ac.in/strapi-media/uploads/UG_Cutoff_Round3_aca2518011.csv'
CSV_SHA = '13e51f7749c0a9b7896a7ba87152228e6fb9523ede5f2704408eeff4bb16feff'
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def parse(p):
    candidates=[]
    for script in html.parse(str(p)).xpath('//script'):
        t=script.text or ''
        if not t.startswith('self.__next_f.push('): continue
        flight=json.loads(t[len('self.__next_f.push('):-1])
        if len(flight)<2 or not isinstance(flight[1],str): continue
        for line in flight[1].splitlines():
            if '"cutoffData":[' not in line: continue
            payload=json.loads(line.split(':',1)[1])
            candidates.append(payload[3])
    assert len(candidates)==1
    return candidates[0]
def main():
    p1,p2,csvfile,out=map(Path,sys.argv[1:])
    a,b=parse(p1),parse(p2)
    assert a['degree']==b['degree']=='UG' and a['year']==b['year']=='2026' and a['error'] is None and b['error'] is None
    assert a['cutoffData']==b['cutoffData'] and a['rounds']==b['rounds']
    rows=a['cutoffData']
    assert len(rows)==18586
    assert len({tuple(r[k] for k in ('round','program_name','ou_name','seat_category')) for r in rows})==len(rows)
    assert all(Decimal(r['rawMinScore'])==Decimal(str(r['min_score'])) for r in rows)
    source=[r for r in a['rounds'] if r['round']=='Regular Round-3']
    assert len(source)==1 and source[0]['file']['url']==CSV
    assert digest(csvfile)==CSV_SHA
    with csvfile.open(newline='',encoding='utf-8') as f:
        reader=csv.DictReader(f)
        assert reader.fieldnames==['ou_name','program_name','seat_category','min_score']
        c=list(reader)
    assert len(c)==3520
    portal=[(r['ou_name'],r['program_name'],r['seat_category'],r['rawMinScore']) for r in rows if r['round']=='Regular Round-3']
    source=[(i+2,tuple(r[k] for k in ('ou_name','program_name','seat_category','min_score'))) for i,r in enumerate(c)]
    assert source[-1]==(3521,('','          ','',''))
    assert len([1 for i,r in source if not r[2]])==1
    supported=[(i,r) for i,r in source if r[2] not in ('ward','')]
    # Only a single literal leading ASCII space in the programme field may differ.
    discrepancies=[i for (i,r),p in zip(supported,portal) if r!=p]
    assert len(discrepancies)==215
    assert len(supported)==len(portal)==3424
    assert all(r==p or (r[0],r[1][1:],r[2],r[3])==p and r[1].startswith(' ') and not r[1].startswith('  ') for (_,r),p in zip(supported,portal))
    supported=[(i,p) for (i,_),p in zip(supported,portal)]
    assert len([1 for i,r in source if r[2]=='ward'])==95
    assert len({r[:3] for _,r in supported})==3424
    assert all(re.fullmatch(r'\d+(?:\.\d{1,7})?',r[3]) and Decimal(r[3])>0 for _,r in supported)
    units=list(dict.fromkeys(r[0] for _,r in supported))
    programmes=list(dict.fromkeys(r[1] for _,r in supported))
    cats=list(dict.fromkeys(r[2] for _,r in supported))
    facts=[[i,units.index(r[0]),programmes.index(r[1]),cats.index(r[2]),r[3]] for i,r in supported]
    manifest={'portal':PORTAL,'csv':CSV,'csvSha256':CSV_SHA,'portalSnapshots':[digest(p1),digest(p2)],'round':'Regular Round-3','roundCounts':[[r['round'],sum(x['round']==r['round'] for x in rows)] for r in a['rounds']],'note':next(r['note'] for r in a['rounds'] if r['round']=='Regular Round-3'),'csvRows':3520,'withheldWard':95,'nonDataRecord':3521,'csvLeadingSpaceRows':discrepancies,'units':units,'programmes':programmes,'categories':cats,'rows':facts}
    out.mkdir(parents=True,exist_ok=True)
    path=out/'bhu-cuet-2026-round3.json'
    path.write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(len(facts),len(units),len(programmes),Counter(r[2] for _,r in supported),path.stat().st_size,digest(path))
if __name__=='__main__': main()
