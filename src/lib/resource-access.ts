import { safeCmsDestination, safeWebUrl } from '@/lib/url';

export type ResourceAccess = 'public' | 'login' | 'paid' | 'unknown';

/** Undefined means no marker on an ordinary record; explicit null or any malformed
 * stored marker cannot establish a legacy entitlement. */
export function hasOfficialReferenceMarker(resource:{officialReference?:unknown}):boolean {
    return Object.hasOwn(resource,'officialReference') && resource.officialReference!==undefined;
}

/** An absent legacy flag cannot establish an entitlement. A paid record never
 * grants access merely because its price is zero or the visitor signs in. */
export function resourceAccess(resource:{isFree?:unknown;requiresLogin?:unknown;officialReference?:unknown}):ResourceAccess {
    // Issuer-only references never establish an entitlement, even with inconsistent legacy flags.
    if(hasOfficialReferenceMarker(resource))return 'unknown';
    if(resource.isFree===false)return 'paid';
    if(resource.isFree!==true)return 'unknown';
    if(resource.requiresLogin===true)return 'login';
    return resource.requiresLogin===false?'public':'unknown';
}
export function resourceAccessLabel(resource:{isFree?:unknown;requiresLogin?:unknown;price?:unknown;officialReference?:unknown}):string {
    const access=resourceAccess(resource);
    if(access==='public'||access==='login')return 'Free';
    if(access==='paid')return typeof resource.price==='number'&&Number.isFinite(resource.price)&&resource.price>0?
        'Paid · recorded price ₹'+resource.price.toLocaleString('en-IN',{maximumFractionDigits:2}):'Paid · price not confirmed';
    return 'Access terms not recorded';
}
export function resourceAssetHref(value:unknown,localAllowed=false):string|null {
    const link=localAllowed?safeCmsDestination(value):typeof value==='string'?safeWebUrl(value):null;
    if(!link)return null;
    if(link.startsWith('/')&&!link.startsWith('//'))return localAllowed?link:null;
    try{
        const url=new URL(link);
        return url.protocol==='https:'&&!url.username&&!url.password&&!url.port?url.href:null;
    }catch{return null;}
}
export function validResourceSlug(value:unknown):value is string {
    return typeof value==='string'&&/^[a-z0-9][a-z0-9-]{1,139}$/.test(value);
}
