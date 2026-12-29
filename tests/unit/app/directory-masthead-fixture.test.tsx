import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import Colleges from '@/app/(public)/filtered/colleges/page';
import Courses from '@/app/(public)/filtered/courses/page';
import Exams from '@/app/(public)/filtered/exams/page';

const categories = [
    { name:'Engineering',slug:'engineering',label:'Engineering',value:'engineering',count:48 },
    { name:'Management',slug:'management',label:'Management',value:'management',count:20 },
    { name:'Medical and Health Sciences',slug:'medical',label:'Medical and Health Sciences',value:'medical',count:18 },
    { name:'Law',slug:'law',label:'Law',value:'law',count:12 },
    { name:'Science',slug:'science',label:'Science',value:'science',count:10 },
    { name:'Humanities',slug:'humanities',label:'Humanities',value:'humanities',count:5 },
    { name:'Architecture',slug:'architecture',label:'Architecture',value:'architecture',count:4 },
    { name:'Pharmacy',slug:'pharmacy',label:'Pharmacy',value:'pharmacy',count:3 },
];
const oneCollege={_id:'fixture-college',name:'Institute of Engineering & Applied Sciences (synthetic fixture)',slug:'fixture-college',cityName:'New Delhi',stateName:'Delhi',ownership:'Government',approvals:[],accreditation:[],feeRange:{min:50000,currency:'INR'},ranking:{nirfOverall:25,year:2026},placement:{averagePackage:500000,placementPercentage:80,year:2026},directoryReview:{count:0}};
const oneCourse={_id:'fixture-course',name:'Bachelor of Technology (synthetic fixture)',slug:'fixture-course',categoryName:'Engineering',level:'Undergraduate',durationLabel:'4 years',collegeCount:10,averageFee:{min:50000,currency:'INR'}};
const oneExam={_id:'fixture-exam',name:'Joint Entrance Examination Main',shortName:'JEE Main',slug:'jee-main',examYear:2027,officialWebsite:'https://jeemain.nta.nic.in/',mode:['Online']};
const result=(items:unknown[])=>({items,total:items.length,page:1,pageSize:12,totalPages:1});
const groups=[{key:'ownership',label:'Ownership',type:'checkbox',options:[{label:'Government',value:'government',count:48},{label:'Private',value:'private',count:40}]}];
vi.mock('next/navigation',()=>({
    usePathname:()=>'/colleges',useSearchParams:()=>new URLSearchParams(''),useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),
}));
vi.mock('@/components/colleges/college-card-actions',()=>({CollegeCardActions:()=> <button type="button" className="min-h-11 rounded-xl border border-line px-3 text-xs font-bold">Add to compare</button>}));
vi.mock('@/services/college.service',()=>({resolveCollegeFilters:()=>({page:1,pageSize:12}), searchColleges:()=>result([oneCollege]),getCollegeFacets:()=>({categories}),buildCollegeFilterGroups:()=>groups,COLLEGE_SORTS:[{label:'Relevance',value:'relevance'},{label:'Name',value:'name-asc'}]}));
vi.mock('@/services/course.service',()=>({resolveCourseFilters:()=>({page:1,pageSize:12}),searchCourses:()=>result([oneCourse]),getCourseCategoryOptions:()=>categories,buildCourseFilterGroups:()=>groups,COURSE_SORTS:[{label:'Published order',value:'default'},{label:'Name',value:'name-asc'}]}));
vi.mock('@/services/exam.service',()=>({resolveExamFilters:()=>({page:1,pageSize:12}),searchExams:()=>result([oneExam]),buildExamFilterGroups:()=>groups,EXAM_SORTS:[{label:'Published order',value:'default'},{label:'Name',value:'name-asc'}]}));

describe('Directory search-first chrome',()=>{
    for(const [kind,Component] of [['colleges',Colleges],['courses',Courses],['exams',Exams]] as const) {
        it(kind+' renders the actual route with one H1 and preserved source/search/filter entry points', async()=>{
            const html=renderToStaticMarkup(await Component({searchParams:Promise.resolve({})}));
            expect(html.match(/<h1\b/g)).toHaveLength(1);
            expect(html).toContain("data-directory-masthead");
            expect(html).toContain("data-directory-results-toolbar");
            expect(html).toContain('aria-label="Search '+kind+'"');
            expect(html).toContain('id="'+kind+'-directory-controls"');
            expect(html).toContain('published '+kind+' match');
            expect(html).toContain('data-directory-filter-trigger');
            expect(html).toContain('aria-label="Sort results"');
            expect(html).toContain('Jump to filters &amp; results');
            if(kind==='colleges') {
                expect(html).toContain('Official sources &amp; comparison guidance');
                expect(html).toContain('href="/official-institution-catalogue"');
            }
            if(kind==='courses') {
                expect(html).toContain('Fee filters use recorded INR fee floors, not total course costs.');
            }
            if(kind==='exams') {
                expect(html).toContain('href="/admission-calendar"');
                expect(html).toContain('href="/official-exam-calendar"');
                expect(html).toContain('href="/official-exam-catalogue"');
                expect(html).toContain('href="/official-exam-resources"');
                expect(html).toContain('More official exam source tools');
            }
        });
    }
});
