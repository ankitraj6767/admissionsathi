import 'server-only';
import { createHash } from 'node:crypto';
import { Types, type FilterQuery, type PipelineStage, type ProjectionType } from 'mongoose';
import { College, CollegeCourse, type CollegeDoc } from '@/db/models/college.model';
import { Course, type CourseDoc } from '@/db/models/course.model';
import { PUBLIC_COLLEGE_FILTER } from '@/config/demo-catalog';
import { siteConfig } from '@/config/site';
import { DEGREE_FAMILIES, degreeFamilyMember, degreeFamilyRoot, type DegreeFamily } from '@/lib/course-degree-family';
import { getVerifiedBTechMembershipCandidates } from '@/lib/josaa-btech-programme-membership';
import { reviewedInstitutionNames, reviewedSourceMarkerPattern, REVIEWED_SOURCE_DEMO_PATTERN } from '@/lib/reviewed-institution-identity';
import { aggregateLean, findLean, findOneLean } from './base.repository';
import type { Paginated } from '@/types/common';

type CourseIdentity = Pick<CourseDoc,'_id'|'slug'|'name'|'level'|'categoryName'|'status'|'isDeleted'>;
const courseProjection = {slug:1,name:1,level:1,categoryName:1,status:1,isDeleted:1} as const;
const published = {status:'published' as const,isDeleted:{$ne:true}};
const collegePublished = {...PUBLIC_COLLEGE_FILTER,isDeleted:{$ne:true}};
const idPattern=/^[a-f0-9]{24}$/i;
type Target = {id:Types.ObjectId;level:string;names?:readonly string[]};
type Scope = {family?:DegreeFamily;targets:Target[];suppressionIds:Types.ObjectId[];rootId:Types.ObjectId};

export type CourseDirectoryEvidence = {kind:'active-programme'} | {
    kind:'official-josaa-reference'; sourceUrl:string;programmeCount:number;cycle:'2026–27'
};
type DirectoryRow=CollegeDoc&{courseDirectoryEvidence?:CourseDirectoryEvidence};
export type DegreeFamilyDirectoryCount={rootId:string;label:string;active:number;officialReferences:number;total:number};

const allFamilySlugs=DEGREE_FAMILIES.flatMap(f=>[f.root.slug,...f.members.map(m=>m.slug)]);
const candidates=getVerifiedBTechMembershipCandidates();
const candidateKey=(c:{name:string;city:string;state:string;ownership:string})=>JSON.stringify([c.name,c.city,c.state,c.ownership]);
const identityKeys=candidates.flatMap(candidate=>reviewedInstitutionNames({...candidate,website:candidate.officialWebsite}).map(name=>[candidateKey({...candidate,name}),candidate] as const));
const candidateByIdentity=new Map(identityKeys);
// Every reviewed alias must retain a unique identity fingerprint; the source
// matcher additionally checks canonical website and exact source marker.
const sourceCandidates=candidateByIdentity.size===identityKeys.length&&identityKeys.length<=100?candidates:[];
/** Version public cache keys on reviewed maps, including same-day source revisions. */
export const directoryMembershipVersion=createHash('sha256').update(JSON.stringify([DEGREE_FAMILIES,sourceCandidates,identityKeys,'reviewed-marker-compatibility-v2+scalar-active-membership-v1'])).digest('hex');

/** Query equality in MongoDB accepts array members. Public membership
 * requires a literal published Course and scalar course identity fields.
 * Legacy absent/null deletion markers remain accepted, as do false. */
function scalarPublishedCourse(row:CourseIdentity): boolean {
    return row._id instanceof Types.ObjectId && row.status==='published'
        && (row.isDeleted===false||row.isDeleted===undefined||row.isDeleted===null)
        && [row.slug,row.name,row.level,row.categoryName].every(value=>typeof value==='string');
}
function scopeFromCourse(course:CourseIdentity, related:CourseIdentity[]):Scope {
    const family=degreeFamilyRoot(course);
    if(!family)return {targets:[{id:course._id,level:course.level}],suppressionIds:[course._id],rootId:course._id};
    const members=related.flatMap(row=>{
        const member=degreeFamilyMember(row,family);
        return member&&scalarPublishedCourse(row)
            ? [{id:row._id,level:member.level,names:member.relationNames}] : [];
    });
    // Suppress a source-only fallback when an editor already has ANY row for
    // this degree family (including inactive/archived or a stale course id).
    const suppressionIds=[course._id,...related.filter(row=>family.members.some(member=>member.slug===row.slug)).map(row=>row._id)];
    return {family,rootId:course._id,targets:[{id:course._id,level:course.level,names:family.root.relationNames},...members],suppressionIds};
}

