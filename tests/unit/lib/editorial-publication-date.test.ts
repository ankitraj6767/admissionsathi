import { describe, expect, it } from 'vitest';
import { prepareEditorialPublicationDate, preserveOmittedEditorialDates } from '@/lib/admin/editorial-publication-date';
const now=new Date('2026-12-25T10:00:00Z'), future=new Date('2026-12-26T10:00:00Z'), past=new Date('2026-12-24T10:00:00Z');
describe('editorial publication dates',()=>{
    it('enforces date embargo and explicit Article scheduledFor on substantive public changes',()=>{
        for(const [model,field] of [['Article','publishedAt'],['StaticPage','publishedAt'],['NewsPost','publishDate']]) {
            expect(()=>prepareEditorialPublicationDate(model,null,{status:'published',[field]:future},'create',now)).toThrow(/Future-dated/);
            expect(()=>prepareEditorialPublicationDate(model,{status:'scheduled',[field]:future},{status:'published'},'bulk',now)).toThrow(/Future-dated/);
            expect(()=>prepareEditorialPublicationDate(model,{status:'published',[field]:future},{},'restore',now)).toThrow(/Future-dated/);
            expect(()=>prepareEditorialPublicationDate(model,{status:'published',[field]:future},{title:'Metadata'},'update',now)).not.toThrow();
            expect(()=>prepareEditorialPublicationDate(model,{status:'published',[field]:future},{status:'draft'},'update',now)).not.toThrow();
        }
        expect(()=>prepareEditorialPublicationDate('Article',null,{status:'published',scheduledFor:future},'create',now)).toThrow(/scheduled-for/);
        expect(()=>prepareEditorialPublicationDate('Article',{status:'scheduled',scheduledFor:future},{status:'published',scheduledFor:undefined},'update',now)).not.toThrow();
    });
    it('preserves recorded and legacy missing dates, stamps only first individual publication, and refuses fabricated bulk time',()=>{
        const first:Record<string,unknown>={status:'published'};
        prepareEditorialPublicationDate('Article',{status:'draft'},first,'update',now);
        expect(first.publishedAt).toEqual(now);
        const explicit={status:'published',publishedAt:past};
        prepareEditorialPublicationDate('Article',{status:'draft'},explicit,'update',now);
        expect(explicit.publishedAt).toEqual(past);
        const legacy={status:'published',title:'Edit'};
        prepareEditorialPublicationDate('Article',{status:'published'},legacy,'update',now);
        expect(legacy).not.toHaveProperty('publishedAt');
        expect(()=>prepareEditorialPublicationDate('NewsPost',null,{status:'published'},'create',now)).toThrow(/Record the actual/);
        expect(()=>prepareEditorialPublicationDate('StaticPage',{status:'draft'},{status:'published'},'bulk',now)).toThrow(/individually/);
        expect(()=>prepareEditorialPublicationDate('Article',{status:'published',publishedAt:past},{publishedAt:undefined},'update',now)).toThrow(/Keep the recorded/);
        expect(preserveOmittedEditorialDates('Article',{status:'published'},{status:'published',publishedAt:undefined,scheduledFor:undefined})).toEqual({status:'published'});
    });
});
