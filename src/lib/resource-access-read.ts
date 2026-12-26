import 'server-only';
import { cache } from 'react';
import { getResourceBySlug } from '@/db/repositories/content.repository';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { validResourceSlug } from './resource-access';

export const readLiveResource = cache(async (slug:string)=>{
    if(!validResourceSlug(slug))return {status:'ready' as const,resource:null};
    try{
        const resource=await withHealthyReads(()=>getResourceBySlug(slug));
        if(!resource||resource.slug!==slug||resource.status!=='published'||resource.isDeleted===true)return {status:'ready' as const,resource:null};
        return {status:'ready' as const,resource};
    }catch(error){
        if(error instanceof UncacheableRead)return {status:'unavailable' as const,resource:null};
        throw error;
    }
});
