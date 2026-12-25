import { describe, expect, it } from 'vitest';
import { ObjectId, type Document, type WithId } from 'mongodb';
import source from '../../../data/verified/scholarships-2026-27-official.json';
import { buildScholarshipPlan, indiaDate, scholarshipFields, scholarshipPlanHash, validateScholarships } from '../../../scripts/import-official-scholarships';
const data=validateScholarships(source);
const legacy=(slug:string):WithId<Document>=>{
    const s=data.schemes.find(x=>x.slug===slug)!;
    return {_id:new ObjectId(),slug,name:s.legacyName,provider:'AICTE',providerType:'Government',benefitType:'Other',
        description:s.legacyName+'. Official scheme information is available on the National Scholarship Portal.',
        detailsHtml:'<p>Check the National Scholarship Portal for current academic-year guidelines, eligibility, benefit amount and dates.</p>',
        applicationUrl:'https://scholarships.gov.in/All-Scholarships',status:'published',isDeleted:false,
        targetLevels:[],targetCourses:[],targetCategories:[],targetStates:[],documentsRequired:[],viewCount:123};
};
describe('official scholarship import',()=>{
    it('validates 10 distinct programs and rejects lookalike source domains',()=>{
        expect(data.schemes).toHaveLength(10);
        const invalid=structuredClone(source);invalid.schemes[0].sources[0]='https://scholarships.gov.in.evil.example/false';
        expect(()=>validateScholarships(invalid)).toThrow();
        expect(()=>validateScholarships({...source,schemes:[...source.schemes,source.schemes[0]]})).toThrow();
        expect(()=>indiaDate('2026-02-30')).toThrow();
    });
    it('plans exactly eight inserts and two safe updates, preserving IDs and operational fields',()=>{
        const rows=[legacy('pragati-scholarship-girls'),legacy('saksham-scholarship')];
        const p=buildScholarshipPlan('test',data,rows);
        expect(p.changes.filter(c=>c.kind==='insert')).toHaveLength(8);
        expect(p.changes.filter(c=>c.kind==='update')).toHaveLength(2);
        expect(p.warnings).toEqual([]);
        for(const c of p.changes){
            const fields=c.kind==='insert'?c.document:c.set;
            expect(fields.detailsHtml).toContain('Official NSP calendar reviewed 2026-12-26');
            expect(fields.detailsHtml).toContain('https://scholarships.gov.in/All-Scholarships');
            expect(fields).not.toHaveProperty('amountMax');
            expect(fields).not.toHaveProperty('amountMin');
            expect(fields.amountNote).toBeTruthy();
            if(c.kind==='update'){expect(fields).not.toHaveProperty('_id');expect(fields).not.toHaveProperty('viewCount');}
        }
        expect(scholarshipPlanHash(buildScholarshipPlan('test',data,rows))).toBe(scholarshipPlanHash(p));
    });
    it('does not touch edited records, independent amounts, duplicate identities or drafts',()=>{
        const a=legacy('pragati-scholarship-girls'), b=legacy('saksham-scholarship');
        a.amountMax=50000;b.status='draft';
        const existing={_id:new ObjectId(),slug:'another-slug',name:'AICTE Swanath Scholarship',provider:'AICTE'};
        const p=buildScholarshipPlan('test',data,[a,b,existing]);
        expect(p.changes.filter(c=>c.kind==='update')).toEqual([]);
        expect(p.changes.some(c=>c.kind==='insert'&&c.document.slug==='aicte-swanath-scholarship')).toBe(false);
        expect(p.warnings).toHaveLength(3);
    });
    it('stores date-only IST deadline and fresh context without false numeric comparisons',()=>{
        const csss=data.schemes.find(x=>x.slug==='pm-usp-central-sector-csss')!;
        const fields=scholarshipFields(csss,data);
        expect(fields.applicationDeadline.toISOString()).toBe('2026-12-30T18:30:00.000Z');
        expect(fields.detailsHtml).toContain('Current NSP fresh-applicant schedule');
        expect(fields.eligibilityHtml).toContain('percentile threshold');
        expect(fields).not.toHaveProperty('minPercentage');
        expect(fields.amountNote).toContain('annually');
    });
    it('is idempotent after an approved application',()=>{
        const old=[legacy('pragati-scholarship-girls'),legacy('saksham-scholarship')];
        const p=buildScholarshipPlan('test',data,old);
        const rows=p.changes.map(c=>c.kind==='insert'?c.document:{...c.before,...c.set});
        expect(buildScholarshipPlan('test',data,rows).changes).toHaveLength(0);
    });
});
