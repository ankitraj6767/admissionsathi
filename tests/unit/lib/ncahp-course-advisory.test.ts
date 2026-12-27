import { describe,it,expect } from 'vitest';
import manifest from '../../../data/verified/ncahp-course-advisory-2026-review.json';
import gazette from '../../../data/verified/ugc-ncahp-degree-nomenclature-2026-amendment5.json';
import programmes from '../../../data/verified/programmes-1.json';
import { COURSE_SEEDS } from '@/db/seeds/data/course.data';
import { matchNcahpCourseAdvisory, validateNcahpCourseAdvisory } from '@/lib/ncahp-course-advisory';
const exact=(slug:string,months?:unknown)=>({...manifest.entries.find(r=>r.canonical.slug===slug)!.canonical,status:'published',isDeleted:false,durationMonths:months});
describe('exact NCAHP 2026 course record advisory',()=>{
    it('reconciles source serials and literal reviewed historical/canonical title evidence without inventing aliases',()=>{
        const d=validateNcahpCourseAdvisory(manifest);expect(d.source.fifth2026.sha256).toBe(gazette.source.sourcePdfSha256);
        expect(d.entries.map(e=>e.canonical.slug)).toEqual(['bpt','b-optometry','bot','mpt']);
        for(const e of d.entries){const g=gazette.records.find(r=>r.serial===e.gazetteSerial)!;expect(g.expanded.startsWith(e.base.expanded)).toBe(true);expect(e.base.physicalPdfPage).toBe(15);expect(e.base.printedGazettePage).toBe(2991);if(e.canonical.slug!=='bot')expect(COURSE_SEEDS.find(r=>r.slug===e.canonical.slug)).toMatchObject({slug:e.canonical.slug,name:e.canonical.name,level:e.canonical.level,categorySlug:'paramedical'});}
        const opt=d.entries.find(e=>e.canonical.slug==='b-optometry')!;expect(opt.exactIssuerLabelBridge).toMatchObject({literalLabel:'Bachelor of Optometry (B.Optometry)',sourceUrl:'https://www.bvuniversity.edu.in/optometry/ug-programmes',sha256:'6a3d3e9dd6ed08e708d5dcb6fe8da79d9f3ab4d1098cb5856c30f54cc3fefef0'});
        expect(programmes.institutions.flatMap(i=>i.programmes.map(p=>({programmeName:p.programmeName,durationMonths:p.durationMonths}))).find(p=>p.programmeName==='Bachelor of Occupational Therapy (BOT)')).toMatchObject({durationMonths:60});
        expect(d.withheld[0].slug).toBe('mot');
    });
    it('compares valid recorded duration against minimum only, preserving historical durations and equal/longer cases',()=>{
        expect(matchNcahpCourseAdvisory(exact('bpt',54))).toMatchObject({kind:'duration-minimum',recordedDurationMonths:54,row:{serial:104,minimumDurationYears:5,pdfPage:9},entry:{base:{minimumDurationYears:4.5}}});
        expect(matchNcahpCourseAdvisory(exact('b-optometry',48))).toMatchObject({kind:'duration-minimum',recordedDurationMonths:48,row:{serial:100,minimumDurationYears:5,pdfPage:8}});
        expect(matchNcahpCourseAdvisory(exact('bot',60))).toBeNull();expect(matchNcahpCourseAdvisory(exact('bot',54))).toMatchObject({entry:{fourthAmendment:{minimumDurationYears:4.5}},row:{minimumDurationYears:5}});
        for(const slug of ['bpt','b-optometry','bot'])for(const months of [60,61,72,undefined,null,'54',[54],54.5,0,-1,Infinity,NaN,121])expect(matchNcahpCourseAdvisory(exact(slug,months))).toBeNull();
    });
    it('generic MPT advisory does not depend on length and preserves the explicit earlier-admission exception',()=>{
        for(const months of [24,undefined,60])expect(matchNcahpCourseAdvisory(exact('mpt',months))).toMatchObject({kind:'generic-specialization-rule',specializationRule:{appliesFromAcademicYear:'2026-27',priorAdmissions:'Before academic year 2026–27, degrees may be awarded under the earlier UGC notification.'}});
        expect(matchNcahpCourseAdvisory({...exact('mpt',24),name:'Master of Physiotherapy in Sports sciences'})).toBeNull();expect(matchNcahpCourseAdvisory({...exact('mpt',24),slug:'mot',name:'Master of Occupational Therapy (MOT)'})).toBeNull();
    });
    it('fails closed on any identity, publication, category or source-model modification',()=>{
        const course=exact('bpt',54);for(const change of [{slug:'bpt-other'},{name:'BPT'},{name:'Bachelor of Physiotherapy (B.PT)'},{categoryName:'Medical'},{categoryName:['Paramedical']},{level:'Postgraduate'},{status:'draft'},{status:['published']},{isDeleted:true},{isDeleted:undefined}])expect(matchNcahpCourseAdvisory({...course,...change})).toBeNull();
        const altered=structuredClone(manifest);altered.entries[0].canonical.slug='other';expect(()=>validateNcahpCourseAdvisory(altered)).toThrow();
    });
});
