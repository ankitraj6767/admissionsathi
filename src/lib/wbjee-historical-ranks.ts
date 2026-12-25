import { z } from 'zod';
import data from '../../data/verified/wbjee-2026-engineering-ranks.json';

export const WBJEE_HISTORICAL_PATH='/wbjee-historical-ranks';
export const WBJEE_PORTAL='https://wbjeeb.nic.in/ewbjee/';
export const WBJEE_ORCR='https://admissions.nic.in/wbjeeb/Applicant/report/orcrreport.aspx?enc=yVQCIiq12npg+pcvNJRdc0HDRnuJ9gFOaCInZL4j9NW30CHtS0gho2BQTEcrr6Wa';
export const WBJEE_BULLETIN='https://cdnbbsr.s3waas.gov.in/s3d2a27e83d429f0dcae6b937cf440aeb1/uploads/2026/03/202603101506582412.pdf#page=10';
const INSTITUTES=['Jadavpur University','University Of Calcutta'] as const;
export const WBJEE_CATEGORIES=['Open','OBC','EWS','SC','ST','Open (PwD)','SC (PwD)','Tuition Fee Waiver'] as const;
export const WBJEE_QUOTAS=['Home State','All India'] as const;
const CSE='Computer Science & Engineering';
const IT='Information Technology';
const ECE='Electronics & Communication Engineering';
const sourceMap={
    'Jadavpur University':{[CSE]:'https://jadavpuruniversity.in/academics/computer-science-engineering/',[IT]:'https://jadavpuruniversity.in/academics/information-technology/'},
    'University Of Calcutta':{[CSE]:'https://www.caluniv.ac.in/academic/Compsc.html',[ECE]:'https://caluniv.ac.in/academic/rpe.html'},
};
const expectedGroups=[
    {start:1356,end:1362,round:1,institute:INSTITUTES[0],programme:IT},
    {start:1379,end:1386,round:1,institute:INSTITUTES[0],programme:CSE},
    {start:1543,end:1551,round:1,institute:INSTITUTES[1],programme:CSE},
    {start:1552,end:1559,round:1,institute:INSTITUTES[1],programme:ECE},
    {start:2958,end:2963,round:2,institute:INSTITUTES[0],programme:IT},
    {start:2979,end:2985,round:2,institute:INSTITUTES[0],programme:CSE},
    {start:3117,end:3121,round:2,institute:INSTITUTES[1],programme:CSE},
    {start:3122,end:3127,round:2,institute:INSTITUTES[1],programme:ECE},
];
const rank=z.string().regex(/^[1-9]\d*(\.0)?$/).refine(s=>Number.isSafeInteger(Number(s)));
const row=z.object({
    serial:z.number().int().positive(),round:z.union([z.literal(1),z.literal(2)]),
    institute:z.enum(INSTITUTES),program:z.string().min(1),
    stream:z.literal('B.E/B.Tech (WBJEE/JEE(Main) Seats)/B.Arch (WBJEE Seats)'),
    seatType:z.literal('WBJEE Seats'), quota:z.enum(WBJEE_QUOTAS),category:z.enum(WBJEE_CATEGORIES),
    openingRankRaw:rank,closingRankRaw:rank,rankKind:z.literal('WBJEE General Merit Rank (GMR)'),
}).strict();
const schema=z.object({
    issuer:z.literal('West Bengal Joint Entrance Examinations Board'),year:z.literal(2026),reviewedOn:z.literal('2026-12-26'),
    portal:z.literal(WBJEE_PORTAL),source:z.literal(WBJEE_ORCR),bulletin:z.literal(WBJEE_BULLETIN),
    sourceRankLegend:z.literal('All ranks are All India CRL/GMR/PMR Rank'),
    institutionProgrammeSources:z.object({
        'Jadavpur University':z.object({[CSE]:z.literal(sourceMap[INSTITUTES[0]][CSE]),[IT]:z.literal(sourceMap[INSTITUTES[0]][IT])}).strict(),
        'University Of Calcutta':z.object({[CSE]:z.literal(sourceMap[INSTITUTES[1]][CSE]),[ECE]:z.literal(sourceMap[INSTITUTES[1]][ECE])}).strict(),
    }).strict(),rows:z.array(row).length(56),
}).strict();
export type WbjeeRow=z.infer<typeof row>;
export function baseProgramme(programme:string){return programme.replace(/(?: - TFW| \(TFW\))$/,'');}
export function parseWbjeeData(input:unknown){
    const result=schema.parse(input);
    const serials=new Set<number>(),keys=new Set<string>();
    for(const item of result.rows){
        const group=expectedGroups.find(g=>item.serial>=g.start && item.serial<=g.end);
        if(!group || group.institute!==item.institute || group.round!==item.round || group.programme!==baseProgramme(item.program))throw new Error('Unexpected source row identity');
        const tfw=item.program!==baseProgramme(item.program);
        if(tfw!==(item.category==='Tuition Fee Waiver') || (item.quota==='All India' && item.category!=='Open') || Number(item.openingRankRaw)>Number(item.closingRankRaw))throw new Error('Invalid quota/category/rank combination');
        if((item.round===2)!==item.openingRankRaw.endsWith('.0') || (item.round===2)!==item.closingRankRaw.endsWith('.0'))throw new Error('Unexpected source rank notation');
        const key=[item.round,item.institute,item.program,item.quota,item.category].join('|');
        if(serials.has(item.serial)||keys.has(key))throw new Error('Duplicate source row');
        serials.add(item.serial);keys.add(key);
    }
    return result;
}
export const wbjeeData=parseWbjeeData(data);
export type WbjeeFilters={round:1|2;quota:typeof WBJEE_QUOTAS[number];category:typeof WBJEE_CATEGORIES[number];institute:'all'|typeof INSTITUTES[number];programme:'all'|string};
export const DEFAULT_WBJEE_FILTERS:WbjeeFilters={round:1,quota:'Home State',category:'Open',institute:'all',programme:'all'};
export function filterWbjeeRows(rows:WbjeeRow[],filters:WbjeeFilters){
    return rows.filter(r=>r.round===filters.round&&r.quota===filters.quota&&r.category===filters.category&&(filters.institute==='all'||r.institute===filters.institute)&&(filters.programme==='all'||baseProgramme(r.program)===filters.programme));
}
export function wbjeeFilterOptions(rows:WbjeeRow[],institute:WbjeeFilters['institute']){
    return {institutes:[...new Set(rows.map(r=>r.institute))],programmes:[...new Set(rows.filter(r=>institute==='all'||r.institute===institute).map(r=>baseProgramme(r.program)))].sort()};
}
export function wbjeeProgrammeSource(r:WbjeeRow){
    return (sourceMap[r.institute] as Record<string,string>)[baseProgramme(r.program)];
}
