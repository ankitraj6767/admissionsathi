import {z} from 'zod';
import source from '../../data/verified/gujarat-acpc-2026-first-round-last-ranks.json';
import {VERIFIED_GUJARAT_RANK_ROWS} from './gujarat-acpc-source-identities';
export const GUJARAT_ACPC_PATH='/gujarat-acpc-cutoffs';
export const GUJARAT_ACPC_SOURCE='https://cdnbbsr.s3waas.gov.in/s35938b4d054136e5d59ada6ec9c295d7a/uploads/2026/06/20260625116807113.pdf';
export const GUJARAT_ACPC_INDEX='https://gujacpc.admissions.nic.in/eservices-be_b-tech/page/2/';
export const GUJARAT_ACPC_QUOTA='https://gujacpc.admissions.nic.in/home-8/be-b-tech/';
export const GUJARAT_CATEGORIES=['GEN','EWS','SEBC','SC','ST','TFWS'] as const;
const identities={
    DAU:['Dhirubhai Ambani University, Gandhinagar','Dhirubhai Ambani University','Gandhinagar','https://admissions.dau.ac.in/',null],
    NIRMA:['INSTITUTE OF TECHNOLOGY, NIRMA UNIVERSITY OF SCIENCE & TECHNOLOGY, AHMEDABAD','Institute of Technology, Nirma University','Ahmedabad','https://technology.nirmauni.ac.in/admission-aid/under-graduate/b-tech/',null],
    DDUGIA:['FACULTY OF TECHNOLOGY AND ENGINEERING(GIA), DHARMSINH DESAI UNIVERSITY, (DDU), NADIAD','Dharmsinh Desai University, Faculty of Technology and Engineering (GIA)','Nadiad','https://fot.ddu.ac.in/contact',null],
    DDUSFI:['FACULTY OF TECHNOLOGY(SFI), DHARMSINH DESAI UNIVERSITY, NADIAD','Dharmsinh Desai University, Faculty of Technology (SFI)','Nadiad','https://fot.ddu.ac.in/contact',null],
    LDCE:['L.D.COLLEGE OF ENGINEERING, AHMEDABAD','L.D. College of Engineering','Ahmedabad','https://www.ldce.ac.in/departments',null],
    CEPT:['FACULTY OF TECHNOLOGY, CEPT UNIVERSITY, AHMEDABAD','CEPT University, Faculty of Technology','Ahmedabad','https://cept.ac.in/programs/bachelors-in-civil-engineering/admissions','IR-A-U-0127'],
} as const;
const key=z.enum(['DAU','NIRMA','DDUGIA','DDUSFI','LDCE','CEPT']);
const institute=z.object({key,sourceName:z.string(),name:z.string(),city:z.string(),programSource:z.string().url(),catalogNirfId:z.union([z.literal('IR-A-U-0127'),z.null()])}).strict();
const entry=z.object({instituteKey:key,courseName:z.string().min(1),category:z.enum(GUJARAT_CATEGORIES),board:z.literal('GUJCET'),instituteType:z.enum(['SFI','Govt / GIA']),lastRankRaw:z.string().regex(/^[1-9]\d*\.00$/),page:z.union([z.literal(1),z.literal(2),z.literal(3),z.literal(7),z.literal(14),z.literal(76)])}).strict();
const schema=z.object({issuer:z.literal('Admission Committee for Professional Courses, Gujarat'),year:z.literal('2026–27'),round:z.literal('First Round'),reviewedOn:z.literal('2026-12-26'),metric:z.literal('Last Admitted Rank'),source:z.literal(GUJARAT_ACPC_SOURCE),index:z.literal(GUJARAT_ACPC_INDEX),quotaReference:z.literal(GUJARAT_ACPC_QUOTA),scope:z.literal('GUJCET (Home State) ACPC route'),institutions:z.array(institute).length(6),records:z.array(entry).length(72)}).strict();
export type GujaratRankRow=z.infer<typeof entry>;
export function parseGujaratAcpc(input:unknown){
    const result=schema.parse(input),keys=new Set<string>(),ranks=new Set<string>();
    for(const i of result.institutions){
        const values=[i.sourceName,i.name,i.city,i.programSource,i.catalogNirfId];
        if(keys.has(i.key)||identities[i.key].some((v,index)=>v!==values[index]))throw new Error('Unexpected institute name or source identity');
        keys.add(i.key);
    }
    for(const r of result.records){
        const expected=VERIFIED_GUJARAT_RANK_ROWS[r.lastRankRaw as keyof typeof VERIFIED_GUJARAT_RANK_ROWS],actual=[r.instituteKey,r.courseName,r.category,r.board,r.instituteType,r.page];
        if(!expected||ranks.has(r.lastRankRaw)||expected.some((v,i)=>v!==actual[i]))throw new Error('Unexpected exact source rank row');
        ranks.add(r.lastRankRaw);
    }
    return result;
}
export const gujaratAcpcData=parseGujaratAcpc(source);
export type GujaratFilters={category:GujaratRankRow['category'];institute:'all'|GujaratRankRow['instituteKey'];course:string};
export const DEFAULT_GUJARAT_FILTERS:GujaratFilters={category:'GEN',institute:'all',course:'all'};
export function filterGujaratCutoffs(rows:GujaratRankRow[],f:GujaratFilters){
    return rows.filter(r=>r.category===f.category&&(f.institute==='all'||r.instituteKey===f.institute)&&(f.course==='all'||r.courseName===f.course));
}
export const gujaratInstitution=(key:GujaratRankRow['instituteKey'])=>gujaratAcpcData.institutions.find(i=>i.key===key)!;
export function gujaratCourseOptions(rows:GujaratRankRow[],institute:GujaratFilters['institute']){
    return [...new Set(rows.filter(r=>institute==='all'||r.instituteKey===institute).map(r=>r.courseName))].sort();
}
