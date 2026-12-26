import {z} from 'zod';
import reviewed from '../../data/verified/official-exam-resource-catalogue.json';
import {OFFICIAL_EXAM_RESOURCES,EXAM_RESOURCE_EXAMS,examResourceYearLabel} from '../config/official-exam-resources';
const txt=(n:number)=>z.string().min(1).max(n);
const slug=z.string().regex(/^[a-z0-9-]{2,140}$/);
const refSchema=z.object({
    sourceId:slug,issuer:txt(160),resourceKind:z.enum(['syllabus','pattern','papers','mock']),
    periodLabel:txt(80),reviewedOn:z.literal('2026-12-26'),availability:z.enum(['listed','page','pdf']),
    accessScope:z.literal('issuer-terms-not-verified'),
}).strict();
const entrySchema=refSchema.extend({
    slug,title:txt(250),type:z.literal('guide'),examSlug:slug,relatedExamName:txt(100),
    yearFrom:z.number().int().min(1990).max(2100),yearTo:z.number().int().min(1990).max(2100),
    scope:txt(350),description:txt(1200),externalUrl:z.string().url().max(2000),
}).strict();
const schema=z.object({schemaVersion:z.literal(1),reviewedOn:z.literal('2026-12-26'),
    scope:z.literal('external-official-reference-only'),records:z.array(entrySchema).length(24)}).strict();
export type OfficialResourceMetadata=z.infer<typeof refSchema>;
export type OfficialResourceCatalogue=z.infer<typeof schema>;
export type OfficialResourceEntry=OfficialResourceCatalogue['records'][number];
const keys=new Set(['jeemain.nta.nic.in','jeeadv.ac.in','gate2027.iitm.ac.in','neet.nta.nic.in','cuet.nta.nic.in','nta.gov.in','consortiumofnlus.ac.in','nationallawuniversitydelhi.in','xatonline.in','www.xatonline.in']);
export function officialResourceMetadata(r:OfficialResourceEntry):OfficialResourceMetadata{
    return {sourceId:r.sourceId,issuer:r.issuer,resourceKind:r.resourceKind,periodLabel:r.periodLabel,reviewedOn:r.reviewedOn,availability:r.availability,accessScope:r.accessScope};
}
export function validateOfficialResourceCatalogue(input:unknown):OfficialResourceCatalogue{
    const parsed=schema.parse(input),expected=schema.parse(reviewed);
    if(JSON.stringify(parsed)!==JSON.stringify(expected))throw new Error('Manifest differs from pinned reviewed official resource catalogue');
    const sourceRows=OFFICIAL_EXAM_RESOURCES.filter(r=>r.availability!=='pending');
    if(sourceRows.length!==parsed.records.length)throw new Error('Official exam source catalogue drift');
    const seen=new Set<string>(),urls=new Set<string>();
    for(const row of parsed.records){
        const r=sourceRows.find(r=>r.id===row.sourceId),u=new URL(row.externalUrl);
        if(!r||seen.has(r.id)||urls.has(u.href)||u.protocol!=='https:'||u.username||u.password||u.port||!keys.has(u.hostname)
            ||row.slug!=='official-'+r.id||row.title!==r.title||row.examSlug!==r.exam||row.relatedExamName!==EXAM_RESOURCE_EXAMS[r.exam]
            ||row.externalUrl!==r.url||row.issuer!==r.issuer||row.resourceKind!==r.kind||row.availability!==r.availability
            ||row.periodLabel!==examResourceYearLabel(r)||row.yearFrom!==r.yearFrom||row.yearTo!==r.yearTo
            ||row.scope!==r.scope||row.description!==r.detail||row.reviewedOn!==r.checkedOn)
            throw new Error('Unreviewed or duplicated official issuer reference');
        seen.add(r.id);urls.add(u.href);
    }
    return parsed;
}
let catalogue:OfficialResourceCatalogue|null=null;
try{catalogue=validateOfficialResourceCatalogue(reviewed);}catch{/* fail closed */}
type StoredOfficialResource={
    slug?:unknown;type?:unknown;title?:unknown;description?:unknown;relatedExamName?:unknown;externalUrl?:unknown;
    officialReference?:unknown;status?:unknown;isDeleted?:unknown;
    isFree?:unknown;requiresLogin?:unknown;fileUrl?:unknown;videoUrl?:unknown;contentHtml?:unknown;price?:unknown;
};
/** Candidate metadata for a listing, not proof of asset absence or source access. */
export function getOfficialResourceCandidate(row:StoredOfficialResource):OfficialResourceMetadata|null{
    if(!catalogue||row.status!=='published'||row.isDeleted!==false||row.type!=='guide'
        ||row.isFree!==null||row.requiresLogin!==null)return null;
    const candidate=catalogue.records.find(r=>r.slug===row.slug);
    if(!candidate||row.title!==candidate.title||row.relatedExamName!==candidate.relatedExamName
        ||row.description!==candidate.description)return null;
    const marker=refSchema.safeParse(row.officialReference);
    return marker.success&&JSON.stringify(marker.data)===JSON.stringify(officialResourceMetadata(candidate))?marker.data:null;
}
/**
 * This is a public issuer-reference identity, not an entitlement.
 * Call only with the full access/protection projection. No local asset/body
 * is ever returned here or permitted to hitchhike on a source reference.
 */
export function getOfficialResourceReference(row:StoredOfficialResource):OfficialResourceEntry|null{
    const marker=getOfficialResourceCandidate(row);
    if(!marker||!catalogue||row.fileUrl!=null||row.videoUrl!=null||row.contentHtml!=null||row.price!=null)return null;
    const candidate=catalogue.records.find(r=>r.sourceId===marker.sourceId);
    return candidate&&row.externalUrl===candidate.externalUrl?candidate:null;
}
