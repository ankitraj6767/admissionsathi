import {z} from 'zod';
import {EVIDENCE_REQUEST_TOPICS} from '@/lib/evidence-requests';
const id=z.string().regex(/^[a-f0-9]{24}$/i);
const reviewDay=z.string().date();
const topic=z.enum(EVIDENCE_REQUEST_TOPICS);
export const evidenceResponseSelectionSchema=z.object({collegeSlug:z.string().regex(/^[a-z0-9][a-z0-9-]{0,159}$/),programmeId:id.nullable(),topic}).strict();
export type EvidenceResponseSelection=z.infer<typeof evidenceResponseSelectionSchema>;
const response=z.discriminatedUnion('kind',[
 z.object({kind:z.literal('source_link'),sourceUrl:z.string().max(700).url(),reviewedOn:reviewDay}).strict(),
 z.object({kind:z.literal('unresolved'),sourceUrl:z.null(),reviewedOn:reviewDay}).strict(),
]);
export const evidenceResponseInputSchema=z.discriminatedUnion('operation',[
 z.object({operation:z.literal('stage'),selection:evidenceResponseSelectionSchema,expectedRevision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-2),response}).strict(),
 z.object({operation:z.literal('publish'),selection:evidenceResponseSelectionSchema,expectedRevision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-2)}).strict(),
 z.object({operation:z.literal('withdraw'),selection:evidenceResponseSelectionSchema,expectedRevision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-2)}).strict(),
]);
export type EvidenceResponseInput=z.infer<typeof evidenceResponseInputSchema>;
export type EvidenceResponseContent=z.infer<typeof response>;
const fingerprint=z.string().regex(/^[a-f0-9]{64}$/);
/** Strict snapshot check: use the discriminated shapes rather than an intersection
 * that lets arbitrary properties pass through a Mixed field. */
export const evidenceResponseSnapshotSchema=z.discriminatedUnion('kind',[
 z.object({kind:z.literal('source_link'),sourceUrl:z.string().max(700).url(),reviewedOn:reviewDay,fingerprint,sourceId:z.string().min(1).max(100)}).strict(),
 z.object({kind:z.literal('unresolved'),sourceUrl:z.null(),reviewedOn:reviewDay,fingerprint,sourceId:z.string().min(1).max(100)}).strict(),
]);
export type EvidenceResponseSnapshot=z.infer<typeof evidenceResponseSnapshotSchema>;
export type EvidenceResponseView=EvidenceResponseContent;
export type EvidenceResponseEditorView={revision:number;draft:EvidenceResponseView|null;published:EvidenceResponseView|null};
export type OwnerEvidenceResponse={requestKey:string;response:EvidenceResponseView};
export const MAX_OWNER_RESPONSE_KEYS=240;
