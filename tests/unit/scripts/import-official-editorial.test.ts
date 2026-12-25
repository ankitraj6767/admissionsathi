import { describe, expect, it } from 'vitest';
import { ObjectId, type Document, type WithId } from 'mongodb';
import manifest from '../../../data/verified/admission-editorial-2026-12-26.json';
import { buildEditorialPlan, editorialExpiry, editorialPlanHash, renderEditorialContent, validateEditorialManifest } from '../../../scripts/import-official-editorial';
const evidence=validateEditorialManifest(manifest);
const row=(slug:string,shortName:string,examYear=2027,status='published'):WithId<Document>=>({_id:new ObjectId(),slug,shortName,examYear,status,isDeleted:false});
const examRows=()=>[row('jee-main','JEE Main'),row('jee-advanced','JEE Advanced'),row('gate','GATE'),row('neet-ug','NEET UG'),row('cuet-ug','CUET UG'),row('xat','XAT')];
describe('official editorial insert-only migration',()=>{
    it('validates ten unique editorial records and real source references',()=>{
        expect(evidence.records.filter(r=>r.kind==='article')).toHaveLength(8);
        expect(evidence.records.filter(r=>r.kind==='news')).toHaveLength(2);
        const spoof=structuredClone(manifest);spoof.records[0].sources[0].url='https://cdnbbsr.s3waas.gov.in/other-bucket/file.pdf';
        expect(()=>validateEditorialManifest(spoof)).toThrow();
        const malicious=structuredClone(manifest);malicious.records[0].sources[0].url='https://jeemain.nta.nic.in.bad.example/';
        expect(()=>validateEditorialManifest(malicious)).toThrow();
        const badRef=structuredClone(manifest);badRef.records[0].sections[0].refs=[99];
        expect(()=>validateEditorialManifest(badRef)).toThrow();
    });
    it('inserts eight articles and two updates with authoritative links and no made-up metrics',()=>{
        const exams=examRows(),plan=buildEditorialPlan('test',evidence,[],[],exams);
        expect(plan.changes.filter(c=>c.collection==='articles')).toHaveLength(8);
        expect(plan.changes.filter(c=>c.collection==='newsposts')).toHaveLength(2);
        expect(plan.warnings).toEqual([]);
        expect(plan.changes.every(c=>c.document.status==='published'&&c.document.viewCount===0&&c.document.isFeatured===false)).toBe(true);
        const jee=plan.changes.find(c=>c.document.slug==='jee-main-2027-two-sessions-student-planner')!.document;
        expect(jee.relatedExams).toEqual([exams[0]._id]);
        expect(jee.contentHtml).toContain('Source review: 2026-12-26 (IST)');
        expect(jee.contentHtml).toContain('202610241890224107.pdf');
        expect(jee.contentHtml).toContain('5 January through 3 February 2027');
        const gate=plan.changes.find(c=>c.document.slug==='gate-2027-calendar-and-paper-plan')!.document;
        expect(gate.contentHtml).toContain('tentative rather than guaranteed');
        const nsp=plan.changes.find(c=>c.document.category==='deadline')!.document;
        expect(nsp.internalUrl).toBe('/news/'+nsp.slug);
        expect(nsp.externalUrl).toBe('https://scholarships.gov.in/All-Scholarships');
        expect(nsp.expiryDate.toISOString()).toBe('2026-12-31T18:29:59.999Z');
        expect(nsp.badge).toBe('Update');
        expect(editorialPlanHash(buildEditorialPlan('test',evidence,[],[],exams))).toBe(editorialPlanHash(plan));
    });
    it('never replaces existing slugs, titles, drafts, or archive records',()=>{
        const first=evidence.records[0],second=evidence.records[1];
        const existing=[{_id:new ObjectId(),slug:first.slug,title:'Edited independent title',status:'draft'},
            {_id:new ObjectId(),slug:'other-title',title:second.title,status:'archived'}];
        const plan=buildEditorialPlan('test',evidence,existing,[],examRows());
        expect(plan.changes.some(c=>[first.slug,second.slug].includes(c.document.slug))).toBe(false);
        expect(plan.warnings).toHaveLength(2);
        expect(plan.changes).toHaveLength(8);
    });
    it('never creates a guessed exam relationship; retains content with missing or wrong-year exams',()=>{
        const exams=[row('jee-main','JEE Main',2026),row('gate','GATE',2027,'draft'),row('xat','XAT')];
        const plan=buildEditorialPlan('test',evidence,[],[],exams);
        const jee=plan.changes.find(c=>c.document.slug==='jee-main-2027-two-sessions-student-planner')!.document;
        expect(jee.relatedExams).toEqual([]);
        expect(plan.warnings.some(w=>w.includes('jee-main'))).toBe(true);
        expect(plan.changes).toHaveLength(10);
    });
    it('escapes text, rejects invalid calendar dates, and produces safe external anchors',()=>{
        const e=structuredClone(evidence.records[0]);e.sections[0].paragraphs[0]='<script>alert("x")</script> fake markup; content must stay as text.';
        const html=renderEditorialContent(e,evidence.reviewedOn);
        expect(html).not.toContain('<script>');
        expect(html).toContain('&lt;script&gt;');
        expect(html).toContain('rel="noopener noreferrer nofollow"');
        expect(()=>editorialExpiry('2027-02-30')).toThrow();
    });
    it('is idempotent after planned insertions, with no updates/removals',()=>{
        const exams=examRows(),first=buildEditorialPlan('test',evidence,[],[],exams);
        const after=buildEditorialPlan('test',evidence,first.changes.filter(c=>c.collection==='articles').map(c=>c.document),
            first.changes.filter(c=>c.collection==='newsposts').map(c=>c.document),exams);
        expect(after.changes).toHaveLength(0);
    });
});
