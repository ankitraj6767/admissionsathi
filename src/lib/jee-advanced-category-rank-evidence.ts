import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import raw from '../../data/verified/jee-advanced-category-score-anchors.json';

export const JEE_CATEGORY_EVIDENCE_PATH='/jee-advanced-category-rank-evidence';
import {JEE_CATEGORY_RANK_LISTS,type CategoryRankList,type BrowserCategoryEvidence,type RangeRow,type CalibratedRow} from './jee-advanced-category-rank-client-data';
export {JEE_CATEGORY_RANK_LISTS,type CategoryRankList};
export const JEE_CATEGORY_BROCHURE='https://jeeadv.ac.in/documents/IBEnglish_2026.pdf#page=50';
export const JEE_REPORT_INDEX='https://jeeadv.ac.in/reports.html';
const manifestDigest='278e92439a41155fe4e5b6a8572e05464a87a1ad934c7a172d7a170186ac8d6b';
// These six report hashes independently match the existing CRL source manifest.
const reportPins={
 2021:{hash:'98a5e035a61cffc09f64806fcf8dcf9d1b3a6fff506d16bc7bf5bf879785576a',counts:[53,91,35,12],pages:[[20,20],[21,21],[22,22],[22,22]],qualifyingPage:15,ewsObc:[5,56],scSt:[3,31]},
 2022:{hash:'e29583466902cf46e27cb7286028c474fd2818b2194892499a38c13b6c62e6be',counts:[51,94,45,17],pages:[[20,20],[21,22],[23,23],[24,24]],qualifyingPage:15,ewsObc:[5,50],scSt:[3,28]},
 2023:{hash:'793a7350d9640dba44c56a8df97a0e7fa8037316986e01e8690412917f2d9ab3',counts:[55,92,52,18],pages:[[20,20],[21,21],[22,22],[22,22]],qualifyingPage:14,ewsObc:[7,77],scSt:[4,43]},
 2024:{hash:'7247ffa2a08fb153de87f9ce87a561d95610c7ab3e43d3a561f87d4f32bcf395',counts:[55,94,58,20,3],pages:[[20,20],[20,20],[20,20],[21,21],[21,21]],qualifyingPage:15,ewsObc:[9,98],scSt:[5,54]},
 2025:{hash:'90363cf921ca96c8242f73ce6997ff017a7ffe578b6c0ac917239a5830e5ef7f',counts:[64,126,61,22,3],pages:[[24,24],[24,24],[25,25],[25,25],[25,25]],qualifyingPage:17,ewsObc:[6,66],scSt:[3,37]},
 2026:{hash:'012452ffede297563cdca0548ed748509a4597b187b72e854552ce3921f02345',counts:[63,121,71,26,4],pages:[[26,26],[27,27],[28,28],[29,29],[29,29]],qualifyingPage:17,ewsObc:[7,82],scSt:[4,46]},
} as const;
const rankScore=z.tuple([z.number().int().positive().max(100000),z.number().int().positive().max(360)]);
const categoryCohort=z.object({
 year:z.number().int().min(2021).max(2026),rankList:z.enum(JEE_CATEGORY_RANK_LISTS),maxMarks:z.literal(360),
 sourceUrl:z.string().url(),sourcePages:z.tuple([z.number().int().positive(),z.number().int().positive()]),
 pdfSha256:z.string().regex(/^[0-9a-f]{64}$/),duplicateIdenticalRows:z.array(rankScore),
 rankScorePairs:z.array(rankScore).min(2),qualifyingSourceUrl:z.string().url(),
 minimumEachSubject:z.number().int().positive().max(120),minimumAggregate:z.number().int().positive().max(360),
}).strict();
const schema=z.object({schemaVersion:z.literal(1),reviewedOn:z.literal('2026-12-28'),exam:z.literal('JEE Advanced'),notes:z.array(z.string()).length(3),years:z.array(categoryCohort).length(27)}).strict();
export type CategoryCohort=z.infer<typeof categoryCohort>;
export type RankRange={lower:number;upper:number};
export function validateCategoryEvidence(input:unknown){
    const d=schema.parse(input);
    if(createHash('sha256').update(JSON.stringify(input)).digest('hex')!==manifestDigest)throw new Error('Category rank evidence differs from pinned official report extraction');
    const scopeKeys=new Set<string>();
    for(const c of d.years){
        const pin=reportPins[c.year as keyof typeof reportPins],i=JEE_CATEGORY_RANK_LISTS.indexOf(c.rankList);
        const expectedCount=pin.counts[i],expectedPages=pin.pages[i],minima=i<2?pin.ewsObc:pin.scSt;
        const url='https://jeeadv.ac.in/reports/'+c.year+'.pdf#page=';
        const key=c.year+'/'+c.rankList;
        if(scopeKeys.has(key)||expectedCount!==c.rankScorePairs.length||!expectedPages||c.sourcePages[0]!==expectedPages[0]||c.sourcePages[1]!==expectedPages[1]||c.pdfSha256!==pin.hash||c.sourceUrl!==url+c.sourcePages[0]||c.qualifyingSourceUrl!==url+pin.qualifyingPage||c.minimumEachSubject!==minima[0]||c.minimumAggregate!==minima[1])throw new Error('Category rank source, scope or threshold mismatch');
        scopeKeys.add(key);
        const rows=c.rankScorePairs;
        if(rows[0][0]!==1||rows.at(-1)![1]<c.minimumAggregate||rows.some(([rank,marks],j)=>j>0&&(rank<=rows[j-1][0]||marks>rows[j-1][1])))throw new Error('Category rank anchors not uniquely monotonic');
        if(c.duplicateIdenticalRows.some(([r,s])=>!rows.some(([a,b])=>a===r&&b===s)))throw new Error('Unverified repeated source anchor');
    }
    return d;
}
const evidence=validateCategoryEvidence(raw);
export const CATEGORY_EVIDENCE_REVIEWED_ON=evidence.reviewedOn;
export const allCategoryCohorts:readonly CategoryCohort[]=evidence.years;
export const categoryCohorts=(rankList:CategoryRankList)=>allCategoryCohorts.filter(c=>c.rankList===rankList);

