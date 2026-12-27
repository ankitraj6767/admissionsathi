import 'server-only';
import { z } from 'zod';
import source from '../../data/verified/mcc-neetug-2026-second-special-stray-ranks.json';

export const MCC_SECOND_STRAY_URL='https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/12/20261215976763153.pdf';
export const MCC_SECOND_STRAY_INDEX='https://mcc.nic.in/document/final-allotment-result-for-second-stray-vacancy-round-of-ug-counselling-2026-for-mbbs/';
const pageCounts=[21,19,19,22,21,22,21,21,20,21,20,19,20,9];
const rowSchema=z.object({
    quota:z.enum(['All India','Self-Financed Merit Seat']),
    institution:z.string().min(1).max(600),
    programme:z.literal('MBBS'),
    allottedCategory:z.enum(['Open','SC','OBC','Open PwD']),
    firstRank:z.number().int().positive(),lastRank:z.number().int().positive(),
    firstPage:z.number().int().min(3).max(16),lastPage:z.number().int().min(3).max(16),
    allotmentCount:z.number().int().positive().max(275),
}).strict();
const schema=z.object({
    schemaVersion:z.literal(1),reviewedOn:z.literal('2026-12-28'),exam:z.literal('NEET UG 2026'),
    round:z.literal('MCC final second special stray vacancy round for MBBS'),
    sourceUrl:z.literal(MCC_SECOND_STRAY_URL),sourceIndex:z.literal(MCC_SECOND_STRAY_INDEX),
    sourceSha256:z.literal('0b9f4df224e0b689f49ea5f464a9762668d3a3f6d4749dd1ea7cc11c93f84b58'),
    sourcePages:z.literal(16),sourceRecordCount:z.literal(275),
    dataPageRecordCounts:z.array(z.number().int().positive()).length(14),
    remarks:z.object({plainAllotted:z.literal(275)}).strict(),
    rows:z.array(rowSchema).length(26),
}).strict();
export type SecondStrayRankRow=z.infer<typeof rowSchema>;
/** Public aggregate-only manifest. Reject added personal fields, changed source
 * or any contradictory exact reviewed scope count. No partial fallback. */
export function validateSecondStrayRankEvidence(input:unknown){
    const parsed=schema.parse(input);
    if(parsed.dataPageRecordCounts.some((count,index)=>count!==pageCounts[index]))throw new Error('MCC data page counts changed');
    const keys=new Set<string>();
    for(const row of parsed.rows){
        const key=JSON.stringify([row.quota,row.institution,row.programme,row.allottedCategory]);
        if(keys.has(key)||row.firstRank>row.lastRank||row.firstPage>row.lastPage||
            (row.allotmentCount===1&&(row.firstRank!==row.lastRank||row.firstPage!==row.lastPage))||
            row.lastRank-row.firstRank+1<row.allotmentCount||
            (row.quota==='Self-Financed Merit Seat')!==(row.allottedCategory==='Open')){
            throw new Error('MCC aggregate scope or endpoints changed');
        }
        keys.add(key);
    }
    const count=(filter:(row:SecondStrayRankRow)=>boolean)=>parsed.rows.filter(filter).reduce((sum,row)=>sum+row.allotmentCount,0);
    if(count(()=>true)!==275||count(row=>row.quota==='All India')!==5||
        count(row=>row.allottedCategory==='Open')!==270||count(row=>row.allottedCategory==='SC')!==2||
        count(row=>row.allottedCategory==='Open PwD')!==2||count(row=>row.allottedCategory==='OBC')!==1||
        new Set(parsed.rows.map(row=>row.institution)).size!==26)throw new Error('MCC aggregate counts changed');
    return parsed;
}
export const MCC_SECOND_STRAY_EVIDENCE=validateSecondStrayRankEvidence(source);
