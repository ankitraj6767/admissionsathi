// @vitest-environment jsdom
import { render,screen } from '@testing-library/react';
import { describe,expect,it } from 'vitest';
import { ExamDirectoryCard } from '@/components/exams/exam-directory-card';
import { BaseExamSchedule } from '@/components/exams/base-exam-schedule-evidence';
import { baseExamSourceFingerprint,getBaseExamScheduleEvidence } from '@/lib/exam-base-schedule';
import type { ExamDoc } from '@/db/models/exam.model';
const now=new Date('2026-12-25T12:00:00Z');
const row={slug:'other',name:'Other Exam',shortName:'OTHER',conductingBody:'Issuer',officialWebsite:'https://issuer.edu.in/',examYear:2027,status:'published',registrationEnd:new Date('2027-01-10'),examDateFrom:new Date('2027-02-03'),scheduleSourceUrl:'https://issuer.edu.in/notice.pdf',scheduleSourceRetrievedAt:new Date('2026-12-01'),scheduleSourceNote:'private editor note'};
const reviewed={...row,scheduleSourceFingerprint:baseExamSourceFingerprint(row,now)} as unknown as ExamDoc;
describe('public base schedule source attribution',()=>{
    it('shows date/source only when exact current evidence matches, never raw note or generic Verified claim',()=>{
        const {rerender}=render(<ExamDirectoryCard exam={reviewed} asOf={now}/>);
        expect(screen.getByText('Source-linked catalogue dates')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Recorded issuer notice/})).toHaveAttribute('href',row.scheduleSourceUrl);
        expect(screen.getByText(/source checked/)).toBeInTheDocument();
        expect(screen.queryByText(/private editor note/)).toBeNull();
        rerender(<ExamDirectoryCard exam={{...reviewed,registrationEnd:new Date('2027-01-11')}} asOf={now}/>);
        expect(screen.getByText('Catalogue dates · verify')).toBeInTheDocument();
        expect(screen.queryByRole('link',{name:/Recorded issuer notice/})).toBeNull();
    });
    it('never overrides a special source or pending cycle, and section displays no invented dates',()=>{
        const special={...reviewed,slug:'gate',shortName:'GATE',officialWebsite:'https://gate2027.iitm.ac.in/',scheduleSourceUrl:'https://gate2027.iitm.ac.in/notice'};
        special.scheduleSourceFingerprint=baseExamSourceFingerprint(special,now);
        const {rerender}=render(<ExamDirectoryCard exam={special} asOf={now}/>);
        expect(screen.getByText('Reviewed issuer reference')).toBeInTheDocument();
        expect(screen.queryByRole('link',{name:/Recorded issuer notice/})).toBeNull();
        const data=getBaseExamScheduleEvidence(reviewed,now)!;
        rerender(<BaseExamSchedule evidence={data} fields={['registrationStart','registrationEnd']}/>);
        expect(screen.getByText('Registration ends')).toBeInTheDocument();
        expect(screen.queryByText('Registration starts')).toBeNull();
        expect(screen.queryByText('Examination starts')).toBeNull();
    });
});
