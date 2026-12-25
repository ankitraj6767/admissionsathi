import { describe, expect, it } from 'vitest';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { isExactDemoCollege, isExactDemoDataset, isExactDemoExam, isExactDemoResource, seedDateMatches } from '../../../scripts/cleanup-demo-catalog';

describe('demo cleanup fingerprints', () => {
    it('requires both exact demo college identity and provenance', () => {
        const candidate = { name: 'Northfield Institute of Technology', slug: 'northfield-institute-of-technology-pune', dataSourceNote: DEMO_DATA_NOTICE };
        expect(isExactDemoCollege(candidate)).toBe(true);
        expect(isExactDemoCollege({ ...candidate, name: 'Actual institute' })).toBe(false);
        expect(isExactDemoCollege({ ...candidate, dataSourceNote: 'Official website, verified independently' })).toBe(false);
    });
    it('does not remove independently sourced predictor data', () => {
        expect(isExactDemoDataset({ sourceFileName: 'jee-main-2025-demo.csv', sourceNote: DEMO_DATA_NOTICE })).toBe(true);
        expect(isExactDemoDataset({ sourceFileName: 'jee-main-2025-demo.csv', sourceNote: 'Official JoSAA' })).toBe(false);
        expect(isExactDemoDataset({ sourceFileName: 'josaa-2025.csv', sourceNote: DEMO_DATA_NOTICE })).toBe(false);
    });
    it('does not delete a real paper or independently curated resource with an old slug', () => {
        const row = { type:'previous_year_paper', title:'JEE Main 2026 Question Paper with Answer Key', relatedExamName:'JEE Main', year:2026, description:'Complete JEE Main 2026 question paper with the official answer key. Demonstration record.', fileUrl:'/resources/sample-paper.pdf' };
        expect(isExactDemoResource(row)).toBe(true);
        expect(isExactDemoResource({ ...row, fileUrl:'https://jeemain.nta.nic.in/official.pdf' })).toBe(false);
        expect(isExactDemoResource({ ...row, description:'Verified question paper from official bulletin' })).toBe(false);
    });
    it('protects curated exam wording and real links', () => {
        const row = { name:'Joint Entrance Examination Main', slug:'jee-main', officialWebsite:'https://example.org', overviewHtml:`<p>Joint Entrance Examination Main (JEE Main) is conducted by National Testing Agency for admission to engineering programmes across India.</p><p>This page collects the exam pattern, eligibility, important dates, syllabus outline and counselling process in one place. ${DEMO_DATA_NOTICE}</p>` };
        expect(isExactDemoExam(row)).toBe(true);
        expect(isExactDemoExam({ ...row, officialWebsite:'https://jeemain.nta.nic.in/' })).toBe(false);
        expect(isExactDemoExam({ ...row, overviewHtml:'Source-backed guidance.' })).toBe(false);
    });
    it('accepts only exact date-seeder outputs, including UTC and IST', () => {
        const anchor = new Date('2026-08-25T11:22:33.000Z');
        expect(seedDateMatches(new Date('2026-09-10T10:00:00.000Z'), [anchor], 1, 10)).toBe(true);
        expect(seedDateMatches(new Date('2026-09-10T04:30:00.000Z'), [anchor], 1, 10)).toBe(true);
        expect(seedDateMatches(new Date('2026-09-11T10:00:00.000Z'), [anchor], 1, 10)).toBe(false);
    });
});
