import { describe,expect,it } from 'vitest';
import { programmeEvidenceSchema } from '@/schemas/programme-evidence.schema';
import { publicProgrammeProvenance,safeProgrammeReviewedDay,safeRecordedProgrammeSource } from '@/lib/programme-source-policy';
import { validateProgrammeReferences } from '@/lib/programme-reference-fallback';
import first from '../../../data/verified/programmes-1.json';
import second from '../../../data/verified/programmes-2.json';
import third from '../../../data/verified/programmes-3.json';
const sourceId='IR-E-U-0456';
const input={id:'0123456789abcdef01234567',expectedUpdatedAt:'2026-12-25T12:00:00.000Z',programmeSourceUrl:'https://iitm.ac.in/programme',admissionsUrl:'https://iitm.ac.in/admissions',retrievedOn:'2026-12-24',admissionStatus:'unknown',studyMode:'unknown',evidenceNote:'Reviewed reference'};
describe('safe public programme source links',()=>{
    it('rejects credential, signed query/fragment, private host, control and non-HTTPS links on writes and public reads',()=>{
        const forbidden=['http://iitm.ac.in/notice','https://example.invalid','https://name:pass@iitm.ac.in/notice','https://iitm.ac.in/notice?credential=secret','https://iitm.ac.in/notice?sid=private','https://iitm.ac.in/file?X-Amz-Credential=secret','https://iitm.ac.in/file?X-Goog-Signature=private','https://iitm.ac.in/page#access_token=secret','https://iitm.ac.in/page#/portal?refresh_token=private','https://iitm.ac.in/notice#?id_token=secret','https://iitm.ac.in/notice#%2Fportal%3Faccess_token%3Dsecret','https://iitm.ac.in/file?sig=private','https://iitm.ac.in/notice?client_secret=private','https://iitm.ac.in/notice\u0000'];
        for(const value of forbidden){
            expect(safeRecordedProgrammeSource(value,sourceId)).toBeNull();
            expect(programmeEvidenceSchema.safeParse({...input,admissionsUrl:value}).success,value).toBe(false);
        }
        expect(safeRecordedProgrammeSource('https://iitm.ac.in/notice.pdf#page=3',sourceId)).toBe('https://iitm.ac.in/notice.pdf#page=3');
    });
    it('retains all 97 actual reviewed programme/admission links and exact known issuer boundary, not a lookalike host',()=>{
        const institutions=validateProgrammeReferences([first,second,third]);
        expect(institutions.flatMap(i=>i.programmes)).toHaveLength(97);
        for(const row of institutions)for(const programme of row.programmes){
            expect(safeRecordedProgrammeSource(programme.programmeSourceUrl,row.sourceId),row.sourceId+' '+programme.programmeName).toBeTruthy();
            expect(safeRecordedProgrammeSource(programme.admissionsUrl,row.sourceId,'admissions'),row.sourceId+' '+programme.programmeName).toBeTruthy();
        }
        expect(safeRecordedProgrammeSource('https://iitm.ac.in.other.edu/notice',sourceId)).toBeNull();
        expect(safeRecordedProgrammeSource('https://josaa.nic.in/notice',sourceId)).toBeNull();
        expect(safeRecordedProgrammeSource('https://josaa.nic.in/notice',sourceId,'admissions')).toBeTruthy();
        expect(safeRecordedProgrammeSource('https://institute.edu/notice','manual:example')).toBeTruthy();
    });
    it('keeps only safe exact provenance strings and actual nonfuture date; never emits raw note or additional links',()=>{
        const value=publicProgrammeProvenance({sourceId,programmeSourceUrl:'https://iitm.ac.in/notice#page=1',admissionsUrl:'https://unrelated.edu/admissions',retrievedOn:'2026-12-24',evidenceNote:'editor private',additionalEvidenceUrls:['https://iitm.ac.in?token=secret'],admissionRoute:'private'});
        expect(value).toEqual({sourceId,programmeSourceUrl:'https://iitm.ac.in/notice#page=1',admissionsUrl:'',retrievedOn:'2026-12-24'});
        expect(publicProgrammeProvenance({sourceId,programmeSourceUrl:'https://iitm.ac.in?sid=private',admissionsUrl:'https://other.edu/',retrievedOn:'2026-12-24'})).toEqual({sourceId,programmeSourceUrl:'',admissionsUrl:'',retrievedOn:''});
        expect(publicProgrammeProvenance({sourceId:{bad:'record'},programmeSourceUrl:'https://iitm.ac.in/notice',retrievedOn:'2026-12-24'})).toEqual({sourceId:'',programmeSourceUrl:'',admissionsUrl:'',retrievedOn:''});
        const now=new Date('2026-12-25T18:35:00Z');
        expect(safeProgrammeReviewedDay('2026-12-26',now)).toBe('2026-12-26');
        for(const invalid of ['2026-12-27','2026-02-30','2026-12-26T00:00:00Z','1900-01-01'])expect(safeProgrammeReviewedDay(invalid,now)).toBeUndefined();
    });
});
