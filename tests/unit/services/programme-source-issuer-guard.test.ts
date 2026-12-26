import { beforeEach,describe,expect,it,vi } from 'vitest';
const mocks=vi.hoisted(()=>({find:vi.fn(),update:vi.fn(),connect:vi.fn(async()=>undefined)}));
vi.mock('@/db/connect',()=>({connectToDatabase:mocks.connect}));
vi.mock('@/db/models/college.model',()=>({CollegeCourse:{findById:mocks.find,findOneAndUpdate:mocks.update}}));
import { updateProgrammeEvidence } from '@/services/admin/programme-evidence.service';
import type { SessionActor } from '@/lib/auth/rbac';
const id='0123456789abcdef01234567';
const actor:SessionActor={id:'0123456789abcdef01234568',name:'Editor',email:'editor@example.invalid',roles:['college_manager'],permissions:['college.read','college.update']};
const row={_id:id,collegeName:'Institution',collegeSlug:'institution',courseName:'Programme',level:'UG',durationLabel:'4 years',updatedAt:new Date('2026-12-24T00:00:00Z'),status:'active',provenance:{sourceId:'IR-E-U-0456',programmeSourceUrl:'https://iitm.ac.in/programme',admissionsUrl:'https://iitm.ac.in/admissions',retrievedOn:'2026-12-24',additionalEvidenceUrls:['https://iitm.ac.in/notice']}};
const input={id,expectedUpdatedAt:row.updatedAt.toISOString(),programmeSourceUrl:'https://iitm.ac.in/new-programme',admissionsUrl:'https://josaa.nic.in/2027',retrievedOn:'2026-12-24',admissionStatus:'unknown',studyMode:'unknown',evidenceNote:'Recorded reference'};
const chain=(value:unknown)=>({select:()=>chain(value),maxTimeMS:()=>chain(value),lean:()=>chain(value),exec:async()=>value});
describe('admin programme source identity guard',()=>{
    beforeEach(()=>{mocks.find.mockReset();mocks.update.mockReset();mocks.find.mockReturnValue(chain(row));mocks.update.mockReturnValue(chain(row));});
    it('rejects an unrelated domain for recognized imported source before any mutation',async()=>{
        await expect(updateProgrammeEvidence(actor,{...input,programmeSourceUrl:'https://unrelated.edu/programme'})).rejects.toMatchObject({code:'CONFLICT'});
        await expect(updateProgrammeEvidence(actor,{...input,admissionsUrl:'https://unrelated.edu/admissions'})).rejects.toMatchObject({code:'CONFLICT'});
        expect(mocks.update).not.toHaveBeenCalled();
    });
    it('allows approved issuer/portal refresh preserving stable imported source and unrelated evidence; allows safe manual source as recorded',async()=>{
        await updateProgrammeEvidence(actor,input);
        expect(mocks.update).toHaveBeenCalledWith({ _id:id,updatedAt:row.updatedAt },expect.objectContaining({$set:expect.objectContaining({provenance:expect.objectContaining({sourceId:row.provenance.sourceId,additionalEvidenceUrls:row.provenance.additionalEvidenceUrls,admissionsUrl:input.admissionsUrl})})}),expect.anything());
        mocks.update.mockClear();mocks.find.mockReturnValue(chain({...row,provenance:{...row.provenance,sourceId:'manual:'+id}}));
        await updateProgrammeEvidence(actor,{...input,programmeSourceUrl:'https://institute.edu/programme',admissionsUrl:'https://institute.edu/admissions'});
        expect(mocks.update).toHaveBeenCalledTimes(1);
    });
});
