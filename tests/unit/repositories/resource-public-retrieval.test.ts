import {expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({read:vi.fn().mockResolvedValue([]),one:vi.fn().mockResolvedValue(null)}));
vi.mock('@/db/repositories/base.repository',async(original)=>({...await original<typeof import('@/db/repositories/base.repository')>(),findLean:mocks.read,findOneLean:mocks.one}));
import { getResourceBySlug, searchResourcePassages } from '@/db/repositories/content.repository';
it('AI retrieval requires exact public, free scalar access flags before reading protected body fields',async()=>{
    await searchResourcePassages(['paper'],3);
    const [,filter,options]=mocks.read.mock.calls[0];
    expect(filter).toMatchObject({status:'published',isDeleted:false,isFree:true,requiresLogin:false,officialReference:{$exists:false},$expr:{$and:[{$eq:['$isFree',true]},{$eq:['$requiresLogin',false]}]}});
    expect(options.projection).toMatchObject({contentHtml:1,title:1,description:1});
    expect(options.projection).not.toHaveProperty('fileUrl');
    expect(options.projection).not.toHaveProperty('videoUrl');
    expect(options.projection).not.toHaveProperty('externalUrl');
});

it('resource lookup is explicitly published, non-deleted and exact scalar identity scoped',async()=>{
    await getResourceBySlug('paper');
    expect(mocks.one.mock.calls[0][1]).toMatchObject({slug:'paper',status:'published',isDeleted:{$ne:true},$expr:{$eq:['$status','published']}});
});