async function readScope(courseId:string):Promise<Scope|null>{
    if(!idPattern.test(courseId))return null;
    const selected=await findOneLean<CourseDoc>(Course,{_id:new Types.ObjectId(courseId),...published},{projection:courseProjection});
    if(!selected||!scalarPublishedCourse(selected))return null;
    const family=degreeFamilyRoot(selected);
    // One bounded exact slug lookup; never scan the catalogue by prefix.
    const related=family?await findLean<CourseDoc>(Course,{slug:{$in:family.members.map(row=>row.slug)}},{limit:family.members.length,projection:courseProjection}):[];
    return scopeFromCourse(selected,related);
}
async function readFamilyScopes():Promise<Scope[]>{
    const rows=await findLean<CourseDoc>(Course,{slug:{$in:allFamilySlugs}},{limit:allFamilySlugs.length,projection:courseProjection});
    return rows.filter(row=>scalarPublishedCourse(row)&&degreeFamilyRoot(row)).map(row=>scopeFromCourse(row,rows));
}

/** Indexed equality remains in the outer $match for selection. The
 * expression adds scalar type checks before a join, count, grouping or limit. */
function scalarActiveRelation() {
    return {$and:[
        {$eq:['$status','active']},
        ...['college','course'].map(field=>({$eq:[{$type:'$'+field},'objectId']})),
        ...['level','courseName','collegeName','collegeSlug'].map(field=>({$eq:[{$type:'$'+field},'string']})),
    ]};
}
function scalarPublishedIdentity(fields:readonly string[]) {
    return {$and:[
        {$eq:['$status','published']},
        {$in:[{$type:'$isDeleted'},['missing','null','bool']]},
        ...fields.map(field=>({$eq:[{$type:'$'+field},'string']})),
    ]};
}
function relationMatch(targets:Target[]){
    return {status:'active',$expr:scalarActiveRelation(),$or:targets.map(target=>({
        course:target.id,level:target.level,...(target.names?{courseName:{$in:[...target.names]}}:{}),
    }))};
}
function identityJoin(filter:FilterQuery<CollegeDoc>,projection:Record<string,unknown>):PipelineStage[]{
    return [
        {$lookup:{from:College.collection.name,localField:'college',foreignField:'_id',as:'institution',pipeline:[
            {$match:{$and:[filter,{$expr:scalarPublishedIdentity(['name','slug'])}]}},{$project:projection},
        ]}},
        {$unwind:'$institution'},
        {$match:{$expr:{$and:[{$eq:['$collegeName','$institution.name']},{$eq:['$collegeSlug','$institution.slug']}]}}},
    ];
}

function sourceCandidateMatch(){
    return sourceCandidates.map(candidate=>({
        name:{$in:reviewedInstitutionNames({...candidate,website:candidate.officialWebsite})},cityName:candidate.city,stateName:candidate.state,ownership:candidate.ownership,
        'contact.website':candidate.officialWebsite,
        dataSourceNote:{$regex:reviewedSourceMarkerPattern(candidate.sourceId,candidate.exactSourceMarker),$not:REVIEWED_SOURCE_DEMO_PATTERN},
    }));
}
function sourceOnlyStages(scope:Scope,filter:FilterQuery<CollegeDoc>,projection:Record<string,unknown>):PipelineStage[]{
    if(scope.family?.root.slug!=='b-tech'||!sourceCandidates.length)return [];
    return [
        {$match:{$and:[filter,{isDeleted:false,$or:sourceCandidateMatch(),
            // Mongo query equality/regex can also match array elements. A
            // malformed stored fingerprint must fail the same scalar checks
            // as the public profile's exact TypeScript identity matcher.
            $expr:{$and:[{$eq:['$status','published']},{$eq:['$isDeleted',false]},
                ...['name','cityName','stateName','ownership','contact.website','dataSourceNote'].map(key=>({$eq:[{$type:'$'+key},'string']}))]},
        }]}},
        {$lookup:{from:CollegeCourse.collection.name,localField:'_id',foreignField:'college',as:'storedFamilyRelation',pipeline:[
            {$match:{course:{$in:scope.suppressionIds}}},{$limit:1},{$project:{_id:1}},
        ]}},
        {$match:{'storedFamilyRelation.0':{$exists:false}}},
        {$project:projection},
    ];
}

