import {describe,it,expect} from 'vitest';
import {CUJ_COUNTS,CUJ_NOTICES,CUJ_CATEGORIES,queryCujNotice,cujNoticeHref,cujBasisLabel} from '@/lib/cujammu-cuet-historical-scores';
describe('CU Jammu 2026 multiple exact admission notices',()=>{
    it('all 74 rows and 370 literal score cells across 11 separate notices',()=>{
        expect(CUJ_COUNTS).toEqual({sources:11,indexed:12,rows:74,numeric:254,star:109,dash:7,digitalCells:413,ocrCells:90});
        expect(CUJ_CATEGORIES).toEqual(['UR','OBC','EwS','SC','ST']);
        expect(CUJ_NOTICES.map(n=>n.count)).toEqual([10,7,6,9,4,9,4,9,6,2,8]);
        const all=CUJ_NOTICES.flatMap(n=>queryCujNotice({notice:n.reference})!.rows);
        expect(all).toHaveLength(74);
        const cells=all.flatMap(r=>r.scores);expect(cells).toHaveLength(370);expect(cells.filter(v=>v==='*')).toHaveLength(109);expect(cells.filter(v=>v==='-')).toHaveLength(7);
        expect(queryCujNotice({})!.rows[0]).toEqual({sourceRow:1,programme:'Bachelor of Arts(Hons) (English Literature)',scores:['172.12','116.25','123.18','133.65','124.95']});
        expect(queryCujNotice({notice:'CUJ/UG-Admissions/2026/V'})!.rows[0].scores).toEqual(['91.68','37.35','*','48.56','56.70']);
    });
    it('separate score bases and exact notice reference, no repeated or trimmed alias',()=>{
        const subject=queryCujNotice({notice:'CUJ/UG-Admissions/2026/III'})!,avg=queryCujNotice({notice:'CUJ/UG-Admissions/2026/IV'})!;
        expect(subject.basis).toBe('subject');expect(avg.basis).toBe('average');expect(cujBasisLabel(avg.basis)).toMatch(/Average marks/);
        for(const notice of ['III',' CUJ/UG-Admissions/2026/III','CUJ/UG-Admissions/2026/XXI','', ['CUJ/UG-Admissions/2026/III','CUJ/UG-Admissions/2026/IV']])expect(queryCujNotice({notice})).toBeNull();
        expect(new URL('https://test.invalid'+cujNoticeHref(avg.reference)).searchParams.get('notice')).toBe(avg.reference);
    });
});
