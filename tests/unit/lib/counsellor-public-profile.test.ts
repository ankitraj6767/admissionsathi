import { describe,expect,it } from 'vitest';
import { counsellorRequestState,namedCounsellorParam,recordedCounsellorRating,toCounsellorSummary,type PublicCounsellorDirectoryFields } from '@/lib/counselling/public-profile';
const profile={name:'Example person',slug:'example-person',status:'active',isDeleted:false,isAcceptingLeads:true,sessionModes:['Phone Call'],freeSessionMinutes:30,experienceYears:0,rating:{count:0,average:5},languages:['English'],specializations:['Engineering'],isFeatured:true} as PublicCounsellorDirectoryFields;
describe('public counsellor profile projection',()=>{
    it('does not serialize private identity, contacts, booking templates or unsupported fields into the client summary',()=>{
        const summary=toCounsellorSummary({...profile,email:'private@example.edu',phone:'secret',meetingLinkTemplate:'private',user:'private-id'} as PublicCounsellorDirectoryFields);
        expect(summary).toMatchObject({requestState:'request-preferences',experience:'0 years recorded',rating:'No recorded ratings',sessionModes:['Phone Call']});
        expect(JSON.stringify(summary)).not.toMatch(/private|secret|meetingLink/);
        expect(recordedCounsellorRating({count:5,average:Infinity})).toBe('Rating not reported');
        expect(recordedCounsellorRating({count:4,average:4.5})).toBe('4.5 / 5 · 4 recorded ratings');
    });
    it('never treats unknown accepting status, blocked profiles, unsupported modes or malformed duration as named request options',()=>{
        expect(counsellorRequestState({...profile,isAcceptingLeads:false})).toBe('not-accepting');
        expect(counsellorRequestState({...profile,isDeleted:true})).toBe('not-accepting');
        expect(counsellorRequestState({...profile,sessionModes:[]})).toBe('request-options-unknown');
        expect(counsellorRequestState({...profile,sessionModes:['In Person']})).toBe('request-options-unknown');
        expect(counsellorRequestState({...profile,freeSessionMinutes:0})).toBe('request-options-unknown');
    });
    it('keeps malformed or duplicate named preferences explicit rather than general request',()=>{
        expect(namedCounsellorParam(undefined)).toEqual({requested:false});
        expect(namedCounsellorParam('example-person')).toEqual({requested:true,slug:'example-person'});
        for(const value of ['','../hidden',['example-person','other'],null])expect(namedCounsellorParam(value)).toEqual({requested:true});
    });
});