/** Mongoose casts ordinary find filters; aggregation pipelines do not.
 * Explicitly cast the only resolved reference fields so filtered results
 * cannot silently differ from the plain directory. */
function castCollegeFilter(filter:FilterQuery<CollegeDoc>):FilterQuery<CollegeDoc>|null{
    const result={...filter,...collegePublished,$nor:filter.$nor??collegePublished.$nor};
    for(const key of ['state','city','categories','examsAccepted'] as const){
        const value=result[key];
        if(value===undefined)continue;
        if(typeof value!=='string'||!idPattern.test(value))return null;
        result[key]=new Types.ObjectId(value);
    }
    return result;
}
function samePage(value:number|undefined,fallback:number){
    const n=Math.floor(Number(value));
    return Number.isFinite(n)?Math.max(1,n):fallback;
}
function empty(page:number,pageSize:number):Paginated<DirectoryRow>{
    return {items:[],total:0,page,pageSize,totalPages:1,hasNext:false,hasPrev:page>1};
}

/** An indexed active relation and a bounded, exact issuer-reference lane feed
 * ONE distinct-institution aggregation, filter, sort, count and page. No
 * College.courses array inference and no unbounded list of college ids. */
export async function listCourseDirectoryColleges(
    courseId:string,filter:FilterQuery<CollegeDoc>,sort:Record<string,1|-1>,
    projection:ProjectionType<CollegeDoc>,pageInput?:number,pageSizeInput?:number,
):Promise<Paginated<DirectoryRow>>{
    const page=Math.min(10_000,samePage(pageInput,1)),pageSize=Math.min(siteConfig.pagination.maxLimit,samePage(pageSizeInput,siteConfig.pagination.listing));
    const scope=await readScope(courseId);
    const collegeFilter=castCollegeFilter(filter);
    if(!scope||!collegeFilter)return empty(page,pageSize);
    // The projection used by the normal directory is inclusion-only.
    const projected=typeof projection==='object'&&projection?projection as Record<string,unknown>:{name:1,slug:1,cityName:1,stateName:1,ownership:1};
    const joined={...projected,name:1,slug:1,cityName:1,stateName:1,ownership:1,...Object.fromEntries(Object.keys(sort).map(key=>[key,1]))};
    const sourceStages=sourceOnlyStages(scope,collegeFilter,joined);
    const pipeline:PipelineStage[]=[
        {$match:relationMatch(scope.targets)},
        ...identityJoin(collegeFilter,joined),
        {$project:{_id:'$college',institution:1,kind:{$literal:'active-programme'}}},
        ...(sourceStages.length?[{$unionWith:{coll:College.collection.name,pipeline:[
            ...sourceStages,{$project:{_id:1,institution:'$$ROOT',kind:{$literal:'official-josaa-reference'}}},
        ]}} as PipelineStage]:[]),
        {$group:{_id:'$_id',institution:{$first:'$institution'},kind:{$first:'$kind'}}},
        {$replaceRoot:{newRoot:{$mergeObjects:['$institution',{courseEvidenceKind:'$kind'}]}}},
        {$facet:{
            items:[{$sort:{...sort,_id:1}},{$skip:(page-1)*pageSize},{$limit:pageSize},{$project:{...projected,name:1,cityName:1,stateName:1,ownership:1,courseEvidenceKind:1}}],
            totals:[{$count:'total'}],
        }},
    ];
    const [row]=await aggregateLean<{items:(CollegeDoc&{courseEvidenceKind:'active-programme'|'official-josaa-reference'})[];totals:{total:number}[]}>(CollegeCourse,pipeline);
    if(!row)return empty(page,pageSize);
    const items=row.items.map(({courseEvidenceKind,...college})=>{
        const candidate=courseEvidenceKind==='official-josaa-reference'?candidateByIdentity.get(candidateKey({name:college.name,city:college.cityName,state:college.stateName,ownership:college.ownership})):undefined;
        const courseDirectoryEvidence:CourseDirectoryEvidence|undefined=candidate
            ? {kind:'official-josaa-reference',sourceUrl:candidate.sourceUrl,programmeCount:candidate.programmeCount,cycle:'2026–27'}
            : courseEvidenceKind==='active-programme'?{kind:'active-programme'}:undefined;
        return {...college,courseDirectoryEvidence} as DirectoryRow;
    });
    const total=row.totals[0]?.total??0,totalPages=Math.max(1,Math.ceil(total/pageSize));
    return {items,total,page,pageSize,totalPages,hasNext:page<totalPages,hasPrev:page>1};
}

