import 'server-only';
import {z} from 'zod';
import {createHash} from 'node:crypto';
import facts from '../../data/verified/maharashtra-mba-cap-r2-2026-open-stage1.json';
import {MH_MBA_SOURCE,MH_MBA_PORTAL,MH_MBA_AUTHORITY,MH_MBA_POOLS,MH_MBA_COUNTS,MH_MBA_PAGE_SIZE,parseMhMbaScore,type MhMbaScope,type MhMbaRow} from './maharashtra-mba-cap-scope';
const entry=z.object({
 page:z.number().int().min(1).max(526),instituteCode:z.string().regex(/^\d{4,5}$/),institute:z.string().min(1).max(200),
 choiceCode:z.string().regex(/^\d{10}[A-Z]{0,2}$/),programme:z.string().min(1).max(150),category:z.enum(MH_MBA_POOLS),rank:z.number().int().positive(),score:z.string().regex(/^\d{1,2}\.\d{5,7}$/),
 headerLine:z.number().int().positive(),rankLine:z.number().int().positive(),scoreLine:z.number().int().positive(),
 xCenterPt:z.number().positive().max(1191),stageYCenterPt:z.number().positive().max(842)
}).strict();
const schema=z.object({schemaVersion:z.literal(1),examYear:z.literal(2026),academicYear:z.literal('2026-27'),reviewedOn:z.literal('2026-12-28'),round:z.literal('CAP Round-II'),stage:z.literal('Stage-I'),issuer:z.literal('Directorate of Technical Education, Maharashtra State, Mumbai'),source:z.literal(MH_MBA_SOURCE),portal:z.literal(MH_MBA_PORTAL),authority:z.literal(MH_MBA_AUTHORITY),sourceSha256:z.literal('71fda79be9ffae5257958b2d5a43df51127408a620af664880a0424a64afe7e6'),sourcePages:z.literal(526),allChoiceScopes:z.literal(429),allInstitutes:z.literal(399),poolColumns:z.literal(712),crossPoolExcluded:z.literal(64),records:z.array(entry).length(648)}).strict();
export const MH_MBA_FACTS_HASH='438de9a5d67712cd176ebf817912181dbc1bc8d14853252214a618ba97372330';
export function parseMhMbaCapFacts(input:unknown){
 if(createHash('sha256').update(JSON.stringify(input)+'\n','utf-8').digest('hex')!==MH_MBA_FACTS_HASH)throw new Error('MH MBA CAP source facts changed');
 const d=schema.parse(input),keys=new Set<string>(),counts={GOPENH:0,GOPENO:0,GOPENS:0};
 for(const r of d.records){
  const key=[r.instituteCode,r.choiceCode,r.category].join('|');
  if(keys.has(key)||parseMhMbaScore(r.score)===null||!(r.headerLine<r.rankLine&&r.rankLine<r.scoreLine))throw new Error('Invalid MH MBA CAP exact source cell');
  keys.add(key);counts[r.category]++;
 }
 if(MH_MBA_POOLS.some(p=>counts[p]!==MH_MBA_COUNTS[p]))throw new Error('MH MBA pool denominator changed');
 return d;
}
const data=parseMhMbaCapFacts(facts);
export const MH_MBA_SUMMARY={reviewedOn:data.reviewedOn,records:data.records.length,choices:new Set(data.records.map(r=>r.instituteCode+'|'+r.choiceCode)).size,institutes:new Set(data.records.map(r=>r.instituteCode)).size,sourcePages:data.sourcePages,allChoices:data.allChoiceScopes,allInstitutes:data.allInstitutes,poolColumns:data.poolColumns,crossPoolExcluded:data.crossPoolExcluded};
export function getMhMbaPage(scope:MhMbaScope):MhMbaRow[]{
 if(!MH_MBA_POOLS.includes(scope.pool)||!Number.isSafeInteger(scope.page)||scope.page<1||scope.page>Math.ceil(MH_MBA_COUNTS[scope.pool]/MH_MBA_PAGE_SIZE))return [];
 const rows=data.records.filter(r=>r.category===scope.pool).sort((a,b)=>a.rank-b.rank||a.choiceCode.localeCompare(b.choiceCode));
 return rows.slice((scope.page-1)*MH_MBA_PAGE_SIZE,scope.page*MH_MBA_PAGE_SIZE).map(r=>({page:r.page,instituteCode:r.instituteCode,institute:r.institute,choiceCode:r.choiceCode,programme:r.programme,category:r.category,rank:r.rank,score:r.score,xCenterPt:r.xCenterPt,stageYCenterPt:r.stageYCenterPt}));
}
