import {expect,it} from 'vitest';
import data from '../../../data/verified/mcc-neetpg-2026-round2-ranks.json';
import {MCC_PG_R2_COUNTS,MCC_PG_R2_STATUS,parseMccPgR2Filters,queryMccPgR2Rows,mccPgR2Href} from '@/lib/mcc-neetpg-round2-ranks';

it('reconciles every source row into literal included or excluded statuses and complete compact aggregate fields',()=>{
    expect(data.exam).toBe('NEET PG 2026');
    expect(data.round).toBe('MCC final Round 2');
    expect(data.sourceSha256).toBe('e869568f6d3e823b17e24f5db3c15807300b35dd7000575156cf453165450fa9');
    expect(MCC_PG_R2_STATUS).toEqual({freshAllotted:10890,upgraded:9618,retainedExcluded:8585,notAllottedExcluded:4292,didNotOptForUpgradationExcluded:1790,didNotFillFreshChoicesExcluded:1438,freshAfmsSecondaryRankExcluded:167,upgradedAfmsSecondaryRankExcluded:32,allottedWithoutCurrentFieldsExcluded:12});
    expect(Object.values(MCC_PG_R2_STATUS).reduce((sum,value)=>sum+value,0)).toBe(36824);
    expect(data.dataPageRecordCounts).toHaveLength(1708);
    expect(data.dataPageRecordCounts.reduce((sum,value)=>sum+value,0)).toBe(36824);
    expect(MCC_PG_R2_COUNTS).toEqual({sourcePages:1709,sourceRecords:36824,allotments:20508,groups:13567,institutionLabels:data.institutionLabels.length,programmeLabels:data.programmeLabels.length});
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
            row[4]<1||row[5]<row[4]||row[6]<2||row[7]<row[6]||row[7]>1709||
            row[8]<0||row[9]<0||row[8]+row[9]<1||row[8]+row[9]>row[5]-row[4]+1||
            (row[8]+row[9]===1&&(row[4]!==row[5]||row[6]!==row[7])))valid=false;
        keys.add(key);fresh+=row[8];upgraded+=row[9];
        const quota=data.quotas[row[0]];
        quotas.set(quota,(quotas.get(quota)??0)+row[8]+row[9]);
    }
    expect(valid).toBe(true);
    expect(fresh).toBe(10890);expect(upgraded).toBe(9618);
    expect(Object.fromEntries(quotas)).toEqual({'All India':10513,'DNB Quota':6582,'Self-Financed Merit Seat':3106,'Delhi University Quota':86,'Non-Resident Indian':84,'IP University Quota':55,'Aligarh Muslim University':23,'Jain Minority Quota':23,'Banaras Hindu University':22,'Muslim Minority Quota':14});
});

it('keeps bounded groups, exact filters, stable pagination and no candidate fields',()=>{
    const all=queryMccPgR2Rows(parseMccPgR2Filters({}));
    expect(all.total).toBe(13567);
    expect(all.rows).toHaveLength(24);
    const r=all.rows[0];
    const f=parseMccPgR2Filters({quota:r.quota,programme:r.programme,category:r.allottedCategory,q:r.institution.slice(0,70)});
    const narrow=queryMccPgR2Rows(f);
    expect(narrow.rows.length).toBeGreaterThan(0);
    expect(narrow.rows.every(row=>row.quota===r.quota&&row.programme===r.programme&&row.allottedCategory===r.allottedCategory)).toBe(true);
    expect(Object.keys(r).sort()).toEqual(['quota','institution','programme','allottedCategory','firstRank','lastRank','firstPage','lastPage','freshAllotmentCount','upgradedCount','allotmentCount'].sort());
    expect(mccPgR2Href(f,2)).toContain('/neet-pg-mcc-round2-historical-ranks?');
    expect(mccPgR2Href(f,2)).toContain('page=2');
    for(const query of [{quota:[r.quota,r.quota]},{programme:'not-real'},{category:'not-real'},{q:'x'.repeat(81)},{page:'0'}]){
        const invalid=parseMccPgR2Filters(query);
        expect(invalid.invalid).toBe(true);expect(()=>queryMccPgR2Rows(invalid)).toThrow();
    }
});