/** Batch all reviewed family counts in a single aggregation. Active and
 * official historical-reference lanes do not double-count institutions. */
export async function listDegreeFamilyDirectoryCounts():Promise<DegreeFamilyDirectoryCount[]>{
    const scopes=await readFamilyScopes();
    if(!scopes.length)return [];
    const branches=scopes.map(scope=>({case:{$in:['$course',scope.targets.map(t=>t.id)]},then:scope.family!.root.slug}));
    const btech=scopes.find(scope=>scope.family?.root.slug==='b-tech');
    const sourceStages=btech?sourceOnlyStages(btech,collegePublished,{_id:1}):[];
    const pipeline:PipelineStage[]=[
        {$match:relationMatch(scopes.flatMap(scope=>scope.targets))},
        ...identityJoin(collegePublished,{name:1,slug:1}),
        {$project:{college:1,family:{$switch:{branches,default:null}},active:{$literal:1}}},
        ...(sourceStages.length?[{$unionWith:{coll:College.collection.name,pipeline:[
            ...sourceStages,{$project:{college:'$_id',family:{$literal:'b-tech'},active:{$literal:0}}},
        ]}} as PipelineStage]:[]),
        {$group:{_id:{family:'$family',college:'$college'},active:{$max:'$active'}}},
        {$group:{_id:'$_id.family',active:{$sum:'$active'},total:{$sum:1}}},
    ];
    const rows=await aggregateLean<{_id:string;active:number;total:number}>(CollegeCourse,pipeline);
    const bySlug=new Map(rows.map(row=>[row._id,row]));
    return scopes.map(scope=>{
        const row=bySlug.get(scope.family!.root.slug),total=row?.total??0,active=row?.active??0;
        return {rootId:String(scope.rootId),label:scope.family!.label,active,officialReferences:total-active,total};
    });
}

/** Directory index and sitemap advertise exact courses with an eligible
 * published active relation, plus reviewed family roots with nonzero counts. */
export async function listOfferedDirectoryCourseIds():Promise<unknown[]>{
    const [exact,families]=await Promise.all([
        aggregateLean<{_id:Types.ObjectId}>(CollegeCourse,[
            {$match:{status:'active',$expr:scalarActiveRelation()}},
            ...identityJoin(collegePublished,{name:1,slug:1}),
            {$lookup:{from:Course.collection.name,localField:'course',foreignField:'_id',as:'qualification',pipeline:[
                {$match:{$and:[published,{$expr:scalarPublishedIdentity(['name','slug','level','categoryName'])}]}},{$project:{level:1}},
            ]}},
            {$unwind:'$qualification'},
            {$match:{$expr:{$eq:['$level','$qualification.level']}}},
            {$group:{_id:'$course'}},
        ]),
        listDegreeFamilyDirectoryCounts(),
    ]);
    const familyRootIds=new Set(families.map(row=>row.rootId));
    return [...new Set([...exact.map(row=>String(row._id)).filter(id=>!familyRootIds.has(id)),...families.filter(row=>row.total>0).map(row=>row.rootId)])];
}
