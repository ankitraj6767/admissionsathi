import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/gujarat-mba-source-linkage-review-r79.json';
import ranked from '../../data/verified/nirf-2025-cohort-5.json';
import {hasReviewedSourceMarker,rankedSourceMarker} from './reviewed-institution-identity';
import {STUDY_MODES} from '@/config/constants';

const pinned='b17f4a79338db5d71eccd84498f4c94542831d896168e2f2d6b1f33c8de8f22d';
export function validateGujaratMbaSourceLinkage(input:unknown):typeof raw|null{
 try{
  if(createHash('sha256').update(JSON.stringify(input)).digest('hex')!==pinned)return null;
  const i=raw.identity,found=ranked.institutions.filter(x=>x.sourceId===i.sourceId);
  if(found.length!==1||found[0]!.name!==i.name||found[0]!.city!==i.city||found[0]!.state!==i.state||found[0]!.website!==i.website||found[0]!.ownership!=='Government')return null;
  if(raw.mode!=='HISTORICAL_SOURCE_LINKAGE_REVIEW_ONLY_NOT_IMPORT'||raw.readiness.sourceEvidenceCandidates!==1||raw.readiness.completeCanonicalRelations!==0||!raw.readiness.noImportOrPublication)return null;
  return structuredClone(raw);
 }catch{return null;}
}
const reviewed=validateGujaratMbaSourceLinkage(raw);
const id=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{24}$/i.test(v);
type College={_id?:unknown;slug?:unknown;name?:unknown;cityName?:unknown;stateName?:unknown;ownership?:unknown;status?:unknown;isDeleted?:unknown;contact?:unknown;dataSourceNote?:unknown};
type Course={_id?:unknown;slug?:unknown;name?:unknown;categoryName?:unknown;level?:unknown;durationMonths?:unknown;durationLabel?:unknown;studyModes?:unknown;status?:unknown;isDeleted?:unknown};
/** Source evidence only, never a live relation. Known zero published rows is
 * a display gate, not a claim of all-status relation absence. */
export function matchGujaratMbaCollege(college:College,activeProgrammeCount:number|null){
 if(!reviewed||activeProgrammeCount!==0||!id(college._id)||college.status!=='published'||college.isDeleted!==false)return null;
 const i=reviewed.identity;
 if(college.slug!==i.profileSlug||college.name!==i.name||college.cityName!==i.city||college.stateName!==i.state||college.ownership!=='Government'||!college.contact||typeof college.contact!=='object'||Array.isArray(college.contact)||(college.contact as {website?:unknown}).website!==i.website||!hasReviewedSourceMarker(college.dataSourceNote,i.sourceId,rankedSourceMarker(i.sourceId,i.rankingSource)))return null;
 return structuredClone(reviewed);
}
/** The existing course detail has only its own published context. No college
 * read is added or inferred from this static evidence cross-reference. */
export function matchGujaratMbaCourse(course:Course){
 if(!reviewed||!id(course._id)||course.status!=='published'||course.isDeleted!==false)return null;
 const c=reviewed.canonicalCourseTextReview;
 if(course.slug!==c.slug||course.name!==c.name||course.categoryName!==c.categoryName||course.level!==c.level||course.durationMonths!==c.durationMonths||course.durationLabel!==c.durationLabel||!Array.isArray(course.studyModes)||!course.studyModes.every(x=>typeof x==='string'&&(STUDY_MODES as readonly string[]).includes(x))||!course.studyModes.includes(c.supportedMode))return null;
 return structuredClone(reviewed);
}
