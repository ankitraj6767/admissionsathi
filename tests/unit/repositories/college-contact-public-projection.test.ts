import { describe,expect,it,vi } from 'vitest';
const read=vi.hoisted(()=>vi.fn());
vi.mock('@/db/repositories/base.repository',async original=>({...await original<Record<string,unknown>>(),findOneLean:read}));
import { getCollegeBySlug } from '@/db/repositories/college.repository';
describe('public college contact snapshot',()=>{
    it('removes malformed public contact fields and token URLs before returning the cached record',async()=>{
        read.mockResolvedValue({_id:'id',slug:'college',name:'College',contact:{phone:'*123#',email:'office@example.edu?bcc=private',website:'https://college.edu?token=private',admissionPhone:'011 2659 1234',privateNote:'private'}});
        const row=await getCollegeBySlug('college');
        expect(row?.contact).toEqual({admissionPhone:'011 2659 1234'});
        expect(JSON.stringify(row)).not.toMatch(/private|\*123#/);
        read.mockResolvedValue(null);expect(await getCollegeBySlug('missing')).toBeNull();
    });
});
