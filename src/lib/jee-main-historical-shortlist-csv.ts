import type {JeeFilters,JeeMainRankRow} from './jee-main-round5-ranks';
import {josaaRankListForSeatType,positiveRank,validateJosaaRankScope} from './source-native-rank-scope';

const SOURCE='https://josaa.admissions.nic.in/Applicant/seatallotmentresult/currentorcr.aspx';
const FILENAME='admission-sathi-jee-main-2026-round5-historical-shortlist.csv';
const MAX_ROWS=24,MAX_BYTES=64*1024;
const unsafeControls=/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u;
type ComparisonStatus='at-or-better'|'beyond'|'not-comparable'|null;
export type JeeHistoricalExportRow={row:JeeMainRankRow;status:ComparisonStatus};
type ExportInput={items:JeeHistoricalExportRow[];filters:JeeFilters;sourceUrl:string;sourceTotal:number;confirmed:boolean};

function sourceText(value:unknown):value is string{
    return typeof value==='string'&&value.trim().length>0&&value.length<=220&&!unsafeControls.test(value);
}

/** Neutralize formula-looking text, including Unicode compatibility forms.
 * Keep exact visible text and RFC-style quoting; rejected source controls
 * never reach the CSV builder. */
export function jeeHistoricalCsvCell(value:string|number):string{
    const raw=String(value);
    const prefix=raw.normalize('NFKC').replace(/^[\s\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]+/u,'');
    const safe=typeof value==='string'&&/^[=+\-@\u2212]/u.test(prefix)?"'"+raw:raw;
    return '"'+safe.replace(/"/g,'""')+'"';
}

/** Only a unique, complete confirmed official source pool is exported.
 * The input deliberately has NO personal score/rank field; only two
 * categorical threshold results, source coordinates and allowed public
 * source columns are serialized. No URLs supplied by the browser are used. */
export function buildJeeHistoricalShortlistCsv({items,filters,sourceUrl,sourceTotal,confirmed}:ExportInput):string|null{
    if(confirmed!==true||filters.invalid||sourceUrl!==SOURCE||!Number.isSafeInteger(sourceTotal)||
        sourceTotal<1||sourceTotal>MAX_ROWS||items.length!==sourceTotal)return null;
    const expected=josaaRankListForSeatType(filters.seatType);
    const scopeDecision=validateJosaaRankScope({
        year:2026,round:5,programme:filters.programme,quota:filters.quota,seatType:filters.seatType,genderPool:filters.genderPool,
        institute:filters.institute,rankList:expected??'',confirmedPool:true,
    },{
        programmes:items.map(item=>item.row.programme),institutes:items.map(item=>item.row.institute),
        quotas:items.map(item=>item.row.quota),seatTypes:items.map(item=>item.row.seatType),genderPools:items.map(item=>item.row.genderPool),
    });
    if(!scopeDecision.valid||!expected)return null;
    const institutions=new Set<string>(),coordinates=new Set<string>();
    const matrix:(string|number)[][]=[[
        'Historical source year','Historical round','Official institution type','Institution','Programme','Quota','Seat type','Seat pool',
        'Exact rank list','Official opening rank','Official closing rank','Historical comparison (not admission outcome)','Official source URL',
        'Issuer table row','Issuer table row count','Interpretation',
    ]];
    for(const {row,status} of items){
        if(!['NIT','IIIT','GFTI'].includes(row.scope)||!sourceText(row.institute)||!sourceText(row.programme)||
            row.programme!==filters.programme||row.quota!==filters.quota||row.seatType!==filters.seatType||row.genderPool!==filters.genderPool||
            (filters.scope&&row.scope!==filters.scope)||(filters.institute&&row.institute!==filters.institute)||
            row.openingRankList!==expected||row.closingRankList!==expected||
            !Number.isSafeInteger(row.sourceTableRow)||!Number.isSafeInteger(row.sourceTableRowCount)||row.sourceTableRow<1||row.sourceTableRow>row.sourceTableRowCount||
            !/^[a-f0-9]{64}$/.test(row.sourceTableSha256)||
            (status!=='at-or-better'&&status!=='beyond'))return null;
        const opening=positiveRank(row.openingRankRaw),closing=positiveRank(row.closingRankRaw);
        if(opening===null||closing===null||opening>closing)return null;
        const identity=JSON.stringify([row.scope,row.institute]),coordinate=JSON.stringify([row.scope,row.sourceTableRow]);
        if(institutions.has(identity)||coordinates.has(coordinate))return null;
        institutions.add(identity);coordinates.add(coordinate);
        matrix.push([
            2026,5,row.scope,row.institute,row.programme,row.quota,row.seatType,row.genderPool,expected,
            opening,closing,status==='at-or-better'?'At or better than historical closing rank':'Beyond historical closing rank',
            SOURCE,row.sourceTableRow,row.sourceTableRowCount,
            'Observed 2026 Round 5 threshold only; not an eligibility check, seat offer, probability or forecast.',
        ]);
    }
    const csv=matrix.map(row=>row.map(jeeHistoricalCsvCell).join(',')).join('\r\n')+'\r\n';
    return new TextEncoder().encode(csv).length<=MAX_BYTES?csv:null;
}

/** Invoke only from an explicit download button. Browser-local blob; no
 * fetch, URL query, external handoff, persistence or analytics. */
export function downloadJeeHistoricalShortlistCsv(csv:string):boolean{
    if(!csv||new TextEncoder().encode(csv).length>MAX_BYTES)return false;
    const blob=new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const anchor=document.createElement('a');
    try{
        anchor.href=url;
        anchor.download=FILENAME;
        document.body.append(anchor);
        anchor.click();
        return true;
    }finally{
        anchor.remove();
        window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
}
