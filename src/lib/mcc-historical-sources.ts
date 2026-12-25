import { z } from 'zod';
import sourceData from '../../data/verified/mcc-ug-historical-sources.json';

export const MCC_GUIDE_PATH = '/neet-historical-ranks';
export const MCC_DOCUMENT_KINDS = ['final-allotment', 'seat-matrix', 'vacancy-matrix', 'information-bulletin'] as const;
export const MCC_KIND_LABELS: Record<typeof MCC_DOCUMENT_KINDS[number], string> = {
    'final-allotment': 'Final allotment result',
    'seat-matrix': 'Seat matrix',
    'vacancy-matrix': 'Vacancy matrix',
    'information-bulletin': 'Information bulletin',
};
export const MCC_ARCHIVE_URL = 'https://mcc.nic.in/archive-ug/';
const indexes = [MCC_ARCHIVE_URL, 'https://mcc.nic.in/current-events-ug/', 'https://mcc.nic.in/current-events-ug/page/2/'] as const;
const portals = ['https://mcc.nic.in/ug-medical-counselling/', indexes[1], MCC_ARCHIVE_URL, 'https://mcc.nic.in/about-department/'] as const;
const mccDocument = z.string().url().refine(value => {
    const u=new URL(value);
    return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash
        &&u.hostname==='cdnbbsr.s3waas.gov.in'
        &&/^\/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e\/uploads\/20\d{2}\/\d{2}\/\d+\.pdf$/.test(u.pathname);
}, 'Exact MCC published document host and path required');
const schema = z.object({
    schemaVersion:z.literal(1),
    issuer:z.literal('Medical Counselling Committee (MCC), Government of India'),
    reviewedOn:z.literal('2026-12-26'),
    scope:z.string().min(1),
    closingRankTableStatus:z.literal('not-verified'),
    notes:z.array(z.string().min(1)),
    portalLinks:z.array(z.object({label:z.string().min(1),url:z.enum(portals),description:z.string().min(1)}).strict()).length(4),
    records:z.array(z.object({
        id:z.string().regex(/^20\d{2}-[a-z0-9-]+$/), counsellingYear:z.union([z.literal(2025),z.literal(2026)]),
        round:z.string().min(1), kind:z.enum(MCC_DOCUMENT_KINDS), title:z.string().min(1),
        documentUrl:mccDocument, indexUrl:z.enum(indexes),scope:z.string().min(1),
        reviewStatus:z.enum(['index','pdf-header']),reviewedOn:z.literal('2026-12-26'),
        note:z.string().min(1).optional(),
    }).strict()).length(13),
}).strict();
export type MccGuide = z.infer<typeof schema>;
export type MccSourceRecord = MccGuide['records'][number];
export function validateMccGuide(input: unknown): MccGuide {
    const doc=schema.parse(input), keys=new Set<string>(), urls=new Set<string>();
    if(doc.records.some(r=>r.reviewedOn!==doc.reviewedOn))throw new Error('Review dates disagree');
    for(const record of doc.records){
        if(keys.has(record.id)||urls.has(record.documentUrl))throw new Error('Duplicate official document');
        keys.add(record.id);urls.add(record.documentUrl);
        if(!record.id.startsWith(String(record.counsellingYear)+'-'))throw new Error('Counselling cycle label mismatch');
    }
    if(new Set(doc.portalLinks.map(link=>link.url)).size!==doc.portalLinks.length)throw new Error('Duplicate official portal');
    // No candidate rows, cutoff or numerical rank fields can pass the strict schema.
    return doc;
}
export const mccGuide=validateMccGuide(sourceData);
export type MccGuideFilters = { year:'all'|'2025'|'2026';kind:'all'|typeof MCC_DOCUMENT_KINDS[number];round:string };
export const DEFAULT_MCC_FILTERS: MccGuideFilters={year:'all',kind:'all',round:'all'};
export function filterMccRecords(rows: readonly MccSourceRecord[], filters: MccGuideFilters): MccSourceRecord[] {
    return rows.filter(r=>(filters.year==='all'||String(r.counsellingYear)===filters.year)
        &&(filters.kind==='all'||r.kind===filters.kind)&&(filters.round==='all'||r.round===filters.round));
}
