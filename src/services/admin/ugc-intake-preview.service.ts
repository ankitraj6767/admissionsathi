import 'server-only';
import {AuthorizationError,can,isStaff,type SessionActor} from '@/lib/auth/rbac';
import {connectToDatabase} from '@/db/connect';
import {College,Ranking} from '@/db/models/college.model';
import {State,City} from '@/db/models/geo.model';
import {getUgcIntakeSourceReview,makeUgcIntakePreview} from '@/lib/admin/ugc-intake-preview';
import type {UgcCollisionDocuments} from '@/lib/admin/ugc-intake-policy.mjs';

export const UGC_INTAKE_SCAN_CAP=20_000;
type Actor=Pick<SessionActor,'roles'|'permissions'>;
export function assertUgcIntakePermission(actor:Actor){
    if(!isStaff(actor)||!can(actor,'college.read')||!can(actor,'college.create'))throw new AuthorizationError();
}

export async function readUgcIntakeCollisionDocuments():Promise<UgcCollisionDocuments|null>{
    // All college and historical ranking states are protected, including
    // deleted/archived records. No owner identifiers or private details read.
    await connectToDatabase();
    const limit=UGC_INTAKE_SCAN_CAP+1;
    const [colleges,rankings,states,cities]=await Promise.all([
        College.find({},'_id name shortName aliases slug cityName stateName contact.website dataSourceNote',{includeDeleted:true}).limit(limit).maxTimeMS(5000).lean().exec(),
        Ranking.find({},'_id collegeName',{includeDeleted:true}).limit(limit).maxTimeMS(5000).lean().exec(),
        State.find({},'_id name status',{includeDeleted:true}).limit(limit).maxTimeMS(5000).lean().exec(),
        City.find({},'_id name state stateName status',{includeDeleted:true}).limit(limit).maxTimeMS(5000).lean().exec(),
    ]);
    if([colleges,rankings,states,cities].some(rows=>rows.length>=limit))return null;
    return {colleges,rankings,states,cities};
}
export async function getUgcIntakePreview(actor:Actor,kind:unknown,sourceId:unknown,read=readUgcIntakeCollisionDocuments){
    assertUgcIntakePermission(actor);
    const review=getUgcIntakeSourceReview(kind,sourceId);
    if(!review)return null;
    if(!review.candidate)return makeUgcIntakePreview(review,null);
    try{return makeUgcIntakePreview(review,await read());}
    catch{return makeUgcIntakePreview(review,null);}
}
