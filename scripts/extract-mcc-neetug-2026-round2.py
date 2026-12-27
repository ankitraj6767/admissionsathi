"""Extract current-round observed rank aggregates from MCC UG 2026 final Round 2.

The reviewed grid, source digest, all-row rank sequence and literal status
counts are pinned. Raw ranks are transient only, never exported as a list.
Only explicit current-round fresh/upgraded fields in ordinary scopes enter
exact quota/institution/programme/allotted-category aggregates.
"""
import argparse
import bisect
import hashlib
import json
import re
import subprocess
from collections import Counter
from pathlib import Path
import fitz

SOURCE='https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/09/20260912351980769.pdf'
INDEX='https://mcc.nic.in/document/final-result-ug-round-2-counselling-2026-dated-12-09-2026/'
HASH='a9fdcde1ca6497f50c56d78601a19709aaf005b53ceec4d930279aa1de97eece'
TITLE='NEET-UG Counselling Seats Allotment -2026 Round 2'
PAGES=2666
EDGES=[0,46.41,99.45,212.16,298.35,358.02,417.69,550.285,636.47,689.51,735.92,782.33,842]
KEEP={0,5,6,7,8,11}
HEADER=('Rank','Allotted Quota','Allotted Institute','Course','Alloted Category','Remarks')
EXPECTED_STATUS={'freshAllotted': 8698, 'upgraded': 4572, 'retainedExcluded': 7675, 'notAllottedExcluded': 2903, 'didNotOptForUpgradationExcluded': 8802, 'didNotFillFreshChoicesExcluded': 3936, 'freshNriPriorityExcluded': 125, 'upgradedNriPriorityExcluded': 36, 'freshCwRankExcluded': 5, 'allottedWithoutCurrentFieldsExcluded': 9}
EXPECTED_QUOTAS={'All India': 7250, 'Self-Financed Merit Seat': 4876, 'Open Seat Quota': 532, 'B.Sc Nursing All India': 220, 'Employees State Insurance Scheme(ESI)': 170, 'B.Sc Nursing Delhi NCR': 84, 'Employees State Insurance Scheme Nursing Quota (ESI- IP Quota Nursing)': 34, 'Muslim Minority Quota': 31, 'IP University Quota': 24, 'Delhi University Quota': 21, 'Jain Minority Quota': 13, 'Aligarh Muslim University (AMU) Quota': 4, 'Muslim Quota': 5, 'Muslim Women Quota': 2, 'Muslim OBC Quota': 2, '(AMU) Self finance All India': 1, '(AMU)Self finance internal': 1}
EXPECTED_GROUPS=2694
EXPECTED_RECORDS=36761

def require(condition,message):
    if not condition: raise ValueError(message)

def norm(words):
    return ' '.join(w[4] for w in sorted(words,key=lambda w:(round(w[1],1),w[0])))

def parse_page(page):
    require(page.rotation==90 and abs(page.rect.width-842)<.1 and abs(page.rect.height-595)<.1,'Unexpected page geometry')
    matrix=page.rotation_matrix
    rects=[drawing['rect']*matrix for drawing in page.get_drawings()]
    bounds=sorted(set((round(r.y0,2),round(r.y1,2)) for r in rects
        if abs(r.x0)<.05 and abs(r.x1-EDGES[1])<.05 and r.y1>r.y0))
    require(bool(bounds),'Missing reviewed grid')
    # Check all exact twelve column rectangle edges on every row
    row_grid={}
    def edge_index(value):
        nearest=bisect.bisect_left(EDGES,value-.05)
        return nearest if nearest<len(EDGES) and abs(EDGES[nearest]-value)<.05 else None
    for rect in rects:
        key=(round(rect.y0,2),round(rect.y1,2))
        if key not in row_grid: row_grid[key]=set()
        x0=edge_index(rect.x0)
        x1=edge_index(rect.x1)
        if x0 is not None and x1 is not None and abs(EDGES[x0]-rect.x0)<.05 and abs(EDGES[x1]-rect.x1)<.05 and x1==x0+1:
            row_grid[key].add(x0)
    require(all(row_grid.get(row)==set(range(12)) for row in bounds),'Unexpected row grid columns')
    starts=[y0 for y0,_ in bounds]
    cells=[[[] for _ in range(12)] for _ in bounds]
    for raw in page.get_text('words'):
        word=tuple(fitz.Rect(raw[:4])*matrix)+tuple(raw[4:])
        x,y=(word[0]+word[2])/2,(word[1]+word[3])/2
        row=bisect.bisect_right(starts,y)-1
        if row<0 or y>=bounds[row][1]:continue
        col=bisect.bisect_right(EDGES,x)-1
        require(0<=col<12,'Word outside reviewed grid')
        if col in KEEP: cells[row][col].append(word)
    return [tuple(norm(row[col]) for col in sorted(KEEP)) for row in cells]

def classify(remark,quota):
    literal={
        'Fresh Allotted in 2nd Round':('freshAllotted',True),
        'Upgraded':('upgraded',True),
        'Retained':('retainedExcluded',True),
        'Not Allotted.':('notAllottedExcluded',False),
        'Did not opt for Upgradation.':('didNotOptForUpgradationExcluded',False),
        'Did not fill up fresh choices.':('didNotFillFreshChoicesExcluded',False),
        'Allotted':('allottedWithoutCurrentFieldsExcluded',False),
    }
    if remark in literal:
        status,present=literal[remark]
        if status in ('freshAllotted','upgraded'):
            require(quota in EXPECTED_QUOTAS,'Unreviewed plain ordinary quota')
        return status,present
    if re.fullmatch(r'Fresh Allotted in 2nd Round\( NRI Priority : \d+ \)',remark):return 'freshNriPriorityExcluded',True
    if re.fullmatch(r'Upgraded\( NRI Priority : \d+ \)',remark):return 'upgradedNriPriorityExcluded',True
    if re.fullmatch(r'Fresh Allotted in 2nd Round\( CW Rank : \d+ \)',remark):return 'freshCwRankExcluded',True
    raise ValueError('Unreviewed status; no inference')

