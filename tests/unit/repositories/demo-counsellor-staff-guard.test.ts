import { describe,expect,it,vi } from 'vitest';
const reads=vi.hoisted(()=>({one:vi.fn(),connect:vi.fn(async()=>undefined)}));
vi.mock('@/db/connect',async original=>({...await original<Record<string,unknown>>(),connectToDatabase:reads.connect}));
vi.mock('@/db/repositories/base.repository',async original=>({...await original<Record<string,unknown>>(),findOneLean:reads.one}));
import { Counsellor } from '@/db/models/counselling.model';
import { getAssignableCounsellorById,getCounsellorById,pickCounsellorForAssignment } from '@/db/repositories/counsellor.repository';
import { listAdminReferenceOptions } from '@/db/repositories/admin.repository';
import { EXCLUDE_DEMO_COUNSELLORS } from '@/config/demo-counsellors';
const id='0123456789abcdef01234567';
describe('operational counsellor assignment eligibility',()=>{
    it('uses the exact shared seed predicate before both preferred and general auto-assignment sorts',async()=>{
        const exec=vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({_id:id,name:'Real counsellor'});
        const chain={sort:vi.fn(()=>chain),lean:()=>chain,exec};const spy=vi.spyOn(Counsellor,'findOne').mockReturnValue(chain as never);
        try{
            expect(await pickCounsellorForAssignment({stateId:id})).toMatchObject({_id:id});
            expect(spy.mock.calls[0][0]).toMatchObject({status:'active',isDeleted:{$ne:true},isAcceptingLeads:true,...EXCLUDE_DEMO_COUNSELLORS,$or:[{focusStates:id}]});
            expect(spy.mock.calls[1][0]).toEqual({status:'active',isDeleted:{$ne:true},isAcceptingLeads:true,...EXCLUDE_DEMO_COUNSELLORS});
        }finally{spy.mockRestore();}
    });
    it('filters new manual assignment while retaining unrestricted historical internal lookup',async()=>{
        reads.one.mockResolvedValueOnce({_id:id}).mockResolvedValueOnce({_id:id});
        expect(await getAssignableCounsellorById(id)).toMatchObject({_id:id});
        expect(reads.one).toHaveBeenNthCalledWith(1,Counsellor,{_id:id,status:'active',isDeleted:{$ne:true},...EXCLUDE_DEMO_COUNSELLORS},{projection:{name:1}});
        expect(await getCounsellorById(id)).toMatchObject({_id:id});
        expect(reads.one).toHaveBeenNthCalledWith(2,Counsellor,{_id:id});
        expect(await getAssignableCounsellorById('invalid')).toBeNull();
        expect(reads.one).toHaveBeenCalledTimes(2);
    });
    it('excludes suppressed staff before generic operational reference picker limit with label-only projection',async()=>{
        const chain={select:vi.fn(()=>chain),sort:()=>chain,limit:vi.fn(()=>chain),maxTimeMS:vi.fn(()=>chain),lean:()=>chain,exec:async()=>[]};
        const spy=vi.spyOn(Counsellor,'find').mockReturnValue(chain as never);
        try{
            await listAdminReferenceOptions('Counsellor','name','name',5);
            expect(spy).toHaveBeenCalledWith({status:'active',isDeleted:{$ne:true},...EXCLUDE_DEMO_COUNSELLORS,name:/name/i});
            expect(chain.select).toHaveBeenCalledWith('name _id');
            expect(chain.limit).toHaveBeenCalledWith(5);
        }finally{spy.mockRestore();}
    });
});
