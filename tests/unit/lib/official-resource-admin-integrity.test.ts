import { describe,expect,it } from 'vitest';
import { exactOfficialResourceStoredRecord,hasOfficialResourceMarker,reviewedOfficialResourceMetadata } from '@/lib/official-resource-integrity';
import { officialResourceMetadata,validateOfficialResourceCatalogue } from '@/lib/official-resource-reference';
import { validateOfficialResourceMutation,preserveOmittedOfficialResourceFields,rejectOfficialResourceMarkerInput } from '@/lib/admin/official-resource-mutation';
import { adminDetailViewSnapshot,adminListViewRow } from '@/lib/admin/view-data';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import manifest from '../../../data/verified/official-exam-resource-catalogue.json';
const entry=validateOfficialResourceCatalogue(manifest).records[0]!;
const draft={_id:'record',slug:entry.slug,title:entry.title,type:entry.type,description:entry.description,relatedExamName:entry.relatedExamName,externalUrl:entry.externalUrl,...(entry.yearFrom===entry.yearTo?{year:entry.yearTo}:{}),officialReference:officialResourceMetadata(entry),isFree:null,requiresLogin:null,status:'draft',isDeleted:false};
describe('exact source reference editor protection',()=>{
    it('validates exact source-only draft for individual publishing, but no generic source field/asset/access rewrite or bulk publish',()=>{
        expect(exactOfficialResourceStoredRecord(draft)).toEqual(entry);
        expect(()=>validateOfficialResourceMutation(draft,{status:'published'},'update')).not.toThrow();
        for(const patch of [{externalUrl:'https://other.edu/'},{isFree:true},{requiresLogin:false},{price:0},{fileUrl:'https://asset.edu/file'},{thumbnail:{url:'https://asset.edu/file'}},{title:'Other title'},{relatedExam:'0123456789abcdef01234567'}])
            expect(()=>validateOfficialResourceMutation(draft,patch,'update')).toThrow();
        expect(()=>validateOfficialResourceMutation(draft,{status:'published'},'bulk')).toThrow(/individually/);
        expect(()=>validateOfficialResourceMutation(draft,{status:'archived'},'bulk')).not.toThrow();
        expect(()=>validateOfficialResourceMutation({...draft,officialReference:null},{status:'published'},'update')).toThrow();
        expect(()=>validateOfficialResourceMutation({...draft,price:0},{},'restore')).toThrow();
        expect(()=>validateOfficialResourceMutation({...draft,officialReference:null},{status:'archived'},'update')).not.toThrow();
    });
    it('protects generic marker and reserved exact slug, preserves ordinary records and omitted source fields',()=>{
        expect(hasOfficialResourceMarker({officialReference:null})).toBe(true);
        expect(hasOfficialResourceMarker({})).toBe(false);
        expect(()=>rejectOfficialResourceMarkerInput('Resource',{'officialReference.sourceId':entry.sourceId})).toThrow();
        expect(()=>rejectOfficialResourceMarkerInput('Resource',{requiresLogin:null})).toThrow();
        expect(()=>validateOfficialResourceMutation(null,{slug:entry.slug},'create')).toThrow(/reserved/);
        expect(()=>validateOfficialResourceMutation(null,{slug:'ordinary-guide',isFree:true,requiresLogin:false,contentHtml:'<p>Ordinary material</p>'},'create')).not.toThrow();
        expect(()=>validateOfficialResourceMutation(null,{slug:'ordinary-guide',isFree:null},'create')).toThrow();
        expect(()=>validateOfficialResourceMutation({slug:entry.slug},{description:'Existing ordinary editor data'},'update')).not.toThrow();
        expect(preserveOmittedOfficialResourceFields('Resource',{status:'published'},{status:'published',isFree:false,requiresLogin:false,title:undefined})).toEqual({status:'published'});
        expect(reviewedOfficialResourceMetadata({...draft.officialReference,secret:'not display'})).toBeUndefined();
        const malformed={...draft,officialReference:{sourceId:'private-token-looking-value',issuer:'private detail',secret:'raw'}};
        const detail=adminDetailViewSnapshot(ADMIN_RESOURCES.resources,malformed),list=adminListViewRow(ADMIN_RESOURCES.resources,malformed);
        expect(detail.officialResourceLocked).toBe(true);expect(list.officialResourceLocked).toBe(true);
        expect(JSON.stringify(detail)).not.toContain('private detail');expect(JSON.stringify(list)).not.toContain('private-token');
    });
});
