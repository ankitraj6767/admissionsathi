"""Aggregate-only BHU arts archive; two official portal HTML snapshots, three direct CSV files.
Usage: python scripts/build-bhu-cuet-2026-arts.py portal1.html portal2.html arts1.csv arts2.csv artsmopup.csv output-directory
"""
import csv, hashlib, json, re, sys
from decimal import Decimal
from pathlib import Path
from lxml import html

PORTAL='https://admission.bhu.ac.in/en/cutoff/UG/2026'
SPECS=[
 ('BFA - BPA Round 1','https://storage.bhu.ac.in/strapi-media/uploads/BPA_BFA_Cuttoffround1_bcf90a0b50.csv','faceab58c15d67aa2e968ea204dd0dc06e1a309b06160538cc01d63228bdffdf',201,198,3),
 ('BFA - BPA Round 2','https://storage.bhu.ac.in/strapi-media/uploads/bpabfa_round_2_3077572ed1.csv','d6ffb5797411a0ab1a13b8b734c5bdaab2b3a449390da690793545761f79aacc',192,189,3),
 ('BPA-BFA MOP-UP Round 1 ','https://storage.bhu.ac.in/strapi-media/uploads/bpabfa_cutoffs1_64c8fcac46.csv','68b18057da59580ec19d523be166e74ccd74441548e7ad4e5c870e790fb7d77c',23,23,0),
]
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def parse(p):
    candidates=[]
    for script in html.parse(str(p)).xpath('//script'):
        t=script.text or ''
        if not t.startswith('self.__next_f.push('): continue
        flight=json.loads(t[len('self.__next_f.push('):-1])
        if len(flight)<2 or not isinstance(flight[1],str): continue
        for line in flight[1].splitlines():
            if '"cutoffData":[' in line: candidates.append(json.loads(line.split(':',1)[1])[3])
    assert len(candidates)==1
    return candidates[0]
def main():
    p1,p2,*csvfiles,out=map(Path,sys.argv[1:]); assert len(csvfiles)==3
    a,b=parse(p1),parse(p2)
    assert a['degree']==b['degree']=='UG' and a['year']==b['year']=='2026' and a['error'] is None and b['error'] is None
    assert a['cutoffData']==b['cutoffData'] and a['rounds']==b['rounds']
    rows=a['cutoffData']; assert len(rows)==18586
    assert len({tuple(r[k] for k in ('round','program_name','ou_name','seat_category')) for r in rows})==len(rows)
    assert all(Decimal(r['rawMinScore'])==Decimal(str(r['min_score'])) for r in rows)
    groups=[]
    for (label,url,sha,csvn,n,ward),path in zip(SPECS,csvfiles):
        meta=[r for r in a['rounds'] if r['round']==label]; assert len(meta)==1 and meta[0]['file']['url']==url
        assert digest(path)==sha
        with path.open(newline='',encoding='utf-8') as f:
            reader=csv.DictReader(f);assert reader.fieldnames==['ou_name','program_name','seat_category','min_score'];c=list(reader)
        assert len(c)==csvn
        portal=[(r['ou_name'],r['program_name'],r['seat_category'],r['rawMinScore']) for r in rows if r['round']==label]
        source=[(i+2,tuple(r[k] for k in ('ou_name','program_name','seat_category','min_score'))) for i,r in enumerate(c)]
        supported=[(i,r) for i,r in source if r[2]!='ward']; excluded=[i for i,r in source if r[2]=='ward']
        assert [r for _,r in supported]==portal and len(supported)==n and len(excluded)==ward
        assert len({r[:3] for _,r in supported})==n
        assert all(re.fullmatch(r'\d+(?:\.\d{1,7})?',r[3]) and Decimal(r[3])>0 for _,r in supported)
        units=list(dict.fromkeys(r[0] for _,r in supported)); programmes=list(dict.fromkeys(r[1] for _,r in supported)); cats=list(dict.fromkeys(r[2] for _,r in supported))
        facts=[[i,units.index(r[0]),programmes.index(r[1]),cats.index(r[2]),r[3]] for i,r in supported]
        groups.append({'round':label,'csv':url,'csvSha256':sha,'note':meta[0]['note'],'csvRows':csvn,'withheldWardRows':excluded,'units':units,'programmes':programmes,'categories':cats,'rows':facts})
    manifest={'portal':PORTAL,'portalSnapshots':[digest(p1),digest(p2)],'roundCounts':[[r['round'],sum(x['round']==r['round'] for x in rows)] for r in a['rounds']],'groups':groups}
    out.mkdir(parents=True,exist_ok=True);path=out/'bhu-cuet-2026-arts.json';path.write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print([(g['round'],len(g['rows']),len(g['units']),len(g['programmes'])) for g in groups],path.stat().st_size,digest(path))
if __name__=='__main__': main()
