import { beforeEach,describe,expect,it,vi } from 'vitest';
const mocks=vi.hoisted(()=>({read:vi.fn(),write:vi.fn(),create:vi.fn(),denorm:vi.fn()}));
vi.mock('@/db/repositories/admin.repository',async original=>({...await original<Record<string,unknown>>(),findAdminDocById:mocks.read,setAdminDocValues:mocks.write,createAdminDoc:mocks.create,findAdminFieldValue:mocks.denorm}));
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { buildResourceSchema,createResourceDoc,updateResourceDoc } from '@/services/admin/crud.service';
import { resolvePermissions } from '@/lib/auth/rbac';
const id='0123456789abcdef01234567';
const actor={id,name:'Administrator',email:'staff@example.invalid',roles:['super_admin'],permissions:resolvePermissions(['super_admin'])};
const row={_id:id,name:'Institution',slug:'institution',status:'draft',contact:{phone:'*123#',email:'admissions@college.edu?bcc=bad',website:'https://college.edu?token=private'},updatedAt:new Date('2026-12-25')};
beforeEach(()=>{mocks.read.mockResolvedValue(row);mocks.write.mockResolvedValue(true);mocks.create.mockResolvedValue({_id:id,name:'Institution'});mocks.denorm.mockResolvedValue('Location');});
describe('college contact CRUD validation',()=>{
    it('rejects changed unsafe raw contacts before writes for an authorized actor',async()=>{
        for(const patch of [{'contact.phone':'*456#'},{'contact.email':'office@college.edu?bcc=bad'},{'contact.website':'https://college.edu?sid=private'}])
            await expect(updateResourceDoc(ADMIN_RESOURCES.colleges,id,patch,actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(mocks.write).not.toHaveBeenCalled();
        await expect(createResourceDoc(ADMIN_RESOURCES.colleges,{name:'Test',state:id,city:id,'contact.phone':'*123#'},actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(mocks.create).not.toHaveBeenCalled();
    });
    it('retains malformed legacy fields on unchanged edit and allows actual normalized replacement or clear under existing authorization/CAS',async()=>{
        await updateResourceDoc(ADMIN_RESOURCES.colleges,id,{name:'Institution revised','contact.phone':row.contact.phone,'contact.email':row.contact.email,'contact.website':row.contact.website},actor);
        const first=mocks.write.mock.calls[0][2];expect(first).not.toHaveProperty('contact.phone');expect(first).not.toHaveProperty('contact.email');expect(first).not.toHaveProperty('contact.website');
        await updateResourceDoc(ADMIN_RESOURCES.colleges,id,{'contact.phone':'011 2659 1234','contact.website':'college.edu','contact.email':''},actor);
        expect(mocks.write.mock.calls[1][2]).toMatchObject({'contact.phone':'011 2659 1234','contact.website':'https://college.edu','contact.email':undefined});
        expect(mocks.write.mock.calls[1][3].guard).toMatchObject({'contact.phone':row.contact.phone,'contact.email':row.contact.email,'contact.website':row.contact.website});
        // URL parsing on update must not reject a legacy unchanged website
        // before the service can compare against its actual prior record.
        const shape=buildResourceSchema(ADMIN_RESOURCES.colleges,'update');
        expect(shape.shape['contact.website'].safeParse(row.contact.website).success).toBe(true);
    });
});
