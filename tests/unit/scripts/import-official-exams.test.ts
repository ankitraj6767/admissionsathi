import { describe, expect, it } from 'vitest';
import { ObjectId, type WithId, type Document } from 'mongodb';
import dataset from '../../../data/verified/exams-2027-official.json';
import { EXAM_SEEDS } from '@/db/seeds/data/exam.data';
import { validateOfficialExams, officialDate, buildExamPlan, planHash } from '../../../scripts/import-official-exams';
const data=validateOfficialExams(dataset);
function fixture():WithId<Document>[] {
    return EXAM_SEEDS.map(s=>({_id:new ObjectId(),slug:s.slug,name:s.name,shortName:s.shortName,conductingBody:s.conductingBody,
        officialWebsite:'https://example.org',status:'published',examYear:2027,isDeleted:false,applicationFee:{general:123},
        overviewHtml:"<p>"+s.name+" ("+s.shortName+"). Dates, eligibility and fees must be checked in the authority's official bulletin for the relevant examination cycle.</p>"}));
}
describe('official exam migration',()=>{
    it('validates all 15 exact slugs, rejects non-authoritative URLs and unknown fields',()=>{
        expect(data.exams).toHaveLength(15);
        const bad=structuredClone(dataset);bad.exams[0].identitySource='https://www.nta.gov.in.evil.test/';
        expect(()=>validateOfficialExams(bad)).toThrow();
        expect(()=>validateOfficialExams({...dataset,fees:10})).toThrow();
    });
    it('preserves date precision and rejects invalid dates',()=>{
        expect(officialDate('2027-01-03').toISOString()).toBe('2027-01-02T18:30:00.000Z');
        expect(officialDate('2027-01-03T14:00:00+05:30').toISOString()).toBe('2027-01-03T08:30:00.000Z');
        expect(()=>officialDate('2027-02-29')).toThrow();
        expect(()=>officialDate('2027-03-02T12:00:00Z')).toThrow();
    });
    it('adds sourced data only, protects fees and labels tentative dates',()=>{
        const rows=fixture(),p=buildExamPlan('test',data,rows,[]);
        expect(p.changes.filter(c=>c.kind==='update')).toHaveLength(15);
        const inserts=p.changes.flatMap(c=>c.kind==='insert'?[c.document]:[]);
        expect(inserts).toHaveLength(37);
        expect(inserts.filter(e=>e.examShortName==='BITSAT')[0]?.isTentative).toBe(true);
        expect(inserts.filter(e=>e.examShortName==='JEE Main').some(e=>e.sessionLabel==='Session 2')).toBe(true);
        expect(inserts.filter(e=>e.examShortName==='GATE' && e.event.startsWith('GATE examination')).every(e=>e.isTentative)).toBe(true);
        expect(p.changes.every(c=>c.kind==='insert'||!('applicationFee' in c.set))).toBe(true);
        expect(p.changes.some(c=>c.kind==='update'&&c.before.slug==='gpat'&&c.set.conductingBody.includes('Medical Sciences'))).toBe(true);
        expect(planHash(buildExamPlan('test',data,rows,[]))).toBe(planHash(p));
    });
    it('preserves edited fields and independently managed dates',()=>{
        const rows=fixture(),jee=rows.find(r=>r.slug==='jee-main')!;
        jee.overviewHtml='<p>Editor reviewed</p>';jee.officialWebsite='https://other.example.com';jee.examDateFrom=new Date('2027-01-01');
        const existing={_id:new ObjectId(),exam:jee._id,examYear:2027,event:'Editor date'};
        const p=buildExamPlan('test',data,rows,[existing]);
        expect(p.warnings.some(w=>w.includes('independent date rows'))).toBe(true);
        expect(p.changes.some(c=>c.kind==='insert'&&c.document.examShortName==='JEE Main')).toBe(false);
        expect(p.changes.some(c=>c.kind==='update'&&c.before.slug==='jee-main'&&('overviewHtml'in c.set||'officialWebsite'in c.set||'examDateFrom'in c.set))).toBe(false);
    });
    it('is idempotent after applying planned documents and refuses wrong cycle',()=>{
        let rows=fixture();const p=buildExamPlan('test',data,rows,[]);
        const dates=p.changes.flatMap(c=>c.kind==='insert'?[c.document]:[]);
        rows=rows.map(r=>{const c=p.changes.find(ch=>ch.kind==='update'&&ch.before._id.equals(r._id));return c?.kind==='update'?{...r,...c.set}:r;});
        expect(buildExamPlan('test',data,rows,dates).changes).toHaveLength(0);
        const ailet=rows.find(r=>r.slug==='ailet')!;ailet.examYear=2026;
        expect(buildExamPlan('test',data,rows,dates).warnings.some(w=>w.includes('ailet: existing exam identity/cycle/status changed'))).toBe(true);
    });
});
