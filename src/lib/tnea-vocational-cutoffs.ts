import {z} from 'zod';
import source from '../../data/verified/tnea-2024-vocational-cutoffs.json';
import {VERIFIED_TNEA_VOCATIONAL_ROWS} from './tnea-vocational-source-identities';
export const TNEA_VOCATIONAL_PATH='/tnea-vocational-cutoffs';
export const TNEA_RANK_SOURCE='https://static.tneaonline.org/docs/Vocational_2024_Rank_Cutoff.pdf?t=1744747231445';
export const TNEA_MARK_SOURCE='https://static.tneaonline.org/docs/Vocational_2024_Mark_Cutoff.pdf?t=1743148013839';
export const TNEA_PORTAL='https://www.tneaonline.org/';
export const TNEA_CATEGORIES=['OC','BC','BCM','MBC','SC','SCA','ST'] as const;
const identity={
    '1':['University Departments of Anna University Chennai - CEG Campus Sardar Patel Road Guindy Chennai 600 025','Anna University, CEG Campus','Chennai','https://annauniv.edu/','IR-O-U-0439'],
    '2':['University Departments of Anna University Chennai - ACT Campus Sardar Patel Road Guindy Chennai 600 025','Anna University, ACT Campus','Chennai','https://annauniv.edu/','IR-O-U-0439'],
    '4':['University Departments of Anna University Chennai - MIT Campus Chrompet Tambaram Taluk Chengalpattu District 600 044','Anna University, MIT Campus','Chrompet','https://annauniv.edu/','IR-O-U-0439'],
    '5':['Annamalai University Faculty of Engineering and Technology Annamalai nagar Cuddalore','Annamalai University, Faculty of Engineering and Technology','Annamalai Nagar','https://annamalaiuniversity.ac.in/download/Engg/Mandatory_Disclosure_2026-2027.pdf',null],
    '1013':['University College of Engineering Villupuram Kakuppam Villupuram District 605103','University College of Engineering, Villupuram','Villupuram','https://www.annauniv.edu/constituent_colleges.php','IR-O-U-0439'],
    '1014':['University College of Engineering Tindivanam Melpakkam Tindivanam Villupuram District 604001','University College of Engineering, Tindivanam','Tindivanam','https://www.annauniv.edu/constituent_colleges.php','IR-O-U-0439'],
    '1026':['University College of Engineering Kancheepuram Ponnerikarai Campus NH4 Chennai-Bangalore Highway Karaipettai Village & Post Kancheepuram District 631552','University College of Engineering, Kancheepuram','Kancheepuram','https://www.annauniv.edu/constituent_colleges.php','IR-O-U-0439'],
} as const;
const key=z.enum(['1','2','4','5','1013','1014','1026']);
const inst=z.object({code:key,sourceName:z.string(),name:z.string(),city:z.string(),identitySource:z.string().url(),parentNirfId:z.union([z.literal('IR-O-U-0439'),z.null()])}).strict();
const entry=z.object({collegeCode:key,branchCode:z.string().regex(/^[A-Z]{2}$/),branchName:z.string().min(1),category:z.enum(TNEA_CATEGORIES),rankRaw:z.string().regex(/^[1-9]\d*$/),markRaw:z.string().regex(/^\d+(\.\d{1,4})?$/),rankPage:z.number().int().min(1).max(5),markPage:z.number().int().min(1).max(5)}).strict();
const schema=z.object({year:z.literal(2024),archivePublication:z.literal('TAMILNADU ENGINEERING ADMISSIONS 2025'),issuer:z.literal('Directorate of Technical Education, Chennai'),phase:z.literal('Phase / round not stated in source'),scope:z.literal('Vocational cutoff'),reviewedOn:z.literal('2026-12-26'),rankSource:z.literal(TNEA_RANK_SOURCE),markSource:z.literal(TNEA_MARK_SOURCE),portal:z.literal(TNEA_PORTAL),institutions:z.array(inst).length(7),records:z.array(entry).length(58)}).strict();
export type TneaVocationalRow=z.infer<typeof entry>;
export function parseTneaVocational(input:unknown){
    const result=schema.parse(input),codes=new Set<string>(),keys=new Set<string>();
    for(const i of result.institutions){
        const actual=[i.sourceName,i.name,i.city,i.identitySource,i.parentNirfId];
        if(codes.has(i.code)||identity[i.code].some((v,index)=>v!==actual[index]))throw new Error('College campus identity mismatch');
        codes.add(i.code);
    }
    for(const r of result.records){
        const k=[r.collegeCode,r.branchCode,r.category].join('|'),expected=VERIFIED_TNEA_VOCATIONAL_ROWS[k as keyof typeof VERIFIED_TNEA_VOCATIONAL_ROWS],actual=[r.branchName,r.rankRaw,r.markRaw,r.rankPage,r.markPage];
        if(!expected||keys.has(k)||expected.some((v,i)=>v!==actual[i]))throw new Error('Unverified rank/mark source cell or identity');
        keys.add(k);
    }
    return result;
}
export const tneaVocationalData=parseTneaVocational(source);
export type TneaVocationalFilters={category:TneaVocationalRow['category'];college:'all'|TneaVocationalRow['collegeCode'];branch:'all'|string};
export const DEFAULT_TNEA_VOCATIONAL_FILTERS:TneaVocationalFilters={category:'OC',college:'all',branch:'all'};
export function filterTneaVocationalRows(rows:TneaVocationalRow[],f:TneaVocationalFilters){
    return rows.filter(r=>r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)&&(f.branch==='all'||r.branchCode===f.branch));
}
export function tneaBranchOptions(rows:TneaVocationalRow[],college:TneaVocationalFilters['college']){
    return [...new Map(rows.filter(r=>college==='all'||r.collegeCode===college).map(r=>[r.branchCode,r.branchName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
}
export const tneaVocationalCollege=(code:TneaVocationalRow['collegeCode'])=>tneaVocationalData.institutions.find(i=>i.code===code)!;
