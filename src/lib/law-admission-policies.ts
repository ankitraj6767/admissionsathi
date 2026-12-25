import {z} from 'zod';
import manifest from '../../data/verified/law-admission-policies-2027.json';
export const LAW_POLICIES_PATH='/law-admission-policies';
const CLAT_ROOT='https://clat2027.consortiumofnlus.ac.in/clat-2027/';
const ROSTER=CLAT_ROOT+'participating_universities.html';
const AILET='https://nationallawuniversitydelhi.in/';
const GNLU='https://gnlu.ac.in/Content/gnlu/pdf/admission-2027-28/GNLU%20Final%20Brochure%20for%20CLAT%202027-28%20for%20GNLU%20Gandhinagar%20and%20GNLU%20Silvassa.pdf';
const NLUO=CLAT_ROOT+'nlus/brochure/NLUO.pdf';
export const LAW_EXAMS=['CLAT','AILET'] as const;
export const LAW_LEVELS=['UG','PG'] as const;
export const LAW_SOURCE_TYPES=['Current programme brochure','Current counselling notice','Current roster + programme reference'] as const;
const identities={
    nlsiu:{route:ROSTER,sources:['https://www.nls.ac.in/programme/ba-llb-hons/','https://www.nls.ac.in/programme/llm/']},
    nalsar:{route:ROSTER,sources:['https://nalsar.ac.in/programmes/undergraduate-study-in-law/','https://nalsar.ac.in/programmes/postgraduate-study-in-law/']},
    wbnujs:{route:ROSTER,sources:['https://www.nujs.edu/home/admissions/undergraduate-programme5-year-b-a-ll-b-hons/']},
    hnlu:{route:ROSTER,sources:['https://hnlu.ac.in/wp-content/uploads/2021/01/Ordinance_B.A.LL_.B.Hons_..pdf','https://hnlu.ac.in/wp-content/uploads/2021/01/Ordinance_One_Year_LL.M.Trimester.pdf']},
    gnlu:{route:GNLU,sources:[GNLU+'#page=4']},
    nluo:{route:NLUO,sources:[NLUO+'#page=14',NLUO+'#page=15']},
    cnlu:{route:ROSTER,sources:['https://cnlu.ac.in/wp-content/uploads/2025/05/Revised-Academic-Regulations-for-2022-27-2023-28.pdf']},
    nusrl:{route:ROSTER,sources:['https://nusrlranchi.ac.in/ug_course_description/']},
    tnnlu:{route:ROSTER,sources:['https://www.tnnlu.ac.in/Course/Undergraduate-Programmes']},
    'nlu-delhi':{route:AILET+'notification/Counselling_Invitees_AILET_2027.pdf',sources:[AILET+'faq.html']},
};
const programme=z.object({level:z.enum(LAW_LEVELS),name:z.string().min(1).max(100),source:z.string().url()}).strict();
const entry=z.object({id:z.enum(Object.keys(identities) as [keyof typeof identities,...(keyof typeof identities)[]]),institution:z.string().min(1).max(120),city:z.string().min(1).max(60),exam:z.enum(LAW_EXAMS),cycle:z.literal('2027–28'),sourceType:z.enum(LAW_SOURCE_TYPES),routeSource:z.string().url(),programmes:z.array(programme).min(1).max(3),note:z.string().min(1).max(500)}).strict();
const schema=z.object({reviewedOn:z.literal('2026-12-26'),cycle:z.literal('2027–28'),clatRoster:z.literal(ROSTER),clatUg:z.literal(CLAT_ROOT+'ug-instructions.html'),clatPg:z.literal(CLAT_ROOT+'pg-instructions.html'),clatFaq:z.literal(CLAT_ROOT+'FAQs.html'),ailetPortal:z.literal(AILET),ailetFaq:z.literal(AILET+'faq.html'),ailetInvitation:z.literal(AILET+'notification/Counselling_Invitees_AILET_2027.pdf'),entries:z.array(entry).length(10)}).strict();
export type LawPolicy=z.infer<typeof entry>;
export function parseLawPolicies(input:unknown){
    const result=schema.parse(input),seen=new Set<string>();
    for(const e of result.entries){
        const identity=identities[e.id], exam=e.id==='nlu-delhi'?'AILET':'CLAT', type=e.id==='nlu-delhi'?'Current counselling notice':identity.route===ROSTER?'Current roster + programme reference':'Current programme brochure';
        if(seen.has(e.id)||e.exam!==exam||e.sourceType!==type||e.routeSource!==identity.route||e.programmes.some(p=>!identity.sources.includes(p.source)))throw new Error('Invalid official route identity');
        if(new Set(e.programmes.map(p=>p.level+'|'+p.name)).size!==e.programmes.length)throw new Error('Duplicate programme identity');
        seen.add(e.id);
    }
    return result;
}
export const lawPolicyData=parseLawPolicies(manifest);
export type LawFilters={query:string;exam:'all'|LawPolicy['exam'];level:'all'|typeof LAW_LEVELS[number];sourceType:'all'|LawPolicy['sourceType']};
export const DEFAULT_LAW_FILTERS:LawFilters={query:'',exam:'all',level:'all',sourceType:'all'};
export function filterLawPolicies(entries:LawPolicy[],f:LawFilters){
    const terms=f.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return entries.filter(e=>(f.exam==='all'||e.exam===f.exam)&&(f.sourceType==='all'||e.sourceType===f.sourceType)&&(f.level==='all'||e.programmes.some(p=>p.level===f.level))&&terms.every(t=>[e.id,e.institution,e.city,...e.programmes.filter(p=>f.level==='all'||p.level===f.level).map(p=>p.name)].join(' ').toLowerCase().includes(t)));
}
