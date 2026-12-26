import { describe,expect,it,vi } from 'vitest';
const mocks=vi.hoisted(()=>({read:vi.fn(),write:vi.fn()}));
vi.mock('@/db/repositories/admin.repository',async original=>({...await original<Record<string,unknown>>(),findAdminMutationDocs:mocks.read,bulkSetAdminDocValues:mocks.write}));
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { bulkUpdateStatus } from '@/services/admin/crud.service';
import { resolvePermissions } from '@/lib/auth/rbac';
import { COLLEGE_CONTACT_FIELDS } from '@/lib/admin/college-contact-mutation';
const id='0123456789abcdef01234567', second='0123456789abcdef01234568';
const actor={id,name:'Administrator',email:'staff@example.invalid',roles:['super_admin'],permissions:resolvePermissions(['super_admin'])};
const contact={phone:'011 2659 1234',email:'admissions@college.edu',website:'https://college.edu',admissionPhone:'1800-123-4567'};
const first={_id:id,name:'College A',status:'draft',isVerified:false,isDeleted:false,updatedAt:new Date('2026-12-25'),contact};
const next={_id:second,name:'College B',status:'draft',isVerified:false,isDeleted:false,updatedAt:new Date('2026-12-26')};
describe('college bulk publication contact CAS',()=>{
    it('projects populated contact values before generating exact status guards, preserving true absence for legacy rows',async()=>{
        mocks.read.mockImplementation((_model:unknown,_ids:unknown,fields:string[])=>{
            // Simulate real positive projection: only requested nested contact
            // paths are visible. Omitting a guard field creates false absence.
            const projected=Object.fromEntries(Object.entries(contact).filter(([key])=>fields.includes('contact.'+key)));
            return Promise.resolve([{...first,contact:projected},next]);
        });
        mocks.write.mockResolvedValue(2);
        expect(await bulkUpdateStatus(ADMIN_RESOURCES.colleges,[id,second],'archived',actor)).toBe(2);
        expect(mocks.read).toHaveBeenCalledWith(expect.anything(),[id,second],expect.arrayContaining([...COLLEGE_CONTACT_FIELDS]));
        const guard=mocks.write.mock.calls[0][3] as {$or:Record<string,unknown>[]};
        expect(guard.$or[0]).toMatchObject({_id:id,'contact.phone':contact.phone,'contact.email':contact.email,'contact.website':contact.website,'contact.admissionPhone':contact.admissionPhone});
        expect(guard.$or[1]).toMatchObject({_id:second,'contact.phone':{$exists:false},'contact.email':{$exists:false},'contact.website':{$exists:false},'contact.admissionPhone':{$exists:false}});
    });
});
