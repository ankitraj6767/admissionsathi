"""Extract public observed rank aggregates from MCC 2026 final PG Round 2.

Only explicit current Round 2 quota/institute/course/allotted-category cells of
plain Fresh Allotted in 2nd Round or Upgraded rows are included. No Round 1
fields, candidate identifiers, applicant category, choice or secondary rank
are retained. Every source row and source rank is independently reconciled.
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

SOURCE='https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/11/202611202051238408.pdf'
INDEX='https://mcc.nic.in/document/final-allotment-result-for-pg-2026-round-2/'
HASH='e869568f6d3e823b17e24f5db3c15807300b35dd7000575156cf453165450fa9'
TITLE='NEET-PG Counselling Seats Allotment -2026 Round 2'
# Literal source table has serial, rank, roll, R1 quota/institute/course/remark,
# divider, R2 quota/institute/course/allotted category/candidate category/option/remark.
EDGES=[0,51.04,119.1,212.68,280.74,416.85,527.44,604.005,616.39,680.57,816.685,927.28,995.34,1063.395,1114.435,1191]
KEEP={0,1,8,9,10,11,14}
EXPECTED_HEADER=['SNo','Rank','Alloted Quota','Alloted Institute','Course','Alloted Category','Remarks']
EXPECTED_STATUS={
    'freshAllotted':10890,'upgraded':9618,'retainedExcluded':8585,'notAllottedExcluded':4292,
    'didNotOptForUpgradationExcluded':1790,'didNotFillFreshChoicesExcluded':1438,
    'freshAfmsSecondaryRankExcluded':167,'upgradedAfmsSecondaryRankExcluded':32,
    'allottedWithoutCurrentFieldsExcluded':12,
}
EXPECTED_QUOTAS={'All India':10513,'DNB Quota':6582,'Self-Financed Merit Seat':3106,
    'Delhi University Quota':86,'Non-Resident Indian':84,'IP University Quota':55,
    'Aligarh Muslim University':23,'Jain Minority Quota':23,'Banaras Hindu University':22,'Muslim Minority Quota':14}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def norm(words):
    return ' '.join(w[4] for w in sorted(words,key=lambda w:(round(w[1],1),w[0])))


def classify(remark):
    literal={
        'Fresh Allotted in 2nd Round':('freshAllotted',True),
        'Upgraded':('upgraded',True),'Retained':('retainedExcluded',True),
        'Not Allotted.':('notAllottedExcluded',False),
        'Did not opt for Upgradation.':('didNotOptForUpgradationExcluded',False),
        'Did not fill up fresh choices.':('didNotFillFreshChoicesExcluded',False),
        'Allotted':('allottedWithoutCurrentFieldsExcluded',False),
    }
    if remark in literal:
        return literal[remark]
    if re.fullmatch(r'Fresh Allotted in 2nd Round\( AFMS Rank : \d+ \)',remark):
        return 'freshAfmsSecondaryRankExcluded',True
    if re.fullmatch(r'Upgraded\( AFMS Rank : \d+ \)',remark):
        return 'upgradedAfmsSecondaryRankExcluded',True
    raise ValueError('Unreviewed Round 2 remark; no inference')


def extract(path):
    require(hashlib.sha256(path.read_bytes()).hexdigest()==HASH,'Unreviewed source digest')
    counts,quotas=Counter(),Counter()
    groups,pairs,page_counts={},[],[]
    headers=0
    with fitz.open(path) as pdf:
        require(len(pdf)==1709 and TITLE in ' '.join(pdf[0].get_text().split()),'Wrong source title or page count')
        for index,page in enumerate(pdf):
            if index==0:
                continue
            page_num=index+1
            matrix=page.rotation_matrix
            rects=[drawing['rect']*matrix for drawing in page.get_drawings()]
            bounds=sorted(set((round(r.y0,2),round(r.y1,2)) for r in rects
                if abs(r.x0)<.05 and abs(r.x1-EDGES[1])<.05 and r.y1>r.y0))
            require(bool(bounds),f'Page {page_num}: missing reviewed grid')
            starts=[y0 for y0,_ in bounds]
            cells=[[[] for _ in range(15)] for _ in bounds]
            for raw in page.get_text('words'):
                word=tuple(fitz.Rect(raw[:4])*matrix)+tuple(raw[4:])
                x,y=(word[0]+word[2])/2,(word[1]+word[3])/2
                row=bisect.bisect_right(starts,y)-1
                if row<0 or y>=bounds[row][1]:
                    continue
                col=bisect.bisect_right(EDGES,x)-1
                require(0<=col<15,f'Page {page_num}: word outside reviewed grid')
                if col in KEEP:
                    cells[row][col].append(word)
            count=0
            for cells_in_row in cells:
                values=[norm(cells_in_row[column]) for column in sorted(KEEP)]
                serial,rank,quota,institution,programme,category,remark=values
                if serial=='SNo':
                    require(values==EXPECTED_HEADER and page_num==2,f'Page {page_num}: wrong R2 header')
                    headers+=1
                    continue
                require(serial.isdigit() and rank.isdigit(),f'Page {page_num}: missing numeric source cells')
                n,r=int(serial),int(rank)
                require(n==len(pairs)+1 and r>(pairs[-1][1] if pairs else 0),f'Page {page_num}: serial/rank ordering mismatch')
                pairs.append((n,r))
                count+=1
                status,should_have_fields=classify(remark)
                present=[bool(value and value not in ('-','--')) for value in (quota,institution,programme,category)]
                require(all(present) if should_have_fields else not any(present),f'Page {page_num}: inconsistent R2 fields/status')
                counts[status]+=1
                if status not in ('freshAllotted','upgraded'):
                    continue
                require(quota in EXPECTED_QUOTAS,f'Page {page_num}: unreviewed included quota')
                quotas[quota]+=1
                key=(quota,institution,programme,category)
                if key not in groups:
                    groups[key]=dict(firstRank=r,lastRank=r,firstPage=page_num,lastPage=page_num,
                        freshAllotmentCount=0,upgradedCount=0)
                group=groups[key]
                group['lastRank']=r
                group['lastPage']=page_num
                group['freshAllotmentCount' if status=='freshAllotted' else 'upgradedCount']+=1
            page_counts.append(count)
    require(headers==1 and len(pairs)==36824 and dict(counts)==EXPECTED_STATUS,'Reviewed status counts changed')
    require(dict(quotas)==EXPECTED_QUOTAS and len(groups)==13567,'Reviewed aggregate dimensions changed')
    # Independent Poppler layout is transient only. Capture serial/rank pairs
    # from the first two columns; do not extract or persist RollNo.
    layout=subprocess.run(['pdftotext','-layout',str(path),'-'],check=True,stdout=subprocess.PIPE,text=True).stdout
    independent=[]
    for page in layout.split('\f')[1:]:
        for line in page.splitlines():
            match=re.match(r'^\s*(\d+)\s+(\d+)\s+\d+\s+',line)
            if match and match.start(1)<=5 and match.start(2)<=15:
                independent.append((int(match.group(1)),int(match.group(2))))
    require(independent==pairs,'Independent Poppler serial/rank reconciliation failed')
    keys=['quota','institution','programme','allottedCategory']
    names=['quotas','institutionLabels','programmeLabels','allottedCategories']
    rows=[dict(zip(keys,key),**value) for key,value in sorted(groups.items())]
    fields=['firstRank','lastRank','firstPage','lastPage','freshAllotmentCount','upgradedCount']
    values={name:sorted({row[key] for row in rows}) for key,name in zip(keys,names)}
    indexes={key:{value:i for i,value in enumerate(values[name])} for key,name in zip(keys,names)}
    data=dict(schemaVersion=1,reviewedOn='2026-12-28',exam='NEET PG 2026',
        round='MCC final Round 2',scope='Plain fresh allotments and upgraded allotments only',
        sourceUrl=SOURCE,sourceIndex=INDEX,sourceSha256=HASH,sourcePages=1709,sourceRecordCount=36824,
        statuses=dict(counts),dataPageRecordCounts=page_counts,
        **values,rowFields=[key+'Index' for key in keys]+fields,
        rows=[[indexes[key][row[key]] for key in keys]+[row[field] for field in fields] for row in rows])
    require(sum(row[8]+row[9] for row in data['rows'])==20508,'Aggregate inclusion count mismatch')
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


if __name__=='__main__':
    main()
