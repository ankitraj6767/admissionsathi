import {describe,expect,it} from 'vitest';
import {getOfficialExamCatalogueRecords,parseOfficialExamFilters,searchOfficialExamCatalogue,OFFICIAL_EXAM_COUNTS} from '@/lib/official-exam-catalogue';
import {OFFICIAL_EXAM_COURSE_OPTIONS,officialExamCourseOptions,parseOfficialExamCatalogueFilters,searchOfficialExamCourseCatalogue,officialExamCataloguePageHref,exactOfficialExamCourseContext,officialExamCourseContextHref} from '@/lib/official-exam-course-discovery';
const rows=getOfficialExamCatalogueRecords();
describe('course context discovery over exact official exam source records',()=>{
    it('derives exact distinct counts from source candidates, not canonical relationships',()=>{
        expect(OFFICIAL_EXAM_COUNTS.identities).toBe(rows.length);
        expect(OFFICIAL_EXAM_COUNTS.courseCandidates).toBe(rows.reduce((n,r)=>n+r.courseLinks.length,0));
        expect(rows.length).toBeGreaterThanOrEqual(366);
        const bySlug=new Map<string,Set<string>>();
        for(const row of rows)for(const c of row.courseLinks){
            const keys=bySlug.get(c.slug)??new Set<string>();keys.add(JSON.stringify([c.name,c.level]));bySlug.set(c.slug,keys);
        }
        expect(OFFICIAL_EXAM_COURSE_OPTIONS.map(c=>c.slug).sort()).toEqual([...bySlug].filter(([,keys])=>keys.size===1).map(([slug])=>slug).sort());
        for(const context of OFFICIAL_EXAM_COURSE_OPTIONS){
            const expected=rows.filter(row=>row.courseLinks.some(c=>c.slug===context.slug&&c.name===context.name&&c.level===context.level));
            const result=searchOfficialExamCourseCatalogue(parseOfficialExamCatalogueFilters({course:context.slug}));
            expect(result.total).toBe(expected.length);
            expect(result.total).toBe(context.count);
            expect(result.rows.length).toBeLessThanOrEqual(24);
            expect(result.rows.every(r=>expected.includes(r))).toBe(true);
        }
    });
    it('does not guess canonical course identity or reuse ambiguous source slugs',()=>{
        const context=OFFICIAL_EXAM_COURSE_OPTIONS.find(x=>x.slug==='b-tech')!;
        expect(exactOfficialExamCourseContext(context)).toEqual(context);
        expect(officialExamCourseContextHref(context)).toBe('/official-exam-catalogue?course=b-tech');
        for(const changed of [{slug:'b-tech-cse'},{slug:'B-Tech'},{name:'B.Tech'},{level:'Postgraduate'}])expect(officialExamCourseContextHref({...context,...changed})).toBeUndefined();
        const testRow=rows.find(r=>r.courseLinks.some(c=>c.slug===context.slug))!;
        const original=testRow.courseLinks.find(c=>c.slug===context.slug)!;
        expect(officialExamCourseOptions([testRow,{...testRow,slug:'another',courseLinks:[{...original,name:'Different course'}]}]).some(c=>c.slug===context.slug)).toBe(false);
        expect(officialExamCourseOptions([testRow]).find(c=>c.slug===context.slug)?.count).toBe(1);
    });
    it('intersects exact source context with existing filters before pagination and preserves URL',()=>{
        const filters=parseOfficialExamCatalogueFilters({course:'b-tech',category:'Engineering',year:'2026',level:'State',page:'2',q:'common'});
        const hits=searchOfficialExamCourseCatalogue(filters);
        expect(hits.rows.every(r=>r.category==='Engineering'&&r.examYear===2026&&r.level==='State'&&r.courseLinks.some(c=>c.slug==='b-tech'))).toBe(true);
        const href=officialExamCataloguePageHref(filters,2);
        expect(href).toContain('q=common');expect(href).toContain('category=Engineering');expect(href).toContain('level=State');expect(href).toContain('year=2026');expect(href).toContain('page=2');expect(href).toContain('course=b-tech');
        const paginated=searchOfficialExamCourseCatalogue(parseOfficialExamCatalogueFilters({course:'b-tech',page:'2'}));
        expect(paginated.total).toBeGreaterThan(24);expect(paginated.page).toBe(2);expect(paginated.rows.every(r=>r.courseLinks.some(c=>c.slug==='b-tech'))).toBe(true);
    });
    it('leaves calendar/admin core parser and legacy no-context catalogue results unchanged',()=>{
        const raw={course:'b-tech',q:'KCET',level:'State',category:'Engineering',year:'2026'};
        expect(parseOfficialExamFilters(raw)).not.toHaveProperty('course');
        const unfiltered=parseOfficialExamCatalogueFilters({...raw,course:''});
        expect(searchOfficialExamCourseCatalogue(unfiltered)).toEqual(searchOfficialExamCatalogue(parseOfficialExamFilters(raw)));
        for(const bad of ['B-Tech','btech','__proto__','constructor','b-tech-cse',['b-tech'], 'https://example.com']){
            expect(parseOfficialExamCatalogueFilters({course:bad}).course).toBe('');
        }
    });
});
