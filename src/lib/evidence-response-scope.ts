import 'server-only';
import {createHash} from 'node:crypto';
import {programmeIssuerHosts,safeRecordedProgrammeSource,safeProgrammeReviewedDay} from '@/lib/programme-source-policy';
import type {ProgrammeReferenceInstitution} from '@/lib/programme-reference-fallback';
import {evidenceResponseSnapshotSchema,type EvidenceResponseContent,type EvidenceResponseSnapshot,type EvidenceResponseView} from '@/lib/evidence-responses';
import type {EvidenceRequestTopic} from '@/lib/evidence-requests';
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export type EvidenceResponseScope={id:string;fingerprint:string;sourceId:string;collegeId:string;collegeSlug:string;programmeId:string|null;topic:EvidenceRequestTopic};
const objectId=/^[a-f0-9]{24}$/i;
export function evidenceResponseScope(collegeId:string,collegeSlug:string,identity:ProgrammeReferenceInstitution,topic:EvidenceRequestTopic,programme?:{id:string;name:string;sourceUrl:string}):EvidenceResponseScope|null{
 if(!objectId.test(collegeId)||programme&&!objectId.test(programme.id)||!Object.hasOwn(programmeIssuerHosts,identity.sourceId)||!/^[a-z0-9][a-z0-9-]{0,159}$/.test(collegeSlug))return null;
 const cid=collegeId.toLowerCase(),pid=programme?.id.toLowerCase()??null;
 const id=hash(['evidence-response-v1',cid,pid,topic]);
 const fingerprint=hash(['scope-v1',cid,collegeSlug,identity.sourceId,identity.institutionName,identity.city,identity.state,identity.officialWebsite,pid,programme?.name??null,programme?.sourceUrl??null,topic]);
 return {id,fingerprint,sourceId:identity.sourceId,collegeId:cid,collegeSlug,programmeId:pid,topic};
}
export function safeEvidenceResponseContent(content:EvidenceResponseContent,scope:EvidenceResponseScope,now=new Date()):EvidenceResponseSnapshot|null{
 if(!safeProgrammeReviewedDay(content.reviewedOn,now)||!Object.hasOwn(programmeIssuerHosts,scope.sourceId))return null;
 if(content.kind==='unresolved')return {...content,fingerprint:scope.fingerprint,sourceId:scope.sourceId};
 const url=safeRecordedProgrammeSource(content.sourceUrl,scope.sourceId,'programme');
 if(!url)return null;
 const parsed=new URL(url);
 // Intentionally institution-host only and no query/fragment; prevents private
 // access tokens and arbitrary counselling portal scopes entering this MVP.
 if(parsed.protocol!=='https:'||parsed.search||parsed.hash||parsed.username||parsed.password||parsed.port)return null;
 try {
  if (/(?:^|\/)(?:login|signin|sign-in|password|reset-password|token|oauth|session|profile|dashboard|account|auth)(?:\/|$)/i.test(decodeURIComponent(parsed.pathname))) return null;
 } catch { return null; }
 return {kind:'source_link',sourceUrl:url,reviewedOn:content.reviewedOn,fingerprint:scope.fingerprint,sourceId:scope.sourceId};
}
export function publicEvidenceResponse(value:unknown,scope:EvidenceResponseScope,now=new Date()):EvidenceResponseView|null{
 const parsed=evidenceResponseSnapshotSchema.safeParse(value);
 if(!parsed.success||parsed.data.fingerprint!==scope.fingerprint||parsed.data.sourceId!==scope.sourceId)return null;
 const {kind,sourceUrl,reviewedOn}=parsed.data;
 const content:EvidenceResponseContent=kind==='source_link'?{kind,sourceUrl:sourceUrl as string,reviewedOn}:{kind,sourceUrl:null,reviewedOn};
 const checked=safeEvidenceResponseContent(content,scope,now);
 if(!checked||checked.sourceUrl!==sourceUrl)return null;
 return content;
}
