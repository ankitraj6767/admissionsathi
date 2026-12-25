import { describe, expect, it } from 'vitest';
import { EXAM_APPLICATION_EVIDENCE_2027, EXAM_EVIDENCE_REVIEWED_ON, hasRecordedExamGuide, verifiedExamApplicationEvidence } from '@/config/exam-application-evidence-2027';

const allowedHosts = new Set([
    'www.nta.gov.in', 'jeeadv.ac.in', 'gate2027.iitm.ac.in', 'consortiumofnlus.ac.in',
    'nationallawuniversitydelhi.in', 'www.xatonline.in',
]);

describe('official 2027 application and admission evidence', () => {
    it('contains scoped source-linked facts for six precisely identified exam routes', () => {
        expect(Object.keys(EXAM_APPLICATION_EVIDENCE_2027).sort()).toEqual(['ailet', 'clat', 'gate', 'jee-advanced', 'jee-main', 'xat']);
        for (const [slug, exam] of Object.entries(EXAM_APPLICATION_EVIDENCE_2027)) {
            for (const [section, blocks] of Object.entries(exam.sections)) {
                expect(blocks.length).toBeGreaterThan(0);
                const result = verifiedExamApplicationEvidence(slug, 2027, section);
                expect(result?.year).toBe(2027);
                expect(result?.issuer).toBe(exam.issuer);
                for (const block of blocks) {
                    expect(block.scope).toContain('2027');
                    expect(block.points.length).toBeGreaterThan(0);
                    expect(block.sources.length).toBeGreaterThan(0);
                    for (const source of block.sources) {
                        const url = new URL(source.url);
                        expect(url.protocol).toBe('https:');
                        expect(allowedHosts.has(url.hostname)).toBe(true);
                        expect(url.username).toBe('');
                        expect(url.password).toBe('');
                    }
                }
            }
        }
        expect(EXAM_EVIDENCE_REVIEWED_ON).toBe('2026-12-26');
    });

    it('never substitutes the preceding year, unknown NEET/CUET guides, other section or prototype names', () => {
        for (const slug of ['neet-ug', 'neet-pg', 'cuet-ug', 'cat', 'nimcet', 'gpat', 'constructor', 'toString', '__proto__']) {
            expect(verifiedExamApplicationEvidence(slug, 2027, 'eligibility')).toBeNull();
        }
        expect(verifiedExamApplicationEvidence('jee-main', 2026, 'eligibility')).toBeNull();
        expect(verifiedExamApplicationEvidence('jee-main', 2028, 'eligibility')).toBeNull();
        expect(verifiedExamApplicationEvidence('jee-main', 2027, 'pattern')).toBeNull();
        expect(verifiedExamApplicationEvidence('jee-main', 2027, 'counselling')).toBeNull();
    });

    it('preserves recorded admin content, including zero-text media/tables', () => {
        for (const html of ['<p>Recorded current requirements</p>', '<table></table>', '<img src="/image.webp" />', '<video></video>', '0']) {
            expect(hasRecordedExamGuide(html)).toBe(true);
            expect(verifiedExamApplicationEvidence('jee-main', 2027, 'application', html)).toBeNull();
        }
        for (const html of [undefined, null, '', '<p><br /></p>', '<p>&nbsp;</p>']) {
            expect(hasRecordedExamGuide(html)).toBe(false);
            expect(verifiedExamApplicationEvidence('jee-main', 2027, 'application', html)).not.toBeNull();
        }
    });

    it('keeps CLAT UG/PG, Indian/foreign JEE Advanced and AILET counselling scope distinct', () => {
        const clat = verifiedExamApplicationEvidence('clat', 2027, 'eligibility')!;
        expect(clat.blocks).toHaveLength(2);
        expect(clat.blocks[0].points[0]).toContain('45%'); expect(clat.blocks[1].points[0]).toContain('50%');
        const advanced = verifiedExamApplicationEvidence('jee-advanced', 2027, 'eligibility')!;
        expect(advanced.blocks).toHaveLength(2);
        expect(advanced.blocks[1].points[0]).toContain('without taking JEE Main');
        const ailet = verifiedExamApplicationEvidence('ailet', 2027, 'counselling')!;
        expect(ailet.blocks[0].points[0]).toContain('28 December 2026');
        expect(ailet.blocks[0].points[0]).toContain('not an AILET exam application deadline');
        expect(ailet.blocks[0].points.at(-1)).toContain('does not establish present registration status');
        expect(verifiedExamApplicationEvidence('jee-advanced', 2027, 'application')?.blocks[0].title).toContain('pending');
    });
});
