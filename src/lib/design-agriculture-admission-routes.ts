import {z} from 'zod';
import source from '../../data/verified/design-agriculture-admission-routes.json';
import {VERIFIED_DESIGN_AGRICULTURE_ROUTES} from './design-agriculture-route-identities';
export const DESIGN_AGRICULTURE_PATH='/design-agriculture-admission-routes';
export const DESIGN_AGRI_SECTORS=['Design','Architecture & planning','Agriculture','Veterinary science','Food & dairy technology'] as const;
export const DESIGN_AGRI_EXAMS=['UCEED','NATA','JEE Main Paper IIA','JEE Main Paper IIB','JEE Main Paper I','JEE Main','NEET','NEET UG','CUET','CUET (ICAR-UG)','University application (test not specified)'] as const;
export const DESIGN_AGRI_AUTHORITIES=['UCEED joint allocation','Institution admission','State / centralized admission','JoSAA / CSAB','University common application'] as const;
const entry=z.object({
    id:z.enum(Object.keys(VERIFIED_DESIGN_AGRICULTURE_ROUTES) as [keyof typeof VERIFIED_DESIGN_AGRICULTURE_ROUTES,...(keyof typeof VERIFIED_DESIGN_AGRICULTURE_ROUTES)[]]),
    nirfId:z.string().regex(/^IR-[A-Z]-[A-Z]-\d+$/),institution:z.string().min(1).max(160),city:z.string().min(1).max(80),website:z.string().url(),program:z.string().min(1).max(120),
    sector:z.enum(DESIGN_AGRI_SECTORS),exam:z.enum(DESIGN_AGRI_EXAMS),authority:z.enum(DESIGN_AGRI_AUTHORITIES),scope:z.string().min(1).max(150),cycle:z.enum(['2026–27','2027–28']),
    source:z.string().url(),secondarySource:z.string().url(),portal:z.string().url(),reference:z.string().min(1).max(200),note:z.string().min(1).max(500),
}).strict();
const schema=z.object({reviewedOn:z.literal('2026-12-26'),uceedPortal:z.literal('https://www.uceed.iitb.ac.in/2027/'),josaaRules:z.literal('https://josaa.nic.in/information-bulletin/'),icarBulletin:z.literal('https://icar.gov.in/sites/default/files/Circulars/CUET%20%28ICAR-UG%29%202026_IB_20260114.pdf'),entries:z.array(entry).length(Object.keys(VERIFIED_DESIGN_AGRICULTURE_ROUTES).length)}).strict();
export type DesignAgriRoute=z.infer<typeof entry>;
export function parseDesignAgriRoutes(input:unknown){
    const result=schema.parse(input),seen=new Set<string>();
    for(const e of result.entries){
        const actual=[e.nirfId,e.institution,e.city,e.website,e.program,e.sector,e.exam,e.authority,e.scope,e.cycle,e.source,e.secondarySource,e.portal];
        if(seen.has(e.id)||VERIFIED_DESIGN_AGRICULTURE_ROUTES[e.id].some((value,index)=>value!==actual[index]))throw new Error('Verified source route identity or scope mismatch');
        if((e.exam==='JEE Main Paper IIA'&&e.program!=='B.Arch.')||(e.exam==='JEE Main Paper IIB'&&e.program!=='B.Planning')||(e.authority==='UCEED joint allocation'&&e.cycle!=='2027–28'))throw new Error('Mismatched qualification route');
        seen.add(e.id);
    }
    return result;
}
export const designAgriData=parseDesignAgriRoutes(source);
export type DesignAgriFilters={query:string;sector:'all'|DesignAgriRoute['sector'];exam:'all'|DesignAgriRoute['exam'];authority:'all'|DesignAgriRoute['authority'];cycle:'all'|DesignAgriRoute['cycle']};
export const DEFAULT_DESIGN_AGRI_FILTERS:DesignAgriFilters={query:'',sector:'all',exam:'all',authority:'all',cycle:'all'};
export function filterDesignAgriRoutes(entries:DesignAgriRoute[],filters:DesignAgriFilters){
    const terms=filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return entries.filter(e=>(filters.sector==='all'||e.sector===filters.sector)&&(filters.exam==='all'||e.exam===filters.exam)&&(filters.authority==='all'||e.authority===filters.authority)&&(filters.cycle==='all'||e.cycle===filters.cycle)&&terms.every(t=>[e.id,e.institution,e.city,e.program,e.scope].join(' ').toLowerCase().includes(t)));
}
