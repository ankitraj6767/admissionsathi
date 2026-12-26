import {describe,it,expect} from 'vitest';
import {ObjectId} from 'mongodb';
import manifest from '../../../data/verified/official-exam-resource-catalogue.json';
import {validateOfficialResourceCatalogue,getOfficialResourceReference,getOfficialResourceCandidate} from '@/lib/official-resource-reference';
import {fieldsForOfficialResource,previewOfficialResourcePlan,officialResourcePlanHash} from '../../../scripts/preview-official-resources';
const rows=validateOfficialResourceCatalogue(manifest).records;
describe('official educational resource metadata catalogue',()=>{
    it('pins 24 existing reviewed issuer resources across nine exams, with pending entries omitted',()=>{
        expect(rows).toHaveLength(24);expect(new Set(rows.map(r=>r.examSlug)).size).toBe(9);
        expect(rows.every(r=>r.type==='guide'&&r.accessScope==='issuer-terms-not-verified')).toBe(true);
        expect(rows.find(r=>r.sourceId==='jee-advanced-2027-syllabus')).toBeUndefined();
        expect(rows.find(r=>r.sourceId==='xat-archive')).toMatchObject({periodLabel:'Historical 2018–2024'});
    });
    it('preview produces draft metadata only, deterministic IDs, null flags and no access claims or material',()=>{
        const preview=previewOfficialResourcePlan([]);
        expect(preview.writeAllowed).toBe(false);expect(preview.mode).toBe('preview-only');expect(preview.insertions).toHaveLength(24);
        expect(officialResourcePlanHash(preview)).toBe(officialResourcePlanHash(previewOfficialResourcePlan([])));
        for(const record of preview.insertions){
            expect(record).toMatchObject({status:'draft',isFree:null,requiresLogin:null,type:'guide'});
            for(const key of ['contentHtml','fileUrl','videoUrl','price','fileSizeKb','publishedAt'])expect(record).not.toHaveProperty(key);
            expect(getOfficialResourceReference(record)).toBeNull();
        }
    });
    it('skips existing protected drafts/deleted/archived rows, title, source or deterministic ID collisions',()=>{
        const records=rows.slice(0,6);
        const existing=[{_id:new ObjectId(),slug:records[0]!.slug,status:'draft'},
            {_id:new ObjectId(),title:records[1]!.title.toUpperCase(),isDeleted:true,status:'archived'},
            {_id:new ObjectId(),fileUrl:records[2]!.externalUrl+'#different',status:'published'},
            {_id:new ObjectId(),officialReference:{sourceId:records[3]!.sourceId}},
            {_id:fieldsForOfficialResource(records[4]!)._id,title:'Protected'},
            {_id:new ObjectId(),externalUrl:records[5]!.externalUrl}];
        const before=JSON.stringify(existing);
        const preview=previewOfficialResourcePlan(existing);
        expect(preview.insertions).toHaveLength(18);expect(preview.warnings).toHaveLength(6);expect(JSON.stringify(existing)).toBe(before);
    });
    it('only adds exam relationship for exact single source cycle and published exam identity',()=>{
        const id=new ObjectId();
        const exam={_id:id,slug:'jee-main',shortName:'JEE Main',examYear:2027,status:'published',isDeleted:false};
        const p=previewOfficialResourcePlan([], [exam]);
        expect(p.insertions.find(r=>r.slug==='official-jee-main-2027-syllabus')?.relatedExam).toEqual(id);
        expect(p.insertions.find(r=>r.slug==='official-jee-main-2026-papers')).not.toHaveProperty('relatedExam');
        expect(previewOfficialResourcePlan([], [exam,{...exam,_id:new ObjectId()}]).insertions.every(r=>!('relatedExam'in r))).toBe(true);
    });
    it('separates marker-only listing candidate from full live record source link, never validates protected flags or assets',()=>{
        const r=rows[0]!,draft=fieldsForOfficialResource(r),pub={...draft,status:'published'};
        const candidate=getOfficialResourceCandidate(pub);
        expect(candidate).toMatchObject({issuer:r.issuer,periodLabel:r.periodLabel});expect(candidate).not.toHaveProperty('externalUrl');
        expect(getOfficialResourceReference(pub)).toEqual(r);
        for(const invalid of [{...pub,status:'draft'},{...pub,isDeleted:true},{...pub,isDeleted:undefined},
            {...pub,isFree:true},{...pub,requiresLogin:true},{...pub,requiresLogin:undefined},{...pub,officialReference:{...pub.officialReference,issuer:'Fake'}},
            {...pub,officialReference:{...pub.officialReference,issuer:' '+r.issuer}},{...pub,description:'Changed'}]){
            expect(getOfficialResourceCandidate(invalid)).toBeNull();expect(getOfficialResourceReference(invalid)).toBeNull();
        }
        for(const invalid of [{...pub,fileUrl:'https://example.org/protected'},{...pub,videoUrl:'https://example.org/video'},
            {...pub,contentHtml:'Protected'},{...pub,price:0},{...pub,externalUrl:'https://example.org/'}]){
            expect(getOfficialResourceReference(invalid)).toBeNull();
        }
        expect(getOfficialResourceCandidate({...pub,fileUrl:'not-projected'})).not.toBeNull();
        expect(getOfficialResourceReference({...pub,externalUrl:undefined})).toBeNull();
    });
    it('rejects source changes, fabricated access/host and accidental body or duplicate entries',()=>{
        for(const mutate of [(m:typeof manifest)=>{m.records[0]!.externalUrl='https://jeemain.nta.nic.in.evil.example/';},
            (m:typeof manifest)=>{Object.assign(m.records[0]!,{isFree:true});},
            (m:typeof manifest)=>{Object.assign(m.records[0]!,{contentHtml:'copied text'});},
            (m:typeof manifest)=>{m.records[0]=m.records[1]!;}]){const m=structuredClone(manifest);mutate(m);expect(()=>validateOfficialResourceCatalogue(m)).toThrow();}
    });
});
