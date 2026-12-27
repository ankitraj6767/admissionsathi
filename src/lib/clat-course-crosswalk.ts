import 'server-only';
import { createHash } from 'node:crypto';
import raw from '../../data/verified/clat-2026-round1-course-crosswalk.json';
import ug from '../../data/verified/clat-2026-ug-round1-cutoffs.json';
import pg from '../../data/verified/clat-2026-pg-round1-cutoffs.json';
const pinned='52d9824743441eea6e70a42f2a1b7efadab53e5f0e459b622b290122653e2098';
type Manifest=typeof raw;
export function validateClatCourseCrosswalk(input:unknown):Manifest {
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==pinned)throw new Error('Reviewed CLAT course crosswalk snapshot differs');
    return structuredClone(raw);
}
const reviewed=validateClatCourseCrosswalk(raw);
type Course={slug?:unknown;name?:unknown;categoryName?:unknown;level?:unknown;durationMonths?:unknown;status?:unknown;isDeleted?:unknown};
/** Exact published degree identity and literal historical source scope only. No database joins/rank inference. */
export function matchClatHistoricalCourseCoverage(course:Course){
    if(course.status!=='published'||course.isDeleted!==false)return null;
    const match=reviewed.canonicalEntries.find(e=>course.slug===e.identity.slug&&course.name===e.identity.name&&course.categoryName===e.identity.categoryName&&course.level===e.identity.level&&course.durationMonths===e.identity.durationMonths);
    if(!match)return null;
    const scopes=match.historicalScopes.flatMap(s=>{
        const aggregate=s.scope==='UG'?ug:s.scope==='PG'?pg:null;
        const evidence=s.allocationEvidence;
        const found=aggregate?.entries.filter(e=>e.id===evidence.entryId&&e.label===evidence.literalLabel&&e.sourceUrl===evidence.sourceUrl&&e.sourceSha256===evidence.sourceSha256)??[];
        if(found.length!==1||aggregate?.round!==reviewed.round||found[0].cutoffs.length!==evidence.reservationRows||
            found[0].cutoffs.filter(r=>typeof r.air==='string'&&/^\d+$/.test(r.air)).length!==evidence.numericAirValues||
            JSON.stringify([...new Set(found[0].cutoffs.map(r=>r.sourcePage))].sort((a,b)=>a-b))!==JSON.stringify(evidence.sourcePages))return [];
        const route=s.scope==='UG'?'/clat-historical-ranks':'/clat-pg-historical-ranks';
        const sources=s.cycleIdentityEvidence.flatMap(ref=>{const source=reviewed.sources.find(s=>s.id===ref.sourceId);return source?[{...source,pages:ref.pages}]:[];});
        if(sources.length!==s.cycleIdentityEvidence.length)return [];
        return [{...s,href:route+'?'+new URLSearchParams({programme:String(evidence.entryId)}),sources}];
    });
    if(scopes.length!==match.historicalScopes.length)return null;
    return {cycle:reviewed.cycle,round:reviewed.round,scopes};
}
