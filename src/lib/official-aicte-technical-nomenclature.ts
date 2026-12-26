import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/aicte-aph-2024-27-technical-nomenclature.json';
export const AICTE_NOMENCLATURE_ROUTE='/official-technical-course-nomenclature';
export const AICTE_APH_SOURCE='https://aicte.gov.in/sites/default/files/APH%20Final.pdf';
const pinned='b104bb538363375f5a138dd9c568ac028f9ea379bc2ee0c938a0f6a5a3b9d5f5';
const sections = {
    '11.1':'Diploma in Engineering and Technology',
    '11.2':'Post Diploma in Engineering and Technology',
    '11.3':'Under Graduate Courses in Engineering and Technology',
    '11.6':'Post Graduate Degree in Engineering and Technology',
} as const;
const sectionSchema=z.enum(['11.1','11.2','11.3','11.6']);
export type TechnicalSection=z.infer<typeof sectionSchema>;
const ranges:Record<TechnicalSection,readonly [number,number]>={
    '11.1':[129,134],'11.2':[134,134],'11.3':[135,137],'11.6':[140,144],
};
const rowSchema=z.object({
    section:sectionSchema,title:z.string().trim().min(1).max(180),pdfPages:z.array(z.number().int()).min(1),
}).strict();
const schema=z.object({
    schemaVersion:z.literal(1),
    sourceUrl:z.literal(AICTE_APH_SOURCE),
    retrievedOn:z.literal('2026-12-27'),
    sourcePdfSha256:z.literal('153d54816f2cf11489218e239113544e8d49b73680009688baa7dc4880636051'),
    sourceEdition:z.literal('Approval Process Handbook 2024-2027'),
    scope:z.literal('Selected unambiguous Annexure 11 engineering and technology nomenclature tables; title and level only'),
    sections:z.object({'11.1':z.literal(sections['11.1']),'11.2':z.literal(sections['11.2']),
        '11.3':z.literal(sections['11.3']),'11.6':z.literal(sections['11.6'])}).strict(),
    sourceCells:z.literal(1361),duplicateCells:z.literal(187),levelTitleCount:z.literal(1174),titleStringCount:z.literal(858),
    countsBySection:z.object({'11.1':z.literal(341),'11.2':z.literal(49),'11.3':z.literal(268),'11.6':z.literal(516)}).strict(),
    records:z.array(rowSchema).length(1174),
}).strict();
const norm=(s:string)=>s.trim().replace(/\s+/g,' ').toLowerCase();
/** Factual title/level references only; never create institution offerings from a naming handbook. */
export function validateAicteNomenclature(value:unknown){
    const parsed=schema.parse(value);
    if(createHash('sha256').update(JSON.stringify(parsed)).digest('hex')!==pinned)throw new Error('Reviewed AICTE nomenclature snapshot differs');
    const keys=new Set<string>(),titles=new Set<string>();
    const counts:Record<TechnicalSection,number>={'11.1':0,'11.2':0,'11.3':0,'11.6':0};
    for(const r of parsed.records){
        const [lo,hi]=ranges[r.section];
        if(r.pdfPages.some(p=>p<lo||p>hi)||new Set(r.pdfPages).size!==r.pdfPages.length)throw new Error('Unexpected source PDF page');
        const key=JSON.stringify([r.section,norm(r.title)]);
        if(keys.has(key))throw new Error('Duplicate level-qualified title');
        keys.add(key);titles.add(norm(r.title));counts[r.section]++;
    }
    if(titles.size!==parsed.titleStringCount||JSON.stringify(counts)!==JSON.stringify(parsed.countsBySection))throw new Error('Source count mismatch');
    return parsed;
}
const reviewed=validateAicteNomenclature(raw);
export const technicalSections=sections;
export const technicalSummary={levelTitleCount:reviewed.levelTitleCount,titleStringCount:reviewed.titleStringCount,
    countsBySection:reviewed.countsBySection,retrievedOn:reviewed.retrievedOn};
export const technicalSectionLabel:Record<TechnicalSection,string>={
    '11.1':'Diploma','11.2':'Post diploma','11.3':'Undergraduate','11.6':'Postgraduate degree',
};
type Query=Record<string,string|string[]|undefined>;
export type TechnicalFilters={q:string;section:''|TechnicalSection;page:number};
const single=(v:Query[string])=>typeof v==='string'?v:'';
export function parseTechnicalFilters(query:Query):TechnicalFilters{
    const section=sectionSchema.safeParse(single(query.section));
    const page=single(query.page);
    return {q:single(query.q).trim().slice(0,160),section:section.success?section.data:'',page:/^\d{1,5}$/.test(page)?Math.max(1,Number(page)):1};
}
export function searchTechnicalNomenclature(filters:TechnicalFilters){
    const words=norm(filters.q).split(' ').filter(Boolean);
    const rows=reviewed.records.filter(r=>(!filters.section||filters.section===r.section)&&words.every(w=>norm(r.title).includes(w)));
    const size=24,pageCount=Math.max(1,Math.ceil(rows.length/size)),page=Math.min(pageCount,filters.page);
    const start=(page-1)*size;
    return {rows:rows.slice(start,start+size),total:rows.length,page,pageCount,
        first:rows.length?start+1:0,last:Math.min(start+size,rows.length)};
}
export function technicalPageHref(filters:TechnicalFilters,page:number):string{
    const params=new URLSearchParams();
    if(filters.q)params.set('q',filters.q);
    if(filters.section)params.set('section',filters.section);
    if(page>1)params.set('page',String(page));
    return params.size?AICTE_NOMENCLATURE_ROUTE+'?'+params.toString():AICTE_NOMENCLATURE_ROUTE;
}
