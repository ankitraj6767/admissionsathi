import {z} from 'zod';
import source from '../../data/verified/telangana-eapcet-2025-last-ranks.json';
export const TELANGANA_CUTOFF_PATH='/telangana-eapcet-cutoffs';
export const TG_PORTAL='https://www.tgeapcet.nic.in/';
export const TG_PHASES=['First Phase','Second Phase'] as const;
export const TG_CATEGORIES=['OC','BC_A','BC_B','BC_C','BC_D','BC_E','SC_I','SC_II','SC_III','ST','EWS'] as const;
export const TG_COLUMNS=['BOYS','GIRLS'] as const;
const SOURCE_COLUMNS=TG_CATEGORIES.flatMap(c=>TG_COLUMNS.map(pool=>c+' '+pool));
const FIRST='https://tgeapcet.nic.in/files/TGEAPCET_2025_LASTRANKS_FirstPhase.pdf';
const SECOND='https://tgeapcet.nic.in/files/TGEAPCET_2025_LASTRANKS_SecondPhase.pdf';
const identities={
    OUCE:{name:'O U COLLEGE OF ENGG HYDERABAD',campusName:'University College of Engineering, Osmania University',programSource:'https://www.uceou.edu/courses-offered.php',identitySource:'https://osmania.ac.in/OU%20Brochure%202026.pdf#page=26'},
    OUCT:{name:'O U COLLEGE OF TECH HYDERABAD',campusName:'University College of Technology, Osmania University',programSource:'https://osmania.ac.in/OU%20Brochure%202026.pdf#page=30',identitySource:'https://osmania.ac.in/OU%20Brochure%202026.pdf#page=30'},
} as const;
const branchDefinitions={
    CIV:{code:'OUCE',name:'CIVIL ENGINEERING'},
    CSE:{code:'OUCE',name:'COMPUTER SCIENCE AND ENGINEERING'},
    ECE:{code:'OUCE',name:'ELECTRONICS AND COMMUNICATION ENGINEERING'},
    CHE:{code:'OUCT',name:'CHEMICAL ENGINEERING'},
    FDT:{code:'OUCT',name:'FOOD TECHNOLOGY'},
} as const;
const institute=z.object({code:z.enum(['OUCE','OUCT']),sourceName:z.string().min(1),campusName:z.string().min(1),parentNirfId:z.literal('IR-O-U-0027'),city:z.literal('Hyderabad'),districtCode:z.literal('HYD'),collegeType:z.literal('UNIV'),coEducation:z.literal('COED'),affiliatedTo:z.literal('OU'),programSource:z.string().url(),identitySource:z.string().url()}).strict();
const row=z.object({phase:z.enum(TG_PHASES),instituteCode:z.enum(['OUCE','OUCT']),branchCode:z.enum(['CIV','CSE','ECE','CHE','FDT']),branchName:z.string().min(1),sourcePage:z.union([z.literal(23),z.literal(24),z.literal(25)]),ranks:z.array(z.number().int().positive().safe()).length(22)}).strict();
const schema=z.object({
    year:z.literal(2025),reviewedOn:z.literal('2026-12-26'),issuer:z.literal('Telangana Council of Higher Education'),exam:z.literal('TG EAPCET'),portal:z.literal(TG_PORTAL),rankKind:z.literal('Published TG EAPCET last rank'),
    quotaScope:z.literal('Web counselling statement; local/unreserved ranks not split'),sourceColumns:z.array(z.string()).length(22),documents:z.tuple([
        z.object({phase:z.literal('First Phase'),url:z.literal(FIRST),notesPage:z.literal(35)}).strict(),
        z.object({phase:z.literal('Second Phase'),url:z.literal(SECOND),notesPage:z.literal(34)}).strict(),
    ]),institutions:z.array(institute).length(2),matrixRows:z.array(row).length(10),
}).strict();
export function parseTgCutoffs(input:unknown){
    const d=schema.parse(input),seen=new Set<string>(),codes=new Set<string>();
    if(d.sourceColumns.some((c,i)=>c!==SOURCE_COLUMNS[i]))throw new Error('Source column alignment mismatch');
    for(const i of d.institutions){
        const expected=identities[i.code];
        if(codes.has(i.code)||i.sourceName!==expected.name||i.campusName!==expected.campusName||i.programSource!==expected.programSource||i.identitySource!==expected.identitySource)throw new Error('Source campus identity mismatch');
        codes.add(i.code);
    }
    for(const r of d.matrixRows){
        const def=branchDefinitions[r.branchCode],id=r.phase+'|'+r.branchCode,page=r.phase==='First Phase'?25:r.instituteCode==='OUCE'?23:24;
        if(seen.has(id)||r.instituteCode!==def.code||r.branchName!==def.name||r.sourcePage!==page)throw new Error('Source row or page identity mismatch');
        seen.add(id);
    }
    return d;
}
export const tgCutoffData=parseTgCutoffs(source);
type MatrixRow=z.infer<typeof row>;
export type TgCutoffCell={phase:MatrixRow['phase'];instituteCode:MatrixRow['instituteCode'];campusName:string;sourceName:string;branchCode:MatrixRow['branchCode'];branchName:string;category:typeof TG_CATEGORIES[number];column:typeof TG_COLUMNS[number];lastRank:number;sourcePage:number;sourceUrl:string;programSource:string};
export function expandTgCells(data:ReturnType<typeof parseTgCutoffs>):TgCutoffCell[]{
    return data.matrixRows.flatMap(r=>{
        const i=data.institutions.find(i=>i.code===r.instituteCode)!;
        return r.ranks.map((lastRank,index)=>({phase:r.phase,instituteCode:r.instituteCode,campusName:i.campusName,sourceName:i.sourceName,branchCode:r.branchCode,branchName:r.branchName,category:TG_CATEGORIES[Math.floor(index/2)],column:TG_COLUMNS[index%2],lastRank,sourcePage:r.sourcePage,sourceUrl:(r.phase==='First Phase'?FIRST:SECOND)+'#page='+r.sourcePage,programSource:i.programSource}));
    });
}
export const tgCutoffCells=expandTgCells(tgCutoffData);
export type TgFilters={phase:TgCutoffCell['phase'];category:TgCutoffCell['category'];column:TgCutoffCell['column'];institute:'all'|TgCutoffCell['instituteCode'];branch:'all'|TgCutoffCell['branchCode']};
export const DEFAULT_TG_FILTERS:TgFilters={phase:'First Phase',category:'OC',column:'BOYS',institute:'all',branch:'all'};
export function filterTgCutoffs(cells:TgCutoffCell[],f:TgFilters){
    return cells.filter(c=>c.phase===f.phase&&c.category===f.category&&c.column===f.column&&(f.institute==='all'||c.instituteCode===f.institute)&&(f.branch==='all'||c.branchCode===f.branch));
}
export function tgBranchOptions(institute:TgFilters['institute']){
    return Object.entries(branchDefinitions).filter(([,b])=>institute==='all'||b.code===institute).map(([code,b])=>({code,name:b.name}));
}
