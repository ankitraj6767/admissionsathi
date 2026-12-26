import { beforeEach,describe,expect,it,vi } from 'vitest';
const mocks=vi.hoisted(()=>({definitions:vi.fn(),upsert:vi.fn(),publicRead:vi.fn()}));
vi.mock('@/db/repositories/settings.repository',()=>({getPublicSettings:mocks.publicRead,listEditableSettings:mocks.definitions,upsertSetting:mocks.upsert}));
import { saveSettings,readPublicSettings } from '@/services/settings.service';
import { markReadFailure } from '@/lib/db-read-context';
const field=(key:string,value:unknown,valueType='string')=>({key,value,valueType,label:key,isSecret:false});
beforeEach(()=>{
    mocks.definitions.mockResolvedValue([field('site.name','Old'),field('contact.phone','*123#'),field('contact.email','help@college.edu'),field('contact.whatsappNumber',''),field('some.json',{},'json'),field('some.numeric',1,'number')]);
});
describe('global settings preflight',()=>{
    it('rejects a changed malformed support channel or any late invalid JSON/number before all writes',async()=>{
        for(const [input,code] of [
            [{'site.name':'New','contact.phone':'*456#'},'INVALID_CONTACT'],
            [{'site.name':'New','contact.email':'help@college.edu?bcc=private'},'INVALID_CONTACT'],
            [{'site.name':'New','contact.whatsappNumber':'9876543210'},'INVALID_CONTACT'],
            [{'site.name':'New','contact.whatsappNumber':'+91 98765 43210 ext 2'},'INVALID_CONTACT'],
            [{'site.name':'New','contact.email':'safe@college.edu','some.json':'{bad'},'INVALID_JSON'],
            [{'site.name':'New','some.numeric':'invalid'},'INVALID_NUMBER'],
        ] as const){
            expect(await saveSettings(input,'actor')).toMatchObject({ok:false,code});
            expect(mocks.upsert).not.toHaveBeenCalled();
        }
    });
    it('does not resurrect default direct support contacts when a stored settings read failed or explicitly cleared',async()=>{
        mocks.publicRead.mockResolvedValueOnce({'contact.email':'','contact.phone':'','contact.whatsappNumber':''});
        expect(await readPublicSettings()).toMatchObject({'contact.email':'','contact.phone':'','contact.whatsappNumber':''});
        mocks.publicRead.mockImplementationOnce(async()=>{markReadFailure();return {};});
        expect(await readPublicSettings()).toMatchObject({'contact.email':'','contact.phone':'','contact.whatsappNumber':''});
    });
    it('allows safe configured channels, explicit clearance and unrelated changes without mutating legacy unchanged malformed contacts',async()=>{
        expect(await saveSettings({'site.name':'New','contact.phone':'*123#','contact.email':'','contact.whatsappNumber':'+91 98765 43210','secret.unknown':'private'},'actor')).toMatchObject({ok:true,updated:3});
        expect(mocks.upsert.mock.calls).toEqual([['site.name','New','actor'],['contact.email','','actor'],['contact.whatsappNumber','+91 98765 43210','actor']]);
    });
});
