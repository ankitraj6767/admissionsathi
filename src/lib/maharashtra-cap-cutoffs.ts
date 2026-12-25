import { z } from 'zod';
import sourceData from '../../data/verified/maharashtra-cap-2026-round1-state-cutoffs.json';

export const MAHARASHTRA_CAP_PATH='/maharashtra-cap-cutoffs';
export const MAHARASHTRA_CAP_PORTAL='https://fe2026.mahacet.org/StaticPages/HomePage';
export const MAHARASHTRA_CAP_PDF='https://cappublicdocs2026.blob.core.windows.net/documents/2026ENGG_CAP1_MH_CutOff_V1.pdf';
export const MAHARASHTRA_CAP_BROCHURE='https://cappublicdocs2026.blob.core.windows.net/documents/PublicPages/Information_Brochure_UG_PG_2026_27_dt_2_7_2026_DHG_1_Display.pdf';
export const CAP_SEATS=['GOPENS','GSCS','GSTS','GOBCS','GSEBCS','LOPENS','LSCS','LSTS','LOBCS','LSEBCS','TFWS','EWS'] as const;
export type CapSeatCode=typeof CAP_SEATS[number];
const institutionCodes=['03012','03036','16006'] as const;
const choiceCodes=['0301219110','0301224510','0303650710','0303651110','1600619110','1600624210'] as const;
const institutions={
    '03012': {name:'Veermata Jijabai Technological Institute(VJTI), Matunga, Mumbai',city:'Mumbai',website:'https://vjti.ac.in/',institutionProgrammeSource:'https://vjti.ac.in/undergraduate-admission/',reportedStatus:'Government-Aided Autonomous',reportedHomeUniversity:'Autonomous Institute'},
    '03036': {name:'Institute of Chemical Technology, Matunga, Mumbai',city:'Mumbai',website:'https://www.ictmumbai.edu.in/',institutionProgrammeSource:'https://www.ictmumbai.edu.in/DisplayPage.aspx?ItemID=eaeec&page=caamq',reportedStatus:'Deemed University Autonomous',reportedHomeUniversity:'Deemed to be University'},
    '16006': {name:'COEP Technological University',city:'Pune',website:'https://www.coeptech.ac.in/',institutionProgrammeSource:'https://www.coeptech.ac.in/first-year-b-tech/',reportedStatus:'University Autonomous',reportedHomeUniversity:'Autonomous Institute'},
} as const;
const choiceMap={
    '0301219110':{instituteCode:'03012',programme:'Civil Engineering',page:258,count:12},
    '0301224510':{instituteCode:'03012',programme:'Computer Engineering',page:258,count:12},
    '0303650710':{instituteCode:'03036',programme:'Chemical Engineering',page:274,count:12},
    '0303651110':{instituteCode:'03036',programme:'Dyestuff Technology',page:274,count:9},
    '1600619110':{instituteCode:'16006',programme:'Civil Engineering',page:1544,count:11},
    '1600624210':{instituteCode:'16006',programme:'Computer Science and Engineering',page:1544,count:11},
} as const;
const page=z.union([z.literal(258),z.literal(274),z.literal(1544)]);
const sourceUrl=z.string().url();
const text=z.string().min(1).max(1500);
const identity=z.object({
    instituteCode:z.enum(institutionCodes),choiceCode:z.enum(choiceCodes),programme:text,sourcePdfPage:page,
    instituteSummaryUrl:sourceUrl,instituteName:text,city:text,state:z.literal('Maharashtra'),
    website:sourceUrl,institutionProgrammeSource:sourceUrl,reportedStatus:text,reportedHomeUniversity:text,
}).strict();
const row=z.object({
    instituteCode:z.enum(institutionCodes),instituteName:text,choiceCode:z.enum(choiceCodes),programme:text,
    city:text,state:z.literal('Maharashtra'),academicYear:z.literal('2026-27'),capRound:z.literal(1),stage:z.literal('I'),
    quota:z.literal('Maharashtra State Level'),seatCode:z.enum(CAP_SEATS),seatPool:z.enum(['General','Ladies','Not encoded']),
    seatCategory:z.enum(['OPEN','SC','ST','OBC','SEBC','TFWS','EWS']),candidateCategory:z.null(),
    meritNumber:z.number().int().positive(),meritPercentileRaw:z.string().regex(/^\d{1,3}\.\d{7}$/).refine(p=>Number(p)>=0&&Number(p)<=100),
    meritNumberKind:z.literal('Maharashtra State General Merit No.'),percentileKind:z.literal('Merit Percentile'),
    sourcePdfPage:page,sourceUrl,instituteSummaryUrl:sourceUrl,reviewedOn:z.literal('2026-12-26'),
}).strict();
const schema=z.object({
    schemaVersion:z.literal(1),issuer:z.literal('State Common Entrance Test Cell, Government of Maharashtra'),
    reviewedOn:z.literal('2026-12-26'),source:z.object({
        portalUrl:z.literal(MAHARASHTRA_CAP_PORTAL),pdfUrl:z.literal(MAHARASHTRA_CAP_PDF),brochureUrl:z.literal(MAHARASHTRA_CAP_BROCHURE),
        academicYear:z.literal('2026-27'),round:z.literal(1),stage:z.literal('I'),scope:text,
        sourcePdfPageCount:z.literal(1580),sourcePages:z.tuple([z.literal(258),z.literal(274),z.literal(1544)]),
    }).strict(),notes:z.array(text),institutionProgrammeMappings:z.array(identity).length(6),rows:z.array(row).length(67),
}).strict();
export type CapCutoffRow=z.infer<typeof row>;
export type CapFilters={institute:'all'|typeof institutionCodes[number];choice:'all'|typeof choiceCodes[number];seat:CapSeatCode};
export const DEFAULT_CAP_FILTERS:CapFilters={institute:'all',choice:'all',seat:'GOPENS'};
function summaryUrl(code:string){return 'https://fe2026.mahacet.org/StaticPages/frmInstituteSummary?InstituteCode='+code;}
function seatFields(code:CapSeatCode){
    if(code==='TFWS'||code==='EWS')return {seatPool:'Not encoded',seatCategory:code};
    return {seatPool:code.startsWith('G')?'General':'Ladies',seatCategory:code.slice(1,-1)};
}
export function validateCapCutoffs(input:unknown){
    const doc=schema.parse(input),keys=new Set<string>(),mappings=new Set<string>(),counts=new Map<string,number>();
    for(const m of doc.institutionProgrammeMappings){
        const c=choiceMap[m.choiceCode],i=institutions[m.instituteCode];
        if(mappings.has(m.choiceCode)||c.instituteCode!==m.instituteCode||m.sourcePdfPage!==c.page||m.programme!==c.programme||
            m.instituteName!==i.name||m.city!==i.city||m.website!==i.website||m.institutionProgrammeSource!==i.institutionProgrammeSource||
            m.reportedStatus!==i.reportedStatus||m.reportedHomeUniversity!==i.reportedHomeUniversity||m.instituteSummaryUrl!==summaryUrl(m.instituteCode))throw new Error('Exact reviewed CAP institute or programme mapping mismatch');
        mappings.add(m.choiceCode);
    }
    for(const r of doc.rows){
        const c=choiceMap[r.choiceCode],i=institutions[r.instituteCode],s=seatFields(r.seatCode);
        if(c.instituteCode!==r.instituteCode||r.programme!==c.programme||r.sourcePdfPage!==c.page||r.instituteName!==i.name||r.city!==i.city||
            r.sourceUrl!==MAHARASHTRA_CAP_PDF+'#page='+c.page||r.instituteSummaryUrl!==summaryUrl(r.instituteCode))throw new Error('Exact cutoff identity or source-page mismatch');
        if(r.seatPool!==s.seatPool||r.seatCategory!==s.seatCategory)throw new Error('Seat-code meaning mismatch');
        if((r.choiceCode==='0303651110'&&['LSCS','LSTS','LSEBCS'].includes(r.seatCode))||
            ((r.choiceCode==='1600619110'||r.choiceCode==='1600624210')&&r.seatCode==='EWS'))throw new Error('Seat code not in reviewed selected cells');
        const key=r.choiceCode+'|'+r.quota+'|'+r.capRound+'|'+r.stage+'|'+r.seatCode;
        if(keys.has(key))throw new Error('Duplicate cutoff pool row');keys.add(key);
        counts.set(r.choiceCode,(counts.get(r.choiceCode)??0)+1);
    }
    if(choiceCodes.some(c=>counts.get(c)!==choiceMap[c].count))throw new Error('Reviewed source cohort count mismatch');
    return doc;
}
export const capData=validateCapCutoffs(sourceData);
export function filterCapRows(rows:readonly CapCutoffRow[],f:CapFilters):CapCutoffRow[]{
    return rows.filter(r=>(f.institute==='all'||r.instituteCode===f.institute)&&(f.choice==='all'||r.choiceCode===f.choice)&&r.seatCode===f.seat)
        .sort((a,b)=>a.instituteName.localeCompare(b.instituteName)||a.programme.localeCompare(b.programme));
}
export function capSeatLabel(code:CapSeatCode):string{
    if(code==='TFWS')return 'TFWS — Tuition Fee Waiver Scheme (separate seat label)';
    if(code==='EWS')return 'EWS — separate seat label';
    const {seatPool,seatCategory}=seatFields(code);
    return code+' — '+seatPool+' · '+seatCategory+' · State Level';
}
export function capFilterOptions(rows:readonly CapCutoffRow[]){
    return {
        institutes:[...new Map(rows.map(r=>[r.instituteCode,r.instituteName])).entries()].map(([value,label])=>({value,label})),
        choices:[...new Map(rows.map(r=>[r.choiceCode,r.programme+' · '+r.choiceCode])).entries()].map(([value,label])=>({value,label})),
    };
}
