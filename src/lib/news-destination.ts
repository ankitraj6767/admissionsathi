import { safeHref, safeWebUrl } from '@/lib/url';
import { publicSearchResultHref } from '@/lib/search-results-presentation';

// Public editorial links are not a channel for capability URLs or personal
// callback data. Reject the entire destination instead of publishing a
// seemingly safe but broken/altered link.
const sensitiveKey = /(?:token|password|passwd|secret|signature|credential|session|authorization|apikey|accesskey|authkey|privatekey|sharekey|callback|redirect|returnurl|nexturl|recovery|unsubscribe|verify|otp|email|phone|^auth$|^key$|^share$|^state$)/i;
// Existing public directory/tool filter vocabulary. An unknown key may be a
// capability by another name; don't expose arbitrary authored query baggage.
const repeatablePublicFilters=new Set(['ownership','approval','accreditation','benefit']);
const publicFilterKeys=new Set('q type year page sort category tag state city course exam level stream ownership ownershiptype approval accreditation rating hostel placement college colleges slugs degree mode studymode fee feemin feemax maxfee minfee rank ranking region admissionregion categorycolumn categorycode branch institute programme program quota seattype genderpool pool phase round scope group stage choicecode campus typecode jamPaper cono examtype duration benefit provider scholarship deadline deadlineFrom deadlineTo school level subject gender counsellor date month cycle edition'.toLowerCase().split(' '));
function safeParameters(url:URL,internal:boolean):boolean {
    const keys=new Set<string>();
    const safeKey=(raw:string,filterOnly=internal)=>{
        // URLSearchParams decoded one layer; ambiguous extra escapes are not
        // accepted as public filter/source keys.
        if(!/^[a-z0-9_.-]{1,80}$/i.test(raw))return false;
        const key=raw.replace(/[_.-]/g,'');
        if(sensitiveKey.test(key)&&!(internal&&key.toLowerCase()==='state'))return false;
        return !filterOnly||publicFilterKeys.has(key.toLowerCase());
    };
    for(const [key,value] of url.searchParams) {
        if(!safeKey(key)||value.length>500||/[\u0000-\u001f\u007f]/.test(value))return false;
        if(/(?:^|[?&#;])(?:access[_-]?token|token|password|secret|signature|authorization|share)=/i.test(value))return false;
        if(internal&&keys.has(key.toLowerCase())&&!repeatablePublicFilters.has(key.toLowerCase()))return false;
        keys.add(key.toLowerCase());
    }
    // Fragment-based OAuth tokens must not be published either. Ordinary
    // document anchors (including PDF #page=2) remain valid.
    if(url.hash.length>500)return false;
    try {
        const fragment=decodeURIComponent(url.hash.slice(1));
        if(/[\u0000-\u001f\u007f]/.test(fragment)||/%(?:25|3d|26)/i.test(fragment))return false;
        for(const match of fragment.matchAll(/(?:^|[?&])([^?&=]+)=/g))if(!safeKey(match[1],false))return false;
    } catch { return false; }
    return true;
}

function sameSiteHost(url:URL,canonicalSiteUrl?:string):boolean {
    if(!canonicalSiteUrl)return false;
    const host=(v:URL)=>v.hostname.toLowerCase().replace(/^www\./,'').replace(/\.$/,'');
    try{return host(url)===host(new URL(canonicalSiteUrl));}catch{return false;}
}
function webUrl(value?:string|null):URL|null {
    const href=safeWebUrl(value);
    if(!href||!/^https?:\/\//i.test(href))return null;
    try {
        const url=new URL(href);
        return url.hostname&&!url.username&&!url.password?url:null;
    } catch { return null; }
}

/** Admin-entered external links are labelled linked sources, not automatically official notices. */
export function publicNewsSource(value?: string | null,canonicalSiteUrl?:string): string | null {
    const url=webUrl(value);
    // Never let an internal URL rejected by the public-path gate reappear as
    // an external link (including HTTP/www aliases of the configured site).
    if(!url||url.protocol!=='https:'||url.port||sameSiteHost(url,canonicalSiteUrl)||!safeParameters(url,false))return null;
    return url.href;
}

/** Editorial destinations can link only to public root-relative route shapes. */
export function publicNewsInternalPath(value?: string | null, canonicalSiteUrl?: string): string | null {
    const href=safeHref(value);
    if(!href||href.startsWith('//'))return null;
    try {
        const origin=canonicalSiteUrl?new URL(canonicalSiteUrl).origin:'https://admissionsathi.invalid';
        const explicit=href.startsWith('/')?null:webUrl(href);
        if(!href.startsWith('/')&&(!explicit||!sameSiteHost(explicit,canonicalSiteUrl)||explicit.port))return null;
        const url=explicit??new URL(href,origin);
        if(!href.startsWith('/')&&!canonicalSiteUrl||href.startsWith('/')&&url.origin!==origin)return null;
        const path=publicSearchResultHref(url.pathname+url.search+url.hash);
        // Public routes use ASCII slug segments; tokens or encoded ambiguous
        // path separators are not valid editorial route shapes.
        if(!path||/^\/directory-view(?:\/|$)/i.test(path)||!/^\/(?:[a-z0-9][a-z0-9-]{0,139}(?:\/[a-z0-9][a-z0-9-]{0,139}){0,5})?\/?$/i.test(new URL(path,origin).pathname)||!safeParameters(url,true))return null;
        return path;
    } catch {return null;}
}
