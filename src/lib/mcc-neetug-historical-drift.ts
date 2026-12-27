import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import source from '../../data/verified/mcc-neetug-2025-26-round1-code-comparison.json';
import target from '../../data/verified/mcc-neetug-2026-round1-ranks.json';

export const MCC_UG_DRIFT_PATH='/neet-ug-mcc-historical-drift';
export const MCC_DRIFT_CATEGORIES=['Open','EWS','OBC','SC','ST'] as const;
const category=z.enum(MCC_DRIFT_CATEGORIES);
type Category=z.infer<typeof category>;
const MATRIX_CATEGORY:Record<Category,string>={Open:'OP NO',EWS:'EW NO',OBC:'BC NO',SC:'SC NO',ST:'ST NO'};
const DIGEST='cdba52c05cd1daf6e6b160673288d2731691d174e9d64f5e36502bb8d504693a';
const integer=z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const sha=z.string().regex(/^[a-f0-9]{64}$/);
const code=z.string().regex(/^\d{6}$/);
const text=z.string().min(1).max(800);
const sourceUrl=z.string().url();
const profile=z.object({code,profileName:text,profileDescription:text,resultLabel:text}).strict();
const matrix=z.object({page:integer,state:text,instituteType:text,matrixInstitution:text,quota:z.literal('All India'),branch:z.literal('MBBS (MBBS)'),categoryCode:text,seats:z.string().regex(/^[1-9]\d*$/)}).strict();
const aggregate=z.object({firstRank:integer,lastRank:integer,firstPage:integer,lastPage:integer,allotmentCount:integer}).strict();
const row=z.object({code,instituteName:text,quota:z.literal('All India'),programme:z.literal('MBBS'),allottedCategory:category,priorProfile:profile,targetProfile:profile,priorMatrix:matrix,targetMatrix:matrix,prior:aggregate,target:aggregate,signedChange:z.number().int()}).strict();
const result=z.object({sourceUrl,sourceIndex:sourceUrl,sourceSha256:sha,sourcePages:integer,sourceRecordCount:integer,remarks:z.record(z.string(),z.number().int().nonnegative()),cycle:z.union([z.literal(2025),z.literal(2026)])}).strict();
const schema=z.object({
    fixedTargetScope:z.object({quota:z.literal('All India'),programme:z.literal('MBBS'),categories:z.array(category).length(5),rankBasis:z.literal('Literal integer MCC final Round 1 Rank, plain Allotted')}).strict(),
    targetGroupCount:z.literal(2090),priorGroupCount:z.literal(1957),matchCount:z.literal(211),priorUnused:z.literal(1746),
    abstentions:z.object({'literal issuer profile institute name changed':z.literal(1579),'prior official MBBS profile code unavailable':z.literal(196),'target source label not uniquely verified to official MBBS profile code':z.literal(99),'no plain prior exact-category allotment':z.literal(5)}).strict(),
    profileSource2025:sourceUrl,profileSource2026:sourceUrl,priorMatrixSource:sourceUrl,targetMatrixSource:sourceUrl,rows:z.array(row).length(211),
    schemaVersion:z.literal(1),reviewedOn:z.literal('2026-12-28'),priorResult:result,targetResult:result,priorMatrixSha256:sha,targetMatrixSha256:sha,
    profileScope:z.object({instituteType:z.literal('All'),institute:z.literal('All'),programme:z.literal('MBBS'),priorProfileRows:z.literal(513),targetProfileRows:z.literal(526),priorExactLabels:z.literal(458),targetExactLabels:z.literal(489)}).strict(),
    categories:z.array(z.object({category,target:integer,matched:integer}).strict()).length(5)
}).strict();
type DriftRow=z.infer<typeof row>;
const key=(label:string,cat:string)=>JSON.stringify([label,cat]);
function profileExact(p:z.infer<typeof profile>){
    const prefix=p.profileName+', ';
    return p.profileDescription.startsWith(prefix)&&p.resultLabel===p.profileName+','+p.profileDescription.slice(prefix.length);
}
function aggregateValid(a:z.infer<typeof aggregate>,maxPages:number){return a.firstRank<=a.lastRank&&a.firstPage<=a.lastPage&&a.lastPage<=maxPages;}
export function parseMccUgDrift(input:unknown){
    const d=schema.parse(input);
    if(createHash('sha256').update(JSON.stringify(input)).digest('hex')!==DIGEST) throw new Error('MCC historical evidence differs from pinned review');
    if(d.targetResult.cycle!==2026||d.priorResult.cycle!==2025||d.targetResult.sourceSha256!==target.sourceSha256||d.targetResult.sourceUrl!==target.sourceUrl||d.targetResult.sourcePages!==target.sourcePages) throw new Error('MCC target source provenance mismatch');
    const targetMap=new Map<string,number[]>(),targetCounts=new Map<string,number>();
    for(const r of target.rows){
        const cat=target.allottedCategories[r[3]];
        if(target.quotas[r[0]]!=='All India'||target.programmeLabels[r[2]]!=='MBBS'||!MCC_DRIFT_CATEGORIES.includes(cat as Category))continue;
        const k=key(target.institutionLabels[r[1]],cat);
        if(targetMap.has(k))throw new Error('Ambiguous 2026 target group');
        targetMap.set(k,r);targetCounts.set(cat,(targetCounts.get(cat)??0)+1);
    }
    const seen=new Set<string>(),priorSeen=new Set<string>(),codes=new Set<string>(),matchCounts=new Map<Category,number>();
    for(const r of d.rows){
        const tk=key(r.targetProfile.resultLabel,r.allottedCategory),pk=key(r.priorProfile.resultLabel,r.allottedCategory),ck=key(r.code,r.allottedCategory),targetRow=targetMap.get(tk);
        if(seen.has(tk)||priorSeen.has(pk)||codes.has(ck)||!targetRow||!profileExact(r.priorProfile)||!profileExact(r.targetProfile)||
            r.priorProfile.code!==r.code||r.targetProfile.code!==r.code||r.priorProfile.profileName!==r.instituteName||r.targetProfile.profileName!==r.instituteName||
            !r.priorMatrix.matrixInstitution.endsWith(' ('+r.code+')')||!r.targetMatrix.matrixInstitution.endsWith(' ('+r.code+')')||
            r.priorMatrix.categoryCode!==MATRIX_CATEGORY[r.allottedCategory]||r.targetMatrix.categoryCode!==MATRIX_CATEGORY[r.allottedCategory]||
            r.priorMatrix.page>149||r.targetMatrix.page>298||!aggregateValid(r.prior,d.priorResult.sourcePages)||!aggregateValid(r.target,d.targetResult.sourcePages)||
            r.signedChange!==r.target.lastRank-r.prior.lastRank||[r.target.firstRank,r.target.lastRank,r.target.firstPage,r.target.lastPage,r.target.allotmentCount].some((v,i)=>v!==targetRow[4+i])) throw new Error('MCC exact code, rank, scope or source cell mismatch');
        seen.add(tk);priorSeen.add(pk);codes.add(ck);matchCounts.set(r.allottedCategory,(matchCounts.get(r.allottedCategory)??0)+1);
    }
    if(targetMap.size!==d.targetGroupCount||d.matchCount!==d.rows.length||d.priorGroupCount-d.matchCount!==d.priorUnused||Object.values(d.abstentions).reduce((sum,v)=>sum+v,0)!==d.targetGroupCount-d.matchCount||
       d.categories.some((c,i)=>c.category!==MCC_DRIFT_CATEGORIES[i]||c.target!==targetCounts.get(c.category)||c.matched!==matchCounts.get(c.category))||d.fixedTargetScope.categories.some((c,i)=>c!==MCC_DRIFT_CATEGORIES[i])) throw new Error('MCC fixed cohort coverage mismatch');
    return d;
}
export const mccUgDrift=parseMccUgDrift(source);
const PAGE_SIZE=24;
type Filters={category:Category,page:number};
export function parseMccUgDriftFilters(q:Record<string,string|string[]|undefined>):Filters|null{
    const cat=q.category===undefined?'Open':q.category;
    const page=q.page===undefined?'1':q.page;
    if(typeof cat!=='string'||!MCC_DRIFT_CATEGORIES.includes(cat as Category)||typeof page!=='string'||! /^[1-9]\d{0,2}$/.test(page))return null;
    return {category:cat as Category,page:Number(page)};
}
function mean(values:number[]){return values.reduce((sum,v)=>sum+v,0)/values.length;}
export function queryMccUgDrift(f:Filters){
    const c=mccUgDrift.categories.find(r=>r.category===f.category);
    if(!c)throw new Error('Unsupported historical category');
    const records=mccUgDrift.rows.filter(r=>r.allottedCategory===f.category).sort((a,b)=>a.instituteName.localeCompare(b.instituteName,'en-IN'));
    const differences=records.map(r=>r.signedChange),absolute=differences.map(Math.abs).sort((a,b)=>a-b),n=absolute.length;
    const pageCount=Math.max(1,Math.ceil(n/PAGE_SIZE)),page=Math.min(f.page,pageCount);
    return {category:c.category,targetCount:c.target,matched:n,abstained:c.target-n,medianAbsolute:n?(absolute[Math.floor((n-1)/2)]+absolute[Math.floor(n/2)])/2:null,meanAbsolute:n?mean(absolute):null,meanSigned:n?mean(differences):null,maxAbsolute:n?absolute[n-1]:null,pageCount,page,rows:records.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE) as DriftRow[]};
}
export function mccDriftHref(c:Category,page:number){const q=new URLSearchParams({category:c});if(page>1)q.set('page',String(page));return MCC_UG_DRIFT_PATH+'?'+q.toString();}