def extract(path):
    require(hashlib.sha256(path.read_bytes()).hexdigest()==HASH,'Unreviewed source digest')
    counts,quotas=Counter(),Counter()
    groups={}
    rank_digest=hashlib.sha256(); page_counts=[]; records=0;last_rank=0;headers=0
    with fitz.open(path) as pdf:
        require(len(pdf)==PAGES and TITLE in ' '.join(pdf[0].get_text().split()),'Wrong source title or pages')
        for index,page in enumerate(pdf):
            if index<2:continue
            page_num=index+1
            count=0
            for rank,quota,institution,programme,category,remark in parse_page(page):
                if rank=='Rank':
                    require((rank,quota,institution,programme,category,remark)==HEADER and page_num==3,'Unexpected header')
                    headers+=1;continue
                require(rank.isascii() and rank.isdigit(),'Missing numeric rank')
                r=int(rank)
                require(r>last_rank,'Rank repeated or out of source order')
                last_rank=r;records+=1;count+=1
                rank_digest.update(f'{page_num}:{r}\n'.encode('ascii'))
                status,should_have_fields=classify(remark,quota)
                present=[bool(v and v not in ('-','--')) for v in (quota,institution,programme,category)]
                require(all(present) if should_have_fields else not any(present),'Inconsistent current-round status fields')
                counts[status]+=1
                if status not in ('freshAllotted','upgraded'):continue
                require(quota in EXPECTED_QUOTAS,'Unreviewed included quota')
                quotas[quota]+=1
                key=(quota,institution,programme,category)
                if key not in groups:
                    groups[key]=dict(firstRank=r,lastRank=r,firstPage=page_num,lastPage=page_num,freshAllotmentCount=0,upgradedCount=0)
                group=groups[key]
                group['lastRank']=r;group['lastPage']=page_num
                group['freshAllotmentCount' if status=='freshAllotted' else 'upgradedCount']+=1
            page_counts.append(count)
    require(headers==1 and records==EXPECTED_RECORDS and dict(counts)==EXPECTED_STATUS,'Source status coverage changed')
    require(dict(quotas)==EXPECTED_QUOTAS and len(groups)==EXPECTED_GROUPS,'Reviewed aggregate dimensions changed')
    # Independent Poppler layout: extract only first-column numeric rank; do not
    # preserve any source rows or even a raw rank list. Compare count+page-bound
    # sequence hash from a distinct text engine.
    poppler_digest=hashlib.sha256(); independent_counts=[]
    process=subprocess.Popen(['pdftotext','-f','3','-layout',str(path),'-'],stdout=subprocess.PIPE,text=True)
    page_num=3;count=0
    assert process.stdout is not None
    for line in process.stdout:
        for i,part in enumerate(line.split('\f')):
            if i:
                independent_counts.append(count);count=0;page_num+=1
            m=re.match(r'^ {0,5}(\d+)\s+\S',part)
            if not m:continue
            poppler_digest.update(f'{page_num}:{int(m.group(1))}\n'.encode('ascii'));count+=1
    require(process.wait()==0,'Independent Poppler extraction failed')
    require(independent_counts==page_counts and poppler_digest.digest()==rank_digest.digest(),'Independent rank sequence reconciliation failed')
    keys=['quota','institution','programme','allottedCategory']
    names=['quotas','institutionLabels','programmeLabels','allottedCategories']
    rows=[dict(zip(keys,key),**value) for key,value in sorted(groups.items())]
    fields=['firstRank','lastRank','firstPage','lastPage','freshAllotmentCount','upgradedCount']
    values={name:sorted({row[key] for row in rows}) for key,name in zip(keys,names)}
    indexes={key:{value:i for i,value in enumerate(values[name])} for key,name in zip(keys,names)}
    data=dict(schemaVersion=1,reviewedOn='2026-12-28',exam='NEET UG 2026',round='MCC final Round 2',
        scope='Plain fresh and upgraded allotments in reviewed ordinary scopes only',
        sourceUrl=SOURCE,sourceIndex=INDEX,sourceSha256=HASH,sourcePages=PAGES,sourceRecordCount=records,
        statuses=dict(counts),dataPageRecordCounts=page_counts,**values,rowFields=[key+'Index' for key in keys]+fields,
        rows=[[indexes[key][row[key]] for key in keys]+[row[field] for field in fields] for row in rows])
    require(sum(row[8]+row[9] for row in data['rows'])==counts['freshAllotted']+counts['upgraded'],'Aggregate inclusion count mismatch')
    return data

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--pdf',required=True,type=Path)
    parser.add_argument('--output',required=True,type=Path)
    args=parser.parse_args()
    data=extract(args.pdf)
    args.output.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    print('Source row count:',data['sourceRecordCount'],'aggregate groups:',len(data['rows']),
        'status tally:',data['statuses'],'institution labels:',len(data['institutionLabels']),
        'programme labels:',len(data['programmeLabels']),'allotted categories:',len(data['allottedCategories']))

if __name__=='__main__': main()
