import { expect,it,vi } from 'vitest';
import { getPublicCounsellorBySlug,listPublicCounsellorProfiles } from '@/db/repositories/counsellor.repository';
const mocks=vi.hoisted(()=>({find:vi.fn().mockResolvedValue([]),one:vi.fn().mockResolvedValue(null)}));
vi.mock('@/db/repositories/base.repository',async original=>({...await original<typeof import('@/db/repositories/base.repository')>(),findLean:mocks.find,findOneLean:mocks.one}));
it('bounds active nondeleted public profile reads and excludes private account/contact/meeting/load fields',async()=>{
    await listPublicCounsellorProfiles();await getPublicCounsellorBySlug('profile');
    expect(mocks.find.mock.calls[0][1]).toEqual({status:'active',isDeleted:{$ne:true}});
    expect(mocks.find.mock.calls[0][2]).toMatchObject({limit:24,projection:{_id:0,name:1,slug:1,sessionModes:1,isAcceptingLeads:1}});
    expect(mocks.one.mock.calls[0][1]).toEqual({slug:'profile',status:'active',isDeleted:{$ne:true}});
    const directory=mocks.find.mock.calls[0][2].projection,profile=mocks.one.mock.calls[0][2].projection;
    expect(profile).toMatchObject({_id:1,availability:1,maxDailyBookings:1});
    expect(directory).not.toHaveProperty('availability');
    for(const p of [directory,profile])for(const key of ['user','phone','email','meetingLinkTemplate','activeLeadCount','bookingAccessRevision','focusStates','focusCategories'])expect(p).not.toHaveProperty(key);
});
