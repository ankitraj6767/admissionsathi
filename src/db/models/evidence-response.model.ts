import 'server-only';
import {Schema,type Model,type Types} from 'mongoose';
import {registerModel,baseSchemaOptions} from './shared/base';
import {EVIDENCE_REQUEST_TOPICS,type EvidenceRequestTopic} from '@/lib/evidence-requests';
import {evidenceResponseSnapshotSchema,type EvidenceResponseSnapshot} from '@/lib/evidence-responses';

/** Public scope-only data. No owner IDs, request row IDs, contact or free text. */
export interface EvidenceResponseDoc {
 _id:string;college:Types.ObjectId;programme:Types.ObjectId|null;topic:EvidenceRequestTopic;revision:number;
 draft?:EvidenceResponseSnapshot;published?:EvidenceResponseSnapshot;
 createdAt:Date;updatedAt:Date;
}
const snapshot={type:Schema.Types.Mixed,default:undefined,validate:(value:unknown)=>evidenceResponseSnapshotSchema.safeParse(value).success};
const schema=new Schema<EvidenceResponseDoc>({
 _id:{type:String,required:true,match:/^[a-f0-9]{64}$/},college:{type:Schema.Types.ObjectId,required:true},programme:{type:Schema.Types.ObjectId,default:null},
 topic:{type:String,enum:EVIDENCE_REQUEST_TOPICS,required:true},revision:{type:Number,required:true,min:0,max:Number.MAX_SAFE_INTEGER-1},
 draft:{...snapshot,select:false},published:snapshot,
},baseSchemaOptions);
export const EvidenceResponse=registerModel<EvidenceResponseDoc,Model<EvidenceResponseDoc>>('EvidenceResponse',schema);
