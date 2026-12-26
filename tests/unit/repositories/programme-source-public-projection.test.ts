import { describe,expect,it,vi } from 'vitest';
const reads=vi.hoisted(()=>({find:vi.fn(),aggregate:vi.fn()}));
vi.mock('@/db/repositories/base.repository',()=>({findLean:reads.find,aggregateLean:reads.aggregate,findOneLean:vi.fn(),countDocs:vi.fn(),paginate:vi.fn(),distinctLean:vi.fn(),listSlugRows:vi.fn()}));
import { listCollegeCourses,listCourseCollegeFeeOptions } from '@/db/repositories/college.repository';
const id='0123456789abcdef01234567';
const row={_id:'programme',college:id,collegeName:'Institution',collegeSlug:'institution',courseName:'Programme',status:'active',provenance:{sourceId:'IR-E-U-0456',programmeSourceUrl:'https://iitm.ac.in/programme',admissionsUrl:'https://iitm.ac.in?token=secret',retrievedOn:'2026-12-24',evidenceNote:'editor private note',additionalEvidenceUrls:['private']},institution:{name:'Institution',slug:'institution'}};
describe('public programme source projection',()=>{
    it('loads only consumed public provenance fields and strips unsafe values before cached college/course rows',async()=>{
        reads.find.mockResolvedValue([row]);reads.aggregate.mockResolvedValue([row]);
        const fromCollege=await listCollegeCourses(id);
        expect(reads.find.mock.calls[0][2].projection).toMatchObject({'provenance.sourceId':1,'provenance.programmeSourceUrl':1,'provenance.admissionsUrl':1,'provenance.retrievedOn':1});
        expect(reads.find.mock.calls[0][2].projection).not.toHaveProperty('provenance');
        const fromCourse=await listCourseCollegeFeeOptions(id);
        for(const record of [...fromCollege,...fromCourse]){
            expect(record.provenance).toEqual({sourceId:row.provenance.sourceId,programmeSourceUrl:row.provenance.programmeSourceUrl,admissionsUrl:'',retrievedOn:'2026-12-24'});
            expect(JSON.stringify(record.provenance)).not.toMatch(/token=secret|editor private|additionalEvidenceUrls/);
        }
    });
});
