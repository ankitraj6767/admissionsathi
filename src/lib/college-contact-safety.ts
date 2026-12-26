import { validPublicEvidenceUrl } from '@/lib/public-evidence-url';
import { safeWebUrl } from '@/lib/url';

type PublicContact = { display:string; href:string };
const controls=/[\u0000-\u001F\u007F-\u009F\\]/;

/** A single dialable national/international number. Preserve readable
 * formatting, generate the URI from permitted digits, and only allow an
 * explicitly named bounded extension. Never concatenate arbitrary text,
 * multiple numbers, MMI/USSD, pauses or raw URI parameters into tel:. */
export function safeCollegePhone(value:unknown):PublicContact|null{
    if(typeof value!=='string'||controls.test(value)||value.length>100)return null;
    const display=value.trim();
    const match=/^(\+?[\d(). -]+?)(?:\s+(?:ext\.?|extension|x)\s*(\d{1,6}))?$/i.exec(display);
    if(!match)return null;
    const number=match[1]!.trim();
    if(!/^\+?(?:\d|\(\d)/.test(number)||!/\d\)?$/.test(number))return null;
    // Parentheses are a common area-code format, but an international
    // optional trunk marker (+country (0) ...) is not an actual dial string.
    if(number.startsWith('+')&&number.includes('(0)'))return null;
    if(/\d{7,}[ .-]+\d{7,}/.test(number))return null;
    const unwrapped=number.replace(/\(\d+\)/g,'');
    if(/[()]/.test(unwrapped))return null;
    const digits=number.replace(/[^0-9]/g,'');
    if(digits.length<7||digits.length>15||(number.startsWith('+')&&digits.startsWith('0')))return null;
    return {display,href:'tel:'+(number.startsWith('+')?'+':'')+digits+(match[2]?';ext='+match[2]:'')};
}

/** One plain mailbox, not a mailto template or address list. Common
 * institutional plus/apostrophe tags are encoded as literal recipient data. */
export function safeCollegeMailbox(value:unknown):PublicContact|null{
    if(typeof value!=='string'||controls.test(value)||value.length>320)return null;
    const display=value.trim();
    const match=/^([A-Za-z0-9_+'%-]+(?:\.[A-Za-z0-9_+'%-]+)*)@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)$/.exec(display);
    if(!match||match[1]!.length>64||/%[a-f0-9]{2}/i.test(display))return null;
    const [,local,domain]=match;
    if(domain!.length>253||domain!.split('.').some(label=>!/^([A-Za-z0-9])(?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label))
        ||!/(?:\.[A-Za-z]{2,63}|\.xn--[A-Za-z0-9-]{2,59})$/i.test(domain!)
        ||/(?:^|\.)(?:example\.(?:com|org|net)|invalid|localhost|test|example|local|internal)$/i.test(domain!))return null;
    return {display,href:'mailto:'+encodeURIComponent(local!)+'@'+domain};
}

/** A legacy public HTTP institution website remains a recorded website, not
 * issuer verification. Test the identical URL's HTTPS form for the shared
 * public-host, no credential, no private query/fragment policy; never upgrade
 * the actual destination or claim HTTP is a secure application portal. */
export function safeCollegeWebsite(value:unknown):string|null{
    if(typeof value!=='string'||controls.test(value))return null;
    const href=safeWebUrl(value);
    if(!href)return null;
    try{
        const checked=new URL(href);
        if(checked.port)return null;
        checked.protocol='https:';
        return validPublicEvidenceUrl(checked.href)?href:null;
    }catch{return null;}
}

/** Public read only; preserve safe exact website string for source matching. */
export function publicCollegeContact(value:unknown){
    if(!value||typeof value!=='object'||Array.isArray(value))return {};
    const row=value as Record<string,unknown>;
    const phone=safeCollegePhone(row.phone),email=safeCollegeMailbox(row.email),admissionPhone=safeCollegePhone(row.admissionPhone);
    const website=safeCollegeWebsite(row.website);
    return {...(phone?{phone:phone.display}:{}),...(email?{email:email.display}:{}),
        ...(admissionPhone?{admissionPhone:admissionPhone.display}:{}),
        ...(website&&typeof row.website==='string'?{website:row.website.trim()}:{}),
    };
}
