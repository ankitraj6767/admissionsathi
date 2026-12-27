import {parseNeetUgMarks} from './neet-ug-score-evidence';

export const NEET_2025_ANCHOR_PATH='/neet-ug-2025-rank-anchors';
export const NEET_2025_ANCHOR_EVIDENCE={
    year:2025,
    releaseDate:'2025-06-14',
    source:'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2025/06/2025061472.pdf#page=16',
    sourceIndex:'https://neet.nta.nic.in/document/nta-declares-the-result-nta-scores-rank-of-the-national-eligibility-cum-entrance-test-neet-ug-2025/',
    bulletin:'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2025/02/2025020754.pdf#page=73',
    countComparisonSource:'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2025/06/2025061472.pdf#page=4',
    laterNotice:'https://neet.nta.nic.in/document/declaration-of-result-of-concerned-candidates-for-national-eligibility-cum-entrance-test-ug-2025-pursuant-to-the-order-of-the-honble-high-court-of-madhya-pradesh-indore-bench-reg/',
    // Official result release p16 table (m): selected AIR and marks only.
    // This is not a complete distribution or a candidate-level result extract.
    anchors:[
        {rank:50000,marks:502},{rank:100000,marks:464},{rank:150000,marks:433},
        {rank:200000,marks:405},{rank:250000,marks:380},{rank:300000,marks:357},
        {rank:350000,marks:336},{rank:400000,marks:316},{rank:450000,marks:298},
        {rank:500000,marks:281},
    ],
    // Table (l) band totals not reconciled with table 8 qualifying count.
    scoreBandTotal:1101104,
    qualifyingRangeCount:1101151,
    minSupported:282,
    maxSupported:501,
} as const;
type Anchor=(typeof NEET_2025_ANCHOR_EVIDENCE.anchors)[number];
export type Neet2025RankBounds={lower:number;upper:number;strictlyHigherMarks:Anchor;strictlyLowerMarks:Anchor;equalMarkAnchor:Anchor|null};

/** Highest rank position proven to follow higher marks; lowest position proven
 * to precede lower marks. Equal-mark rank anchors never bound that tie. */
export function historicalNeet2025StrictBounds(score:number):Neet2025RankBounds|null {
    const {anchors,minSupported,maxSupported}=NEET_2025_ANCHOR_EVIDENCE;
    if(!Number.isInteger(score)||score<minSupported||score>maxSupported)return null;
    const higher=anchors.filter(a=>a.marks>score).at(-1);
    const lower=anchors.find(a=>a.marks<score);
    if(!higher||!lower)return null;
    const equal=anchors.find(a=>a.marks===score)??null;
    return {lower:higher.rank+1,upper:lower.rank-1,strictlyHigherMarks:higher,strictlyLowerMarks:lower,equalMarkAnchor:equal};
}
export function parseNeet2025HistoricalMarks(raw:unknown):{submitted:boolean;score:number|null}{
    if(raw===undefined)return {submitted:false,score:null};
    return {submitted:true,score:typeof raw==='string'?parseNeetUgMarks(raw):null};
}
