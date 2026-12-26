import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/josaa-2026-btech-programme-membership.json';
import ranked1 from '../../data/verified/nirf-2025-cohort.json';
import ranked2 from '../../data/verified/nirf-2025-cohort-2.json';
import ranked3 from '../../data/verified/nirf-2025-cohort-3.json';
import ranked4 from '../../data/verified/nirf-2025-cohort-4.json';
import ranked5 from '../../data/verified/nirf-2025-cohort-5.json';
import neutral1 from '../../data/verified/official-institution-identities-1.json';
import neutral2 from '../../data/verified/official-institution-identities-2.json';
import neutral3 from '../../data/verified/official-institution-identities-3.json';
import neutral4 from '../../data/verified/official-institution-identities-4.json';
import neutral5 from '../../data/verified/official-institution-identities-5.json';

const base='https://josaa.admissions.nic.in/applicant/seatmatrix/';
const text=(max:number)=>z.string().min(1).max(max);
const sha=z.string().regex(/^[a-f0-9]{64}$/);
const rowSchema=z.object({
    programmeCode:z.string().regex(/^[A-Z0-9]{4}$/),reportedTitle:text(240).refine(t=>t.endsWith(' (4 Years, Bachelor of Technology)')),
    degree:z.literal('Bachelor of Technology'),durationMonths:z.literal(48),
}).strict();
const identitySchema=z.object({
    sourceId:text(100),name:text(220),city:text(120),state:text(120),ownership:z.enum(['Government','Private','Deemed']),
    officialWebsite:z.string().url(),exactSourceMarker:text(400),manifest:text(100),
}).strict();
const groupSchema=z.object({
    identity:identitySchema,josaaInstituteCode:z.string().regex(/^[1-4][0-9]{2}$/),reportedInstituteName:text(240),
    reportedWebsite:text(240),sourceUrl:z.string().url(),sourceSha256:sha,
    admissionRoute:z.enum(['JEE Advanced 2026 and JoSAA 2026','JEE Main 2026 (B.E./B.Tech. paper) and JoSAA 2026']),
    totalDistinctProgrammeCodes:z.number().int().positive().max(70),programmes:z.array(rowSchema).min(1).max(70),
}).strict();
const schema=z.object({
    schemaVersion:z.literal(1),academicCycle:z.literal('2026–27'),retrievedOn:z.literal('2026-12-27'),
    sourceDirectory:z.literal(base+'instituteview.aspx'),directorySha256:sha,routeSource:z.literal('https://josaa.nic.in/josaa/'),
    institutions:z.array(groupSchema).length(64),
}).strict();
const reviewedManifests = {
    'nirf-2025-cohort.json':ranked1.institutions,
    'nirf-2025-cohort-2.json':ranked2.institutions,
    'nirf-2025-cohort-3.json':ranked3.institutions,
    'nirf-2025-cohort-4.json':ranked4.institutions,
    'nirf-2025-cohort-5.json':ranked5.institutions,
    'official-institution-identities-1.json':neutral1.institutions,
    'official-institution-identities-2.json':neutral2.institutions,
    'official-institution-identities-3.json':neutral3.institutions,
    'official-institution-identities-4.json':neutral4.institutions,
    'official-institution-identities-5.json':neutral5.institutions,
} as const;
type ReviewedIdentity={sourceId:string;name:string;city:string;state:string;ownership:string;website:string;rankingSource?:string;governmentSource?:string;locationSource?:string};
const digest='161cf3c20780a411362c6c3f614b98a5d1d2ff87ae1a3e62e66d4d5240550235';
/** Reviewed snapshot of exact award titles, not a current seat or generic degree import. */
export function validateJoSaaBTechMembership(value:unknown){
    const parsed=schema.parse(value);
    if(createHash('sha256').update(JSON.stringify(parsed)).digest('hex')!==digest)throw new Error('Reviewed JoSAA B.Tech snapshot differs');
    const ids=new Set<string>(),codes=new Set<string>();
    let count=0;
    for(const group of parsed.institutions){
        const i=group.identity;
        const source=reviewedManifests[i.manifest as keyof typeof reviewedManifests] as readonly ReviewedIdentity[]|undefined;
        const candidates=source?.filter(r=>r.sourceId===i.sourceId)??[];
        const r=candidates[0];
        if(!r||candidates.length!==1||ids.has(i.sourceId)||codes.has(group.josaaInstituteCode)||
            i.name!==r.name||i.city!==r.city||i.state!==r.state||i.officialWebsite!==r.website||i.ownership!==r.ownership||
            i.exactSourceMarker!==(r.rankingSource?'('+r.sourceId+'): '+r.rankingSource+'.':'Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'.')||
            group.sourceUrl!==base+'InstProfile.aspx?instcd='+group.josaaInstituteCode||
            group.admissionRoute!==(group.josaaInstituteCode.startsWith('1')?'JEE Advanced 2026 and JoSAA 2026':'JEE Main 2026 (B.E./B.Tech. paper) and JoSAA 2026')||
            group.totalDistinctProgrammeCodes<group.programmes.length||
            new Set(group.programmes.map(p=>p.programmeCode)).size!==group.programmes.length||
            new Set(group.programmes.map(p=>p.reportedTitle)).size!==group.programmes.length)throw new Error('Unreviewed JoSAA provider or programme');
        ids.add(i.sourceId);codes.add(group.josaaInstituteCode);count+=group.programmes.length;
    }
    if(count!==554)throw new Error('Reviewed JoSAA programme count mismatch');
    return parsed;
}
const reviewed=validateJoSaaBTechMembership(raw);
export const JOSAA_BTECH_SOURCE_CYCLE=reviewed.academicCycle;
export const JOSAA_BTECH_SOURCE_REVIEWED_ON=reviewed.retrievedOn;
export type JoSaaBTechGroup=z.infer<typeof groupSchema>;
type CollegeIdentity={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;status?:string;isDeleted?:boolean;ownership?:string|null;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function matchJoSaaBTechProgrammes(college:CollegeIdentity):JoSaaBTechGroup|null {
    if(!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return null;
    const matches=reviewed.institutions.filter(({identity:i})=>college.name===i.name&&college.cityName===i.city&&college.stateName===i.state&&college.contact?.website===i.officialWebsite&&college.ownership===i.ownership&&college.dataSourceNote!.includes(i.exactSourceMarker));
    return matches.length===1?structuredClone(matches[0]):null;
}
/** Bounded, immutable candidates for exact canonical public profile matching. Historical issuer evidence only. */
export function getVerifiedBTechMembershipCandidates() {
    return Object.freeze(reviewed.institutions.map(g=>Object.freeze({
        sourceId:g.identity.sourceId,name:g.identity.name,city:g.identity.city,state:g.identity.state,
        officialWebsite:g.identity.officialWebsite,exactSourceMarker:g.identity.exactSourceMarker,
        ownership:g.identity.ownership,programmeCount:g.programmes.length,sourceUrl:g.sourceUrl,
    })));
}
