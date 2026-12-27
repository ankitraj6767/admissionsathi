import {expect,it} from 'vitest';
import data from '../../../data/verified/mcc-neetug-2026-round2-ranks.json';
import {MCC_UG_R2_COUNTS,MCC_UG_R2_STATUS,parseMccUgR2Filters,queryMccUgR2Rows,mccUgR2Href} from '@/lib/mcc-neetug-round2-ranks';

it('reconciles every source row into literal included or excluded statuses and complete compact aggregate fields',()=>{
    expect(data.exam).toBe('NEET UG 2026');
    expect(data.round).toBe('MCC final Round 2');
    expect(data.sourceSha256).toBe('a9fdcde1ca6497f50c56d78601a19709aaf005b53ceec4d930279aa1de97eece');
    expect(MCC_UG_R2_STATUS).toEqual({"freshAllotted": 8698, "upgraded": 4572, "retainedExcluded": 7675, "notAllottedExcluded": 2903, "didNotOptForUpgradationExcluded": 8802, "didNotFillFreshChoicesExcluded": 3936, "freshNriPriorityExcluded": 125, "upgradedNriPriorityExcluded": 36, "freshCwRankExcluded": 5, "allottedWithoutCurrentFieldsExcluded": 9});
    expect(Object.values(MCC_UG_R2_STATUS).reduce((sum,value)=>sum+value,0)).toBe(36761);
    expect(data.dataPageRecordCounts).toHaveLength(2664);
    expect(data.dataPageRecordCounts.reduce((sum,value)=>sum+value,0)).toBe(36761);
    expect(MCC_UG_R2_COUNTS).toEqual({sourcePages:2666,sourceRecords:36761,allotments:13270,groups:2694,institutionLabels:data.institutionLabels.length,programmeLabels:data.programmeLabels.length});
    expect(data.rowFields).toEqual(['quotaIndex','institutionIndex','programmeIndex','allottedCategoryIndex','firstRank','lastRank','firstPage','lastPage','freshAllotmentCount','upgradedCount']);
    expect(Object.keys(data).sort()).toEqual(['schemaVersion','reviewedOn','exam','round','scope','sourceUrl','sourceIndex','sourceSha256','sourcePages','sourceRecordCount','statuses','dataPageRecordCounts','quotas','institutionLabels','programmeLabels','allottedCategories','rowFields','rows'].sort());
    const dictionaries=[data.quotas,data.institutionLabels,data.programmeLabels,data.allottedCategories];
    const keys=new Set<string>();
    let fresh=0,upgraded=0,valid=true;
    const quotas=new Map<string,number>();
    for(const row of data.rows){
        const key=JSON.stringify(row.slice(0,4));
        if(row.length!==10||!row.every(Number.isSafeInteger)||keys.has(key)||
            row.slice(0,4).some((n,i)=>n<0||n>=dictionaries[i].length)||
            row[4]<1||row[5]<row[4]||row[6]<3||row[7]<row[6]||row[7]>2666||
            row[8]<0||row[9]<0||row[8]+row[9]<1||row[8]+row[9]>row[5]-row[4]+1||
            (row[8]+row[9]===1&&(row[4]!==row[5]||row[6]!==row[7])))valid=false;
        keys.add(key);fresh+=row[8];upgraded+=row[9];
        const quota=data.quotas[row[0]];
        quotas.set(quota,(quotas.get(quota)??0)+row[8]+row[9]);
    }
    expect(valid).toBe(true);
    expect(data.quotas.every(label=>!/(?:CW|Non-Resident Indian|AFMS)/i.test(label))).toBe(true);
    expect(fresh).toBe(8698);expect(upgraded).toBe(4572);
    expect(Object.fromEntries(quotas)).toEqual({"All India": 7250, "Self-Financed Merit Seat": 4876, "Open Seat Quota": 532, "B.Sc Nursing All India": 220, "Employees State Insurance Scheme(ESI)": 170, "B.Sc Nursing Delhi NCR": 84, "Employees State Insurance Scheme Nursing Quota (ESI- IP Quota Nursing)": 34, "Muslim Minority Quota": 31, "IP University Quota": 24, "Delhi University Quota": 21, "Jain Minority Quota": 13, "Aligarh Muslim University (AMU) Quota": 4, "Muslim Quota": 5, "Muslim Women Quota": 2, "Muslim OBC Quota": 2, "(AMU) Self finance All India": 1, "(AMU)Self finance internal": 1});
});

it('keeps bounded groups, exact filters, stable pagination and no candidate fields',()=>{
    const all=queryMccUgR2Rows(parseMccUgR2Filters({}));
    expect(all.total).toBe(2694);
    expect(all.rows).toHaveLength(24);
    const r=all.rows[0];
    const f=parseMccUgR2Filters({quota:r.quota,programme:r.programme,category:r.allottedCategory,q:r.institution.slice(0,70)});
    const narrow=queryMccUgR2Rows(f);
    expect(narrow.rows.length).toBeGreaterThan(0);
    expect(narrow.rows.every(row=>row.quota===r.quota&&row.programme===r.programme&&row.allottedCategory===r.allottedCategory)).toBe(true);
    expect(Object.keys(r).sort()).toEqual(['quota','institution','programme','allottedCategory','firstRank','lastRank','firstPage','lastPage','freshAllotmentCount','upgradedCount','allotmentCount'].sort());
    expect(mccUgR2Href(f,2)).toContain('/neet-ug-mcc-round2-historical-ranks?');
    expect(mccUgR2Href(f,2)).toContain('page=2');
    for(const query of [{quota:[r.quota,r.quota]},{programme:'not-real'},{category:'not-real'},{q:'x'.repeat(81)},{q:'\nAIIMS'},{q:['AIIMS','AIIMS']},{institution:'unknown'},{page:'0'}]){
        const invalid=parseMccUgR2Filters(query);
        expect(invalid.invalid).toBe(true);expect(()=>queryMccUgR2Rows(invalid)).toThrow();
    }
});
