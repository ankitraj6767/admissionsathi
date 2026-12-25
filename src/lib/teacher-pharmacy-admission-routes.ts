import {z} from 'zod';
import source from '../../data/verified/teacher-pharmacy-admission-routes.json';
import {VERIFIED_TEACHER_PHARMACY_ROUTES} from './teacher-pharmacy-route-identities';
export const TEACHER_PHARMACY_PATH='/teacher-pharmacy-admission-routes';
export const COURSE_SECTORS=['Teacher education','Pharmacy'] as const;
export const COURSE_LEVELS=['Integrated teacher education','Standalone B.Ed.','M.Ed.','First-year pharmacy','Lateral-entry pharmacy'] as const;
export const COURSE_ROUTES=['NCET','CUET PG','CUET UG','University entrance test','BITSAT','MET','PU-CET UG','Diploma merit'] as const;
const entry=z.object({
    id:z.enum(Object.keys(VERIFIED_TEACHER_PHARMACY_ROUTES) as [keyof typeof VERIFIED_TEACHER_PHARMACY_ROUTES,...(keyof typeof VERIFIED_TEACHER_PHARMACY_ROUTES)[]]),
    nirfId:z.string().regex(/^IR-[A-Z]-[A-Z]-\d+$/),institution:z.string().min(1).max(150),city:z.string().min(1).max(80),website:z.string().url(),
    programme:z.string().min(1).max(130),sector:z.enum(COURSE_SECTORS),level:z.enum(COURSE_LEVELS),route:z.enum(COURSE_ROUTES),authority:z.enum(['University admission','State / centralized admission']),cycle:z.enum(['2026–27','2027–28']),
    source:z.string().url(),programmeSource:z.string().url(),portal:z.string().url(),reference:z.string().min(1).max(250),note:z.string().min(1).max(500),
}).strict();
const schema=z.object({
    reviewedOn:z.literal('2026-12-26'),ncetPortal:z.literal('https://exams.nta.nic.in/ncet/'),ncetNotice:z.literal('https://nta.ac.in/Download/Notice/Notice_20260604181537.pdf'),
    goaFirstYearPolicy:z.literal('https://dte.goa.gov.in/sites/default/files/advt03112025a.pdf'),entries:z.array(entry).length(Object.keys(VERIFIED_TEACHER_PHARMACY_ROUTES).length),
}).strict();
export type TeacherPharmacyRoute=z.infer<typeof entry>;
export function parseTeacherPharmacyRoutes(input:unknown){
    const parsed=schema.parse(input),seen=new Set<string>();
    for(const e of parsed.entries){
        const actual=[e.nirfId,e.institution,e.city,e.website,e.programme,e.sector,e.level,e.route,e.authority,e.cycle,e.source,e.programmeSource,e.portal];
        if(seen.has(e.id)||VERIFIED_TEACHER_PHARMACY_ROUTES[e.id].some((v,i)=>v!==actual[i]))throw new Error('Verified admission route identity or scope mismatch');
        const teacher=['Integrated teacher education','Standalone B.Ed.','M.Ed.'].includes(e.level);
        if(teacher!==(e.sector==='Teacher education')|| (e.route==='NCET')!==(e.level==='Integrated teacher education') || (e.route==='Diploma merit')!==(e.level==='Lateral-entry pharmacy'))throw new Error('Invalid route/qualification association');
        seen.add(e.id);
    }
    return parsed;
}
export const teacherPharmacyData=parseTeacherPharmacyRoutes(source);
export type TeacherPharmacyFilters={query:string;sector:'all'|TeacherPharmacyRoute['sector'];level:'all'|TeacherPharmacyRoute['level'];route:'all'|TeacherPharmacyRoute['route'];cycle:'all'|TeacherPharmacyRoute['cycle']};
export const DEFAULT_TEACHER_PHARMACY_FILTERS:TeacherPharmacyFilters={query:'',sector:'all',level:'all',route:'all',cycle:'all'};
export function filterTeacherPharmacyRoutes(entries:TeacherPharmacyRoute[],filters:TeacherPharmacyFilters){
    const terms=filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return entries.filter(e=>(filters.sector==='all'||e.sector===filters.sector)&&(filters.level==='all'||e.level===filters.level)&&(filters.route==='all'||e.route===filters.route)&&(filters.cycle==='all'||e.cycle===filters.cycle)&&terms.every(t=>[e.id,e.institution,e.city,e.programme,e.route].join(' ').toLowerCase().includes(t)));
}
