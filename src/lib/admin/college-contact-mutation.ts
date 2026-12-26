import { ConflictError } from '@/lib/action-helpers';
import { safeCollegeMailbox, safeCollegePhone, safeCollegeWebsite } from '@/lib/college-contact-safety';

type Values=Record<string,unknown>;
export const COLLEGE_CONTACT_FIELDS=['contact.phone','contact.email','contact.website','contact.admissionPhone'] as const;
const validators={
    'contact.phone':safeCollegePhone,'contact.email':safeCollegeMailbox,'contact.website':safeCollegeWebsite,'contact.admissionPhone':safeCollegePhone,
};
function priorValue(previous:Values|null,field:string):unknown{
    if(!previous)return undefined;
    if(Object.hasOwn(previous,field))return previous[field];
    return previous.contact&&typeof previous.contact==='object'?(previous.contact as Values)[field.slice('contact.'.length)]:undefined;
}
/** Reject changed malformed contacts, leave legacy untouched input untouched;
 * an explicit clear is still allowed. Never auto-correct stored identity. */
export function validateCollegeContactMutation(previous:Values|null,patch:Values):void{
    for(const field of COLLEGE_CONTACT_FIELDS){
        if(!Object.hasOwn(patch,field))continue;
        const next=patch[field],prior=priorValue(previous,field);
        if(previous&&next===prior){delete patch[field];continue;}
        if(next===undefined||next===null||next==='')continue;
        const validated=validators[field](next);
        if(!validated){
            const description=field.endsWith('email')?'one public email mailbox, without recipient lists or message parameters':field.endsWith('website')?'a public institution website without credentials or private/signed link parameters':'one callable phone number, with an optional explicit extension (no dial codes or number lists)';
            throw new ConflictError('Enter '+description+'.');
        }
        if(field==='contact.website'&&typeof validated==='string')patch[field]=validated;
    }
}
