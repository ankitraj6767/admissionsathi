import {z} from 'zod';
import source from '../../data/verified/medical-admission-routes-2026-27.json';
import {VERIFIED_MEDICAL_ROUTE_IDENTITIES} from './medical-admission-route-identities';
export const MEDICAL_ADMISSION_ROUTES_PATH='/medical-admission-routes';
export const MEDICAL_LEVELS=['UG medical','UG dental','PG medical','PG dental'] as const;
export const MEDICAL_EXAMS=['NEET UG','NEET PG','NEET MDS','INI-CET'] as const;
export const MEDICAL_AUTHORITIES=['MCC central','State / institution','INI-CET allocation'] as const;
const entry=z.object({
    id:z.enum(Object.keys(VERIFIED_MEDICAL_ROUTE_IDENTITIES) as [keyof typeof VERIFIED_MEDICAL_ROUTE_IDENTITIES,...(keyof typeof VERIFIED_MEDICAL_ROUTE_IDENTITIES)[]]),
    nirfId:z.string().regex(/^IR-[A-Z]-[A-Z]-\d+$/),institution:z.string().min(1).max(150),city:z.string().min(1).max(80),website:z.string().url(),programme:z.string().min(1).max(80),level:z.enum(MEDICAL_LEVELS),
    exam:z.enum(MEDICAL_EXAMS),cycle:z.enum(['2026–27','January 2027']),authority:z.enum(MEDICAL_AUTHORITIES),scope:z.string().min(1).max(120),source:z.string().url(),portal:z.string().url(),reference:z.string().min(1).max(200),note:z.string().min(1).max(500),
}).strict();
const schema=z.object({
    reviewedOn:z.literal('2026-12-26'),
    mccUgBulletin:z.literal('https://mcc.nic.in/document/revised-ug-counselling-2026-information-bulletin-dated-20-08-2026/'),
    mccUgPortal:z.literal('https://mcc.nic.in/ug-medical-counselling/'),
    mccPgPortal:z.literal('https://mcc.nic.in/pg-medical-counselling/'),
    mccMdsPortal:z.literal('https://mcc.nic.in/mds-counselling/'),
    iniPartA:z.literal('https://jipmer.edu.in/sites/default/files/3_Prospectus%20Part%20A_January%202027%20Session.pdf'),
    iniPortal:z.literal('https://www.aiimsexams.ac.in/'),
    entries:z.array(entry).length(Object.keys(VERIFIED_MEDICAL_ROUTE_IDENTITIES).length),
}).strict();
export type MedicalAdmissionRoute=z.infer<typeof entry>;
export function parseMedicalAdmissionRoutes(input:unknown){
    const parsed=schema.parse(input),seen=new Set<string>();
    for(const e of parsed.entries){
        const actual=[e.nirfId,e.programme,e.level,e.exam,e.cycle,e.authority,e.scope,e.source,e.portal,e.institution,e.website];
        const expected=VERIFIED_MEDICAL_ROUTE_IDENTITIES[e.id];
        if(seen.has(e.id)||expected.some((v,i)=>v!==actual[i]))throw new Error('Medical admission route source or identity mismatch');
        if(e.level.startsWith('UG')!== (e.exam==='NEET UG') || (e.exam==='INI-CET')!==(e.authority==='INI-CET allocation') || (e.exam==='INI-CET')!==(e.cycle==='January 2027') || (e.exam==='NEET MDS'&&e.level!=='PG dental') || (e.exam==='NEET PG'&&e.level!=='PG medical'))throw new Error('Invalid entrance exam, programme level or authority');
        seen.add(e.id);
    }
    return parsed;
}
export const medicalRouteData=parseMedicalAdmissionRoutes(source);
export type MedicalRouteFilters={query:string;level:'all'|MedicalAdmissionRoute['level'];exam:'all'|MedicalAdmissionRoute['exam'];authority:'all'|MedicalAdmissionRoute['authority']};
export const DEFAULT_MEDICAL_FILTERS:MedicalRouteFilters={query:'',level:'all',exam:'all',authority:'all'};
export function filterMedicalRoutes(entries:MedicalAdmissionRoute[],filters:MedicalRouteFilters){
    const terms=filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return entries.filter(e=>(filters.level==='all'||e.level===filters.level)&&(filters.exam==='all'||e.exam===filters.exam)&&(filters.authority==='all'||e.authority===filters.authority)&&terms.every(t=>[e.id,e.institution,e.city,e.programme,e.scope].join(' ').toLowerCase().includes(t)));
}
