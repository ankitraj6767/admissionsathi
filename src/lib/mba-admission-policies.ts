import {z} from 'zod';
import data from '../../data/verified/mba-admission-policies-2027.json';
export const MBA_POLICIES_PATH='/mba-admission-policies';
export const MBA_EXAMS=['CAT','XAT'] as const;
export const MBA_SOURCE_TYPES=['Selection policy','Admission route'] as const;
export const MBA_STAGES=['Eligibility','Registration','Shortlisting','Interview / assessment','Final selection'] as const;
const verifiedSources={
    'iim-ahmedabad':['https://iima.ac.in/sites/default/files/2026-09/AdmissionProcedure_PGP_1009_2026.pdf','https://iima.ac.in/academics/mba/admissions','CAT','2027–29','Selection policy'],
    'iim-calcutta':['https://www.iimcal.ac.in/programs/pgp/admission/admission-policy/admission-procedure-for-domestic-candidates','https://www.iimcal.ac.in/programs/mba','CAT','2027–29','Selection policy'],
    'iim-kozhikode':['https://iimk.ac.in/uploads/programsmenu/PGP%20Admissions%20Policy%2027-29%20%281%29_20261208042925.pdf','https://iimk.ac.in/academic-programmes/pgp/admissions','CAT','2027–29','Selection policy'],
    'iim-lucknow':['https://iiml.ac.in/sites/default/files/2026-12/IIML%20Admission%20Policy%20Batch%202027-2029.pdf','https://www.iiml.ac.in/','CAT','2027–29','Selection policy'],
    'iim-indore':['https://iimidr.ac.in/wp-content/uploads/2026/11/Admissions-Procedure-PGP-2027-29-Batch.pdf','https://iimidr.ac.in/','CAT','2027–29','Selection policy'],
    'iim-udaipur':['https://mba.iimu.ac.in/admissions/','https://mba.iimu.ac.in/admissions/','CAT','2027–29','Selection policy'],
    'iim-amritsar':['https://www.iimamritsar.ac.in/academics/mba/admission','https://www.iimamritsar.ac.in/academics/mba/admission','CAT','2027–29','Selection policy'],
    'iift':['https://www.iift.ac.in/admission-2027','https://www.iift.ac.in/admission-2027','CAT','2027–29','Admission route'],
    'xlri':['https://xlri.ac.in/academic-programmes/admission-procedure/overview/xat','https://xlri.ac.in/academic-programmes/admission-procedure/overview/xat','XAT','2027 intake','Admission route'],
} as const;
const stage=z.enum(MBA_STAGES);
const entry=z.object({id:z.enum(Object.keys(verifiedSources) as [keyof typeof verifiedSources,...(keyof typeof verifiedSources)[]]),institution:z.string().min(1).max(100),programme:z.string().min(1).max(150),cycle:z.enum(['2027–29','2027 intake']),exam:z.enum(MBA_EXAMS),examYear:z.union([z.literal(2026),z.literal(2027)]),sourceType:z.enum(MBA_SOURCE_TYPES),source:z.string().url(),admissions:z.string().url(),stages:z.array(stage).min(2).max(5),note:z.string().min(1).max(500),scope:z.string().min(1).max(150)}).strict();
const schema=z.object({reviewedOn:z.literal('2026-12-26'),entries:z.array(entry).length(9)}).strict();
export type MbaPolicy=z.infer<typeof entry>;
export function parseMbaPolicies(input:unknown){
    const parsed=schema.parse(input), ids=new Set<string>();
    for(const item of parsed.entries){
        const [source,admissions,exam,cycle,sourceType]=verifiedSources[item.id];
        if(ids.has(item.id)||item.source!==source||item.admissions!==admissions||item.exam!==exam||item.cycle!==cycle||item.sourceType!==sourceType||item.examYear!==(exam==='CAT'?2026:2027))throw new Error('Invalid source identity or cycle');
        if(new Set(item.stages).size!==item.stages.length||item.stages.some((s,i)=>i>0&&MBA_STAGES.indexOf(s)<=MBA_STAGES.indexOf(item.stages[i-1])))throw new Error('Invalid stage ordering');
        ids.add(item.id);
    }
    return parsed;
}
export const mbaPolicyData=parseMbaPolicies(data);
export type MbaPolicyFilters={query:string;exam:'all'|MbaPolicy['exam'];sourceType:'all'|MbaPolicy['sourceType']};
export const DEFAULT_MBA_FILTERS:MbaPolicyFilters={query:'',exam:'all',sourceType:'all'};
export function filterMbaPolicies(entries:MbaPolicy[],f:MbaPolicyFilters){
    const query=f.query.toLowerCase().trim();
    return entries.filter(e=>(f.exam==='all'||e.exam===f.exam)&&(f.sourceType==='all'||e.sourceType===f.sourceType)&&(!query||query.split(/\s+/).every(token=>[e.id,e.institution,e.programme,e.exam].join(' ').toLowerCase().includes(token))));
}
