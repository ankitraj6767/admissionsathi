import {it,expect} from 'vitest';
import mongoose from 'mongoose';
import {createHash} from 'node:crypto';
import {Course} from '@/db/models/course.model';
import {COURSE_SEEDS,CATEGORY_SEEDS} from '@/db/seeds/data/course.data';
import {validateAicteNomenclature} from '@/lib/official-aicte-technical-nomenclature';
import {validateUgcNcahpNomenclature} from '@/lib/official-ugc-ncahp-degree-nomenclature';
import {validateUgcHistoricalDegreeNomenclature} from '@/lib/official-ugc-historical-degree-nomenclature';
import tech from '../../../data/verified/aicte-aph-2024-27-technical-nomenclature.json';
import allied from '../../../data/verified/ugc-ncahp-degree-nomenclature-2026-amendment5.json';
import history from '../../../data/verified/ugc-nontechnical-degree-nomenclature-2014-2022-review.json';
import advisory from '../../../data/verified/ncahp-course-advisory-2026-review.json';
import expected from '../../../data/verified/course-source-readiness-r73.json';
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const fold=(v:string)=>v.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('en-IN');
const token=(v:string)=>fold(v).replace(/[^\p{L}\p{N}]+/gu,'');
const techLevels={'11.1':'Diploma','11.2':undefined,'11.3':'Undergraduate','11.6':'Postgraduate'} as const;
const degreeLevel=(level:string)=>level==='BACHELOR’S'?'Undergraduate':level==='MASTER’S'?'Postgraduate':undefined;
const counts=(v:readonly string[])=>Object.fromEntries([...new Set(v)].sort().map(k=>[k,v.filter(x=>x===k).length]));
function shapeErrors(name:string,level:string|undefined){
 const doc=new Course({_id:undefined,name,level,studyModes:[],entranceExams:[],specializations:[],status:'in_review'});
 // A literal source label is not necessarily a canonical name. No slug, ref,
 // category label or duration is proposed. No full Course is instantiated.
 expect(doc.get('studyModes')).toEqual([]);
 expect(doc.get('category')).toBeUndefined();expect(doc.get('durationMonths')).toBeUndefined();
 return Object.keys(doc.validateSync()?.errors??{}).sort();
}
function seedMatches(name:string,abbreviated:string|undefined,level:string|undefined){
 const n=fold(name),a=abbreviated?fold(abbreviated):null;
 return COURSE_SEEDS.filter(s=>s.level===level&&[n,...(a?[a]:[])].includes(fold(s.name))).map(s=>s.slug);
}
it('offline real Course schema: source title/level only, no forged duration/category/slug or live admission claims',()=>{
 expect(mongoose.connection.readyState).toBe(0);
 const a=validateAicteNomenclature(tech),b=validateUgcNcahpNomenclature(allied),h=validateUgcHistoricalDegreeNomenclature(history);
 const A=a.records.map(r=>({section:r.section,title:r.title,level:techLevels[r.section],sourceHash:hash(r),errors:shapeErrors(r.title,techLevels[r.section]),seedExactLabelMatches:seedMatches(r.title,undefined,techLevels[r.section])}));
 const B=b.records.map(r=>({serial:r.serial,level:r.level,minimumYears:r.minimumDurationYears,name:r.expanded,abbreviated:r.abbreviated,sourceHash:hash(r),errors:shapeErrors(r.expanded,degreeLevel(r.level)),seedExactLabelMatches:seedMatches(r.expanded,r.abbreviated,degreeLevel(r.level))}));
 const H=h.records.flatMap(r=>r.editionHistory.map(e=>({serial:r.serial,editionYear:e.editionYear,level:e.level,minimumYears:e.printedMinimumDurationYears,name:e.expanded,abbreviated:e.abbreviated,sourceHash:hash(e),errors:shapeErrors(e.expanded,degreeLevel(e.level)),seedExactLabelMatches:seedMatches(e.expanded,e.abbreviated,degreeLevel(e.level))})));
 const errors=['category','categoryName','durationLabel','durationMonths','slug'];
 expect(A).toHaveLength(1174);expect(B).toHaveLength(54);expect(H).toHaveLength(45);
 for(const [rows,missingLevel] of [[A,49],[B,0],[H,1]] as const){
  expect(rows.filter(r=>r.errors.includes('level'))).toHaveLength(missingLevel);
  for(const r of rows)expect(r.errors).toEqual(r.errors.includes('level')?[...errors,'level'].sort():errors);
 }
 const groups=new Map<string,typeof A>();
 for(const r of A){const key=fold(r.title);groups.set(key,[...(groups.get(key)??[]),r]);}
 const multiple=[...groups.values()].filter(g=>g.length>1);
 const stronger=new Map<string,typeof A>();
 for(const r of A){const key=r.section+'|'+token(r.title);stronger.set(key,[...(stronger.get(key)??[]),r]);}
 const punctuationGroups=[...stronger.values()].filter(g=>g.length>1);
 const currentSeedConflicts=b.canonicalIdentityReview.withheldKnownConflicts.map(c=>({...c,seedDurationMonths:COURSE_SEEDS.find(s=>s.slug===c.slug)?.durationMonths??null}));
 const report={
  schemaVersion:1,mode:'OFFLINE_SOURCE_ONLY_COURSE_SCHEMA_READINESS_NOT_APPLY',scope:'Fixed source nomenclature snapshots, not a canonical catalogue or offer list',
  manifestPins:{aicte:hash(a),ncahp:hash(b),historical:hash(h),ncahpAdvisory:hash(advisory)},
  canonicalCompleteRows:0,
  mandatoryUnresolved:errors,notRepresentableWithoutReviewedLevelPolicy:{aictePostDiploma:49,historicalPostPhd:1},
  validationCounts:{totalPrintedShapes:A.length+B.length+H.length,aicte:A.length,allied:B.length,historicalEditions:H.length,historicalSerials:h.records.length},
  sourceCounts:{aicte:{countsBySection:a.countsBySection,levelTitles:A.length,literalTitleStrings:groups.size,repeatedAcrossSections:multiple.length,inRepeatedSectionGroups:multiple.reduce((n,g)=>n+g.length,0),sameSectionPunctuationCollisionGroups:punctuationGroups.map(g=>g.map(r=>({section:r.section,title:r.title})))},allied:{levels:b.countsByLevel,sections:b.countsBySection,printedMinimumYears:counts(B.map(r=>String(r.minimumYears)))},historical:{uniqueSerials:h.records.length,printedRows:H.length,levelCounts:counts(H.map(r=>r.level)),explicitlyRevisedSerials:h.counts.explicitlyRevisedSerials}},
  staticSeedTextOnly:{categorySeedCount:CATEGORY_SEEDS.length,courseSeedCount:COURSE_SEEDS.length,aicte:A.filter(r=>r.seedExactLabelMatches.length).map(r=>({section:r.section,title:r.title,matches:r.seedExactLabelMatches})),allied:B.filter(r=>r.seedExactLabelMatches.length).map(r=>({serial:r.serial,name:r.name,matches:r.seedExactLabelMatches})),historical:H.filter(r=>r.seedExactLabelMatches.length).map(r=>({serial:r.serial,editionYear:r.editionYear,name:r.name,matches:r.seedExactLabelMatches})),notice:'Exact case/space-normalized seed name or printed abbreviation strings at same level only. Not a DB count, alias match, active canonical relation or duration adjudication.'},
  currentSeedConflicts,
  sourceRowDigest:hash({technical:A,allied:B,historical:H}),
 };
 expect(mongoose.connection.readyState).toBe(0);
 expect(report).toEqual(expected);
});
