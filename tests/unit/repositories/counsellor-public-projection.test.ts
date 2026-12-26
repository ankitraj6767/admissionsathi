import { expect,it,vi } from 'vitest';
import { EXCLUDE_DEMO_COUNSELLORS } from '@/config/demo-counsellors';
import { getCounsellorBySlug,getPublicCounsellorBySlug,listPublicCounsellorProfiles,listCounsellors,listSelectedCounsellors,listCounsellorsForState,listCounsellorSitemapSlugs } from '@/db/repositories/counsellor.repository';
const mocks=vi.hoisted(()=>({find:vi.fn().mockResolvedValue([]),one:vi.fn().mockResolvedValue(null),slugs:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/base.repository',async original=>({...await original<typeof import('@/db/repositories/base.repository')>(),findLean:mocks.find,findOneLean:mocks.one,listSlugRows:mocks.slugs}));
it('bounds active nondeleted public profile reads and excludes private account/contact/meeting/load fields',async()=>{
    await listPublicCounsellorProfiles();await getPublicCounsellorBySlug('profile');
    expect(mocks.find.mock.calls[0][1]).toEqual({status:'active',isDeleted:{$ne:true},...EXCLUDE_DEMO_COUNSELLORS});
    expect(mocks.find.mock.calls[0][2]).toMatchObject({limit:24,projection:{_id:0,name:1,slug:1,sessionModes:1,isAcceptingLeads:1}});
    expect(mocks.one.mock.calls[0][1]).toEqual({slug:'profile',status:'active',isDeleted:{$ne:true},...EXCLUDE_DEMO_COUNSELLORS});
    const directory=mocks.find.mock.calls[0][2].projection,profile=mocks.one.mock.calls[0][2].projection;
    expect(profile).toMatchObject({_id:1,availability:1,maxDailyBookings:1});
    expect(directory).not.toHaveProperty('availability');
    for(const p of [directory,profile])for(const key of ['user','phone','email','meetingLinkTemplate','activeLeadCount','bookingAccessRevision','focusStates','focusCategories'])expect(p).not.toHaveProperty(key);
});

it('excludes exact demo identities before public/state/candidate limits and named preference lookup, including sitemap',async()=>{
    vi.clearAllMocks();
    await listCounsellors({limit:6});
    await listSelectedCounsellors(['fixture']);
    await listCounsellorsForState('000000000000000000000001',6);
    await getCounsellorBySlug('named-profile');
    await listCounsellorSitemapSlugs(10);
    expect(mocks.find.mock.calls.length).toBeGreaterThanOrEqual(3);
    for(const call of mocks.find.mock.calls)expect(call[1]).toMatchObject(EXCLUDE_DEMO_COUNSELLORS);
    expect(mocks.one.mock.calls[0][1]).toMatchObject({slug:'named-profile',...EXCLUDE_DEMO_COUNSELLORS});
    expect(mocks.slugs.mock.calls[0][1]).toMatchObject(EXCLUDE_DEMO_COUNSELLORS);
});
