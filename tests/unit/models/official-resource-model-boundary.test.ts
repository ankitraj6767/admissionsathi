import { describe,expect,it } from 'vitest';
import { Resource } from '@/db/models/content.model';
import { officialResourceMetadata,validateOfficialResourceCatalogue } from '@/lib/official-resource-reference';
import manifest from '../../../data/verified/official-exam-resource-catalogue.json';
const rows=validateOfficialResourceCatalogue(manifest).records;
const draft=(r:typeof rows[number])=>({slug:r.slug,title:r.title,type:r.type,description:r.description,relatedExamName:r.relatedExamName,externalUrl:r.externalUrl,...(r.yearFrom===r.yearTo?{year:r.yearTo}:{}),officialReference:officialResourceMetadata(r),isFree:null,requiresLogin:null,status:'draft',isDeleted:false});
describe('issuer reference model boundary (document validation; no database)',()=>{
    it('accepts every exact reviewed source-only private draft with nullable flags and preserves absent marker + old defaults on ordinary resource',async()=>{
        for(const row of rows){
            const doc=new Resource(draft(row));
            await expect(doc.validate(),row.sourceId).resolves.toBeUndefined();
            expect(doc.toObject()).toMatchObject({officialReference:officialResourceMetadata(row),isFree:null,requiresLogin:null,status:'draft'});
        }
        const ordinary=new Resource({title:'Ordinary guide',slug:'ordinary-guide',type:'guide'});
        await expect(ordinary.validate()).resolves.toBeUndefined();
        expect(ordinary.toObject()).not.toHaveProperty('officialReference');
        expect(ordinary.isFree).toBe(true);expect(ordinary.requiresLogin).toBe(false);
    });
    it('rejects malformed marker/default flags, new published source imports, local assets and unknown access flags on new ordinary resources',async()=>{
        const row=draft(rows[0]!);
        for(const invalid of [{...row,isFree:true},{...row,requiresLogin:false},{...row,officialReference:null},{...row,externalUrl:'https://wrong.edu/'},
            {...row,status:'published'},{...row,price:0},{...row,fileUrl:'https://wrong.edu/file'},{...row,videoUrl:'https://wrong.edu/video'},{...row,contentHtml:'<p>Asset</p>'},
            {...row,officialReference:{...row.officialReference,issuer:'Unknown'}},
            {title:'Ordinary',slug:'ordinary-null',type:'guide',isFree:null,requiresLogin:null},
        ]) await expect(new Resource(invalid).validate()).rejects.toBeDefined();
    });
});
