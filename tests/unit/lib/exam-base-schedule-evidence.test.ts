import { describe, expect, it } from 'vitest';
import { prepareExamBaseScheduleMutation, preserveOmittedExamScheduleFields } from '@/lib/admin/exam-base-schedule-mutation';
import { baseExamIssuerSourceUrl } from '@/lib/exam-calendar-display';
import { baseExamSourceFingerprint, getBaseExamScheduleEvidence } from '@/lib/exam-base-schedule';
const now=new Date('2026-12-25T18:45:00Z');
const start=new Date('2027-01-05'),end=new Date('2027-01-10');
const dates={name:'Other Exam',shortName:'OTHER',conductingBody:'Issuer',officialWebsite:'https://issuer.edu.in/',examYear:2027,registrationStart:start,registrationEnd:end,status:'published'};
const evidence={scheduleSourceUrl:'https://issuer.edu.in/notice.pdf',scheduleSourceRetrievedAt:new Date('2026-12-26'),scheduleSourceNote:'Issuer schedule notice, 2027 registration dates.'};
const reviewed={...dates,...evidence,scheduleSourceFingerprint:baseExamSourceFingerprint({...dates,...evidence},now)};
describe('issuer-linked base schedule claims',()=>{
    it('uses exact known issuer or recorded official hostname, rejecting credentials, other domains and unsafe URLs',()=>{
        expect(baseExamIssuerSourceUrl('JEE Main','https://wrong.edu.in','https://www.nta.gov.in/notice.pdf')).toBe('https://www.nta.gov.in/notice.pdf');
        expect(baseExamIssuerSourceUrl('JEE Main','https://wrong.edu.in','https://wrong.edu.in/file')).toBeUndefined();
        expect(baseExamIssuerSourceUrl('Altered exam label','https://wrong.edu.in','https://wrong.edu.in/file','jee-main')).toBeUndefined();
        expect(baseExamIssuerSourceUrl('CLAT','https://consortiumofnlus.ac.in','https://s3.ap-south-1.amazonaws.com/other/notice.pdf')).toBeUndefined();
        expect(baseExamIssuerSourceUrl('Other','https://issuer.edu.in','https://www.issuer.edu.in/notice.pdf')).toBe('https://www.issuer.edu.in/notice.pdf');
        for(const url of ['https://issuer.edu.in.evil.invalid/notice','https://other.edu.in/notice','https://issuer.edu.in/?token=secret','http://issuer.edu.in/file','https://user:pw@issuer.edu.in/file'])expect(baseExamIssuerSourceUrl('Other','https://issuer.edu.in',url)).toBeUndefined();
    });
    it('requires valid issuer source and date ranges on new public dates, supports unknown dates and draft review',()=>{
        expect(()=>prepareExamBaseScheduleMutation('Exam',null,{...dates},'create',now)).toThrow(/issuer schedule URL/);
        expect(()=>prepareExamBaseScheduleMutation('Exam',null,{...dates,...evidence,registrationStart:end,registrationEnd:start},'create',now)).toThrow(/precedes/);
        expect(()=>prepareExamBaseScheduleMutation('Exam',null,{...dates,...evidence,scheduleSourceRetrievedAt:new Date('2026-12-27')},'create',now)).toThrow(/no later than today/);
        const candidate:Record<string,unknown>={...dates,...evidence};
        prepareExamBaseScheduleMutation('Exam',null,candidate,'create',now);
        expect(candidate.scheduleSourceFingerprint).toMatch(/^[a-f0-9]{64}$/);
        const visible=getBaseExamScheduleEvidence(candidate,now)!;
        expect(visible).toMatchObject({url:evidence.scheduleSourceUrl,checkedOn:'2026-12-26'});
        expect(visible.dates).toEqual([{field:'registrationStart',day:'2027-01-05'},{field:'registrationEnd',day:'2027-01-10'}]);
        expect(JSON.stringify(visible)).not.toContain('Issuer schedule notice');
        expect(()=>prepareExamBaseScheduleMutation('Exam',null,{...dates,status:'draft'},'create',now)).not.toThrow();
        expect(()=>prepareExamBaseScheduleMutation('Exam',null,{...dates,registrationStart:undefined,registrationEnd:undefined},'create',now)).not.toThrow();
    });
    it('preserves untouched legacy metadata and explicit date withdrawal, but requires re-review for new dates',()=>{
        const legacyPatch={description:'Editorial note'};
        expect(()=>prepareExamBaseScheduleMutation('Exam',dates,legacyPatch,'update',now)).not.toThrow();
        expect(legacyPatch).not.toHaveProperty('scheduleSourceFingerprint');
        expect(()=>prepareExamBaseScheduleMutation('Exam',reviewed,{registrationEnd:new Date('2027-01-11')},'update',now)).toThrow(/Recheck/);
        const correction:Record<string,unknown>={registrationEnd:new Date('2027-01-11'),scheduleSourceNote:'Issuer extension notice now closes 11 January.'};
        prepareExamBaseScheduleMutation('Exam',reviewed,correction,'update',now);
        expect(correction.scheduleSourceFingerprint).not.toBe(reviewed.scheduleSourceFingerprint);
        expect(getBaseExamScheduleEvidence({...reviewed,...correction},now)?.dates).toContainEqual({field:'registrationEnd',day:'2027-01-11'});
        const withdrawn:Record<string,unknown>={registrationEnd:undefined};
        prepareExamBaseScheduleMutation('Exam',dates,withdrawn,'update',now);
        expect(withdrawn.scheduleSourceFingerprint).toBeUndefined();
        expect(preserveOmittedExamScheduleFields('Exam',{status:'published'},{status:'published',registrationEnd:undefined,scheduleSourceUrl:undefined})).toEqual({status:'published'});
    });
    it('withholds stale/malformed evidence and does not bulk-publish an unbound sourced draft',()=>{
        for(const changed of [{registrationEnd:new Date('2027-01-11')},{examYear:2028},{conductingBody:'Different issuer'},{scheduleSourceUrl:'https://other.edu.in/notice'},{scheduleSourceFingerprint:undefined},{scheduleSourceRetrievedAt:new Date('2090-01-01')},{status:'draft'}]){
            expect(getBaseExamScheduleEvidence({...reviewed,...changed},now)).toBeNull();
        }
        expect(()=>prepareExamBaseScheduleMutation('Exam',{...dates,...evidence,status:'draft'},{status:'published'},'bulk',now)).toThrow(/individually/);
        expect(()=>prepareExamBaseScheduleMutation('Exam',{...reviewed,status:'scheduled'},{status:'published'},'bulk',now)).not.toThrow();
    });
});