/** Exact source bracket, conditional on being ranked in this named list.
 * Ties remain unresolved, including equality with a sampled score. */
export function historicalCategoryRankRange(cohort:CategoryCohort,score:number):RankRange|null {
    const pts=cohort.rankScorePairs;
    if(!Number.isInteger(score)||score>cohort.maxMarks||score<0||pts.length<2||score>pts[0][1]||score<=pts.at(-1)![1])return null;
    let lower=1;
    for(const [rank,mark] of pts){
        if(mark>score)lower=rank+1;
        else if(mark<score)return {lower,upper:rank-1};
    }
    return null;
}
type Model={rankList:Exclude<CategoryRankList,'CRL-PwD'>;support:{min:number;max:number};reference:readonly CategoryCohort[];factor:number;calibrationAnchors:number;calibrationTotalAnchors:number};
function baseEnvelope(reference:readonly CategoryCohort[],support:Model['support'],score:number):RankRange|null{
    if(!Number.isInteger(score)||score<support.min||score>support.max)return null;
    const rs=reference.map(c=>historicalCategoryRankRange(c,score));
    if(rs.some(r=>r===null))return null;
    const ranges=rs as RankRange[];
    return {lower:Math.min(...ranges.map(r=>r.lower)),upper:Math.max(...ranges.map(r=>r.upper))};
}
/** Frozen 2021–23 reference / 2024–25 calibration, isolated by rank list.
 * Refuses missing, duplicate, wrong-list or held-out inputs. */
