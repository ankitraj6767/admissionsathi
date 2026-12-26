import {z} from 'zod';
import manifest from '../../data/verified/government-agriculture-nirf-placement-evidence-1.json';
import identities from '../../data/verified/official-institution-identities-5.json';
const text=(n:number)=>z.string().trim().min(1).max(n);
const count=z.number().int().nonnegative().max(1000000);
const cohort=z.object({programmeGroup:z.enum(['UG 3 years','UG 4 years','UG 5 years','PG 2 years']),
    graduationAcademicYear:z.enum(['2020-21','2021-22','2024-25']),graduatingInMinimumTime:count,placed:count,medianAnnualSalaryInr:z.null(),
    selectedForHigherStudies:count,placementSharePercent:z.number().min(0).max(100),
    placementShareDenominator:z.literal('graduates in minimum stipulated time (same NIRF programme group and graduating academic year)'),
    medianStatus:z.enum(['not-applicable-zero-placed','withheld-period-not-stated']),tableLocator:text(250),notes:text(500)}).strict();
const schema=z.object({schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-26'),scope:text(300),institutions:z.array(z.object({
    sourceId:z.string().regex(/^issuer-[a-z0-9-]+$/),institutionName:text(220),city:text(120),state:text(100),ownership:z.literal('Government'),
    officialWebsite:z.string().url(),submissionInstituteId:z.string().regex(/^IR-[OG]-U-\d{4}$/),
    sourceCategory:z.enum(['Overall','Agriculture and Allied Sectors']),sourceScope:text(450),
    submissionEdition:z.union([z.literal(2023),z.literal(2026)]),sourceUrl:z.string().url(),cohorts:z.array(cohort).min(1).max(6)
}).strict()).length(4)}).strict();
export type GovernmentAgriculturePlacementEvidence=z.infer<typeof schema>['institutions'][number];
function safeUrl(raw:string):URL|null{try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}}
function domain(u:URL){return u.hostname.replace(/^www\./,'');}
function sameIssuer(a:string,b:string){
    const x=safeUrl(a),y=safeUrl(b);
    return Boolean(x&&y&&(domain(x)===domain(y)||domain(x).endsWith('.'+domain(y))));
}
function sameSite(a?:string|null,b?:string|null){
    if(!a||!b)return false;
    const x=safeUrl(a),y=safeUrl(b);
    return Boolean(x&&y&&!x.hash&&!y.hash&&domain(x)===domain(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
export function validateGovernmentAgriculturePlacementEvidence(input:unknown){
    const data=schema.parse(input),expected=schema.parse(manifest);
    if(JSON.stringify(data)!==JSON.stringify(expected))throw new Error('Unreviewed institution placement snapshot');
    const seen=new Set<string>(),submissionIds=new Set<string>();
    for(const row of data.institutions){
        const matches=identities.institutions.filter(i=>i.sourceId===row.sourceId),id=matches[0];
        if(!id||matches.length!==1||seen.has(row.sourceId)||submissionIds.has(row.submissionInstituteId)||row.institutionName!==id.name||row.city!==id.city
            ||row.state!==id.state||row.ownership!==id.ownership||row.officialWebsite!==id.website||!sameIssuer(row.sourceUrl,id.website))throw new Error('Unreviewed campus ownership or issuer');
        seen.add(row.sourceId);submissionIds.add(row.submissionInstituteId);
        const prefix=row.sourceCategory==='Overall'?'IR-O-':'IR-G-';
        if(!row.submissionInstituteId.startsWith(prefix))throw new Error('NIRF submission category mismatch');
        const groups=new Set<string>();
        for(const c of row.cohorts){
            if(groups.has(c.programmeGroup)||c.graduationAcademicYear!==(row.submissionEdition===2026?'2024-25':c.programmeGroup==='PG 2 years'?'2020-21':'2021-22')
                ||c.graduatingInMinimumTime<=0||c.placed>c.graduatingInMinimumTime||c.selectedForHigherStudies>c.graduatingInMinimumTime
                ||c.placementSharePercent!==Math.round(c.placed/c.graduatingInMinimumTime*10000)/100
                ||c.medianStatus!==(c.placed===0?'not-applicable-zero-placed':'withheld-period-not-stated'))
                throw new Error('Invalid historical placement cohort or inferred salary denominator');
            groups.add(c.programmeGroup);
        }
    }
    if(data.institutions.flatMap(r=>r.cohorts).length!==10)throw new Error('Incomplete reviewed cohort snapshot');
    return data;
}
let reviewed:ReturnType<typeof validateGovernmentAgriculturePlacementEvidence>|null=null;
try{reviewed=validateGovernmentAgriculturePlacementEvidence(manifest);}catch{/* fail closed */}
type College={name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null;
    placement?:{highestPackage?:number|null;averagePackage?:number|null;medianPackage?:number|null;placementPercentage?:number|null;topRecruiters?:readonly string[]|null;summaryHtml?:string|null}|null};
export function getGovernmentAgriculturePlacementFallback(c:College):GovernmentAgriculturePlacementEvidence|null{
    if(!reviewed||c.status!=='published'||c.isDeleted!==false)return null;
    const p=c.placement;
    if(p&&([p.highestPackage,p.averagePackage,p.medianPackage,p.placementPercentage].some(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0)
        ||p.summaryHtml?.trim()||p.topRecruiters?.some(x=>x.trim())))return null;
    const matches=reviewed.institutions.filter(row=>{
        const ids=identities.institutions.filter(i=>i.sourceId===row.sourceId),id=ids[0];
        return ids.length===1&&id&&c.name===row.institutionName&&c.cityName===row.city&&c.stateName===row.state&&c.ownership===row.ownership
            &&sameSite(c.contact?.website,row.officialWebsite)
            &&c.dataSourceNote==='Official institution identity ('+row.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.';
    });
    return matches.length===1?matches[0]!:null;
}
