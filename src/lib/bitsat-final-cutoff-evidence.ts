import 'server-only';
import data from '../../data/verified/bitsat-2025-26-final-cutoffs.json';
import {BITSAT_CYCLES,BITSAT_CAMPUSES,type BitsatObservation,type BitsatPair} from './bitsat-final-cutoff-comparison';

export const BITSAT_CUTOFF_SOURCE='https://www.bitsadmission.com/FD/BITSAT_cutOffs.html?yr=2026-2027';
export const BITSAT_ADMISSIONS_RULES='https://www.bitsadmission.com/FD/BITSAT_FAQs.html?06012025=';

export function pairBitsatFinalCutoffs(rows:BitsatObservation[]){
    const byKey=new Map<string,BitsatPair>();
    const coordinates=new Set<string>();
    for(const row of rows){
        if(!BITSAT_CYCLES.some(v=>v===row.cycle)||!BITSAT_CAMPUSES.some(v=>v===row.campus)||
            !row.programme||row.programme!==row.programme.trim()||row.maxMarks!==390||
            !Number.isSafeInteger(row.score)||row.score<0||row.score>390||
            row.table!==BITSAT_CAMPUSES.indexOf(row.campus)+1||!Number.isSafeInteger(row.row)||row.row<(row.table===1?3:2)){
            throw new Error('Invalid BITSAT source observation');
        }
        const coordinate=JSON.stringify([row.cycle,row.table,row.row]);
        if(coordinates.has(coordinate))throw new Error('Duplicate BITSAT source coordinate');
        coordinates.add(coordinate);
        const key=JSON.stringify([row.campus,row.programme]);
        const pair=byKey.get(key)??{campus:row.campus,programme:row.programme,prior:null,current:null};
        const field=row.cycle==='2025-2026'?'prior':'current';
        if(pair[field])throw new Error('Duplicate exact BITSAT source identity');
        pair[field]=row;
        byKey.set(key,pair);
    }
    const pairs=[...byKey.values()];
    return {pairs,counts:{
        prior:rows.filter(row=>row.cycle==='2025-2026').length,
        current:rows.filter(row=>row.cycle==='2026-2027').length,
        paired:pairs.filter(pair=>pair.prior!==null&&pair.current!==null).length,
        priorOnly:pairs.filter(pair=>pair.prior!==null&&pair.current===null).length,
        currentOnly:pairs.filter(pair=>pair.prior===null&&pair.current!==null).length,
    }};
}

export function getBitsatFinalCutoffEvidence(){
    if(data.sourceUrl!==BITSAT_CUTOFF_SOURCE||data.stage!=='Final BITSAT cut-off scores'||
        data.sourceSha256!=='88a35a2e101f5740f7bd0c983d7ed6d2136436d53247c396aa798edc2cfb43d7'||data.rows.length!==98)
        throw new Error('Unexpected reviewed BITSAT release');
    const rows:BitsatObservation[]=data.rows.map((row):BitsatObservation=>{
        const cycle=BITSAT_CYCLES.find(value=>value===row.cycle),campus=BITSAT_CAMPUSES.find(value=>value===row.campus);
        if(!cycle||!campus||row.maxMarks!==390)throw new Error('Unexpected BITSAT source scale or scope');
        return {...row,cycle,campus,maxMarks:390};
    });
    const result=pairBitsatFinalCutoffs(rows);
    const counts=result.counts;
    if(counts.prior!==48||counts.current!==50||counts.paired!==48||counts.priorOnly!==0||counts.currentOnly!==2)
        throw new Error('Unexpected reviewed BITSAT coverage');
    return result;
}