export function buildCategoryModel(rankList:CategoryRankList,prior:readonly CategoryCohort[]):Model|null{
    if(rankList==='CRL-PwD'||prior.length!==5||prior.some(c=>c.rankList!==rankList)||[2021,2022,2023,2024,2025].some(y=>prior.filter(c=>c.year===y).length!==1))return null;
    const reference=prior.filter(c=>c.year<=2023),calibration=prior.filter(c=>c.year>=2024);
    const support={min:Math.max(...prior.map(c=>c.rankScorePairs.at(-1)![1]))+1,max:Math.min(...prior.map(c=>c.rankScorePairs[0][1]))};
    const anchors=calibration.flatMap(c=>c.rankScorePairs.flatMap(([rank,marks])=>{
        const base=baseEnvelope(reference,support,marks);
        return base?[{rank,base}]:[];
    }));
    if(support.min>support.max||anchors.length===0)return null;
    const factor=Math.max(1,...anchors.map(a=>Math.max(a.base.lower/a.rank,a.rank/a.base.upper)));
    return {rankList,support,reference,factor,calibrationAnchors:anchors.length,calibrationTotalAnchors:calibration.reduce((n,c)=>n+c.rankScorePairs.length,0)};
}
export function calibratedCategoryRange(model:Model,score:number):RankRange|null{
    const b=baseEnvelope(model.reference,model.support,score);
    return b?{lower:Math.max(1,Math.floor(b.lower/model.factor)),upper:Math.ceil(b.upper*model.factor)}:null;
}
const median=(v:number[])=>{const s=[...v].sort((a,b)=>a-b);return s.length?(s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2:null;};
export function evaluateCategoryHeldOut(model:Model,heldout:CategoryCohort){
    if(heldout.year!==2026||heldout.rankList!==model.rankList)return null;
    const tested=heldout.rankScorePairs.flatMap(([rank,marks])=>{
        const base=baseEnvelope(model.reference,model.support,marks),range=calibratedCategoryRange(model,marks);
        return base&&range?[{rank,marks,base,range}]:[];
    });
    const inside=(r:RankRange,rank:number)=>r.lower<=rank&&rank<=r.upper;
    return {year:heldout.year,total:heldout.rankScorePairs.length,tested:tested.length,excluded:heldout.rankScorePairs.length-tested.length,
        covered:tested.filter(x=>inside(x.range,x.rank)).length,unwidenedCovered:tested.filter(x=>inside(x.base,x.rank)).length,
        distinctScores:new Set(tested.map(x=>x.marks)).size,medianWidth:median(tested.map(x=>x.range.upper-x.range.lower)),
        misses:tested.filter(x=>!inside(x.range,x.rank)).map(({rank,marks,range})=>({rank,marks,range})),
    };
}
const models=new Map<CategoryRankList,Model>();
for(const rankList of JEE_CATEGORY_RANK_LISTS){
    const m=buildCategoryModel(rankList,categoryCohorts(rankList).filter(c=>c.year<=2025));
    if(m)models.set(rankList,m);
}
export function categoryModel(rankList:CategoryRankList){return models.get(rankList)??null;}
export function categoryValidation(rankList:CategoryRankList){
    const model=categoryModel(rankList),heldout=categoryCohorts(rankList).find(c=>c.year===2026);
    return model&&heldout?evaluateCategoryHeldOut(model,heldout):null;
}
export function categoryScoreSupport(rankList:CategoryRankList,score:number){
    const model=categoryModel(rankList),heldout=categoryCohorts(rankList).find(c=>c.year===2026);
    const range=model?calibratedCategoryRange(model,score):null;
    if(!range||!heldout)return null;
    const exact=heldout.rankScorePairs.filter(([,marks])=>marks===score);
    return {range,tested:exact.length,covered:exact.filter(([rank])=>range.lower<=rank&&rank<=range.upper).length};
}
/** Compact run-length encoded supported whole-score rows, never raw source anchors. */
function compactScoreRows<V extends readonly number[]>(value:(score:number)=>V|null){
 const rows:{min:number;max:number;value:V}[]=[];
 for(let score=0;score<=360;score++){
  const v=value(score);
  if(!v)continue;
  const previous=rows.at(-1);
  if(previous&&previous.max===score-1&&v.length===previous.value.length&&v.every((x,i)=>x===previous.value[i]))previous.max=score;
  else rows.push({min:score,max:score,value:v});
 }
 return rows.map(r=>[r.min,r.max,...r.value] as const);
}
export function makeCategoryBrowserEvidence():BrowserCategoryEvidence[]{
 return JEE_CATEGORY_RANK_LISTS.map(rankList=>({
  rankList,
  calibrated:compactScoreRows(score=>{
   const r=categoryScoreSupport(rankList,score);
   return r?[r.range.lower,r.range.upper,r.tested,r.covered] as const:null;
  }) as CalibratedRow[],
  editions:categoryCohorts(rankList).map(c=>({
   year:c.year,minimumEachSubject:c.minimumEachSubject,minimumAggregate:c.minimumAggregate,anchorCount:c.rankScorePairs.length,sourceUrl:c.sourceUrl,sourceStartPage:c.sourcePages[0],sourceEndPage:c.sourcePages[1],qualifyingSourceUrl:c.qualifyingSourceUrl,lowestSampledMark:c.rankScorePairs.at(-1)![1],highestSampledMark:c.rankScorePairs[0][1],
   ranges:compactScoreRows(score=>{
    const r=historicalCategoryRankRange(c,score);
    return r?[r.lower,r.upper] as const:null;
   }) as RangeRow[],
  })),
 }));
}
