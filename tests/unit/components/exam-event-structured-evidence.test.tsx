// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { afterEach,describe,expect,it,vi } from 'vitest';
import { SourceExamSchedule } from '@/components/exams/source-exam-schedule';
import type { PublicExamDate } from '@/lib/exam-calendar-display';
const row:PublicExamDate={examShortName:'MAT',examYear:2028,event:'Application closes',startDate:'2027-12-20T18:20:00.000Z',sourceUrl:'https://mat.aima.in/notice.pdf',sourceRetrievedAt:'2027-11-01',description:'Internal editorial description not public'};
describe('source-linked event display',()=>{
    afterEach(()=>vi.useRealTimers());
    it('shows checked source and recorded date without raw editorial note, verified claim or inferred clock time',()=>{
        const now=new Date('2027-11-02T00:00:00.000Z');vi.setSystemTime(now);
        const {rerender}=render(<SourceExamSchedule dates={[row]} asOf={now}/>);
        expect(screen.getByRole('link',{name:/Issuer notice/})).toHaveAttribute('href',row.sourceUrl);
        expect(screen.getByText('Source checked 2027-11-01')).toBeInTheDocument();
        expect(screen.getByText('Source-linked catalogue date')).toBeInTheDocument();
        expect(screen.queryByText(/Internal editorial description|11:50|verified current/i)).toBeNull();
        rerender(<SourceExamSchedule dates={[{...row,sourceUrl:'https://unrelated.invalid'}]} asOf={now}/>);
        expect(screen.queryByRole('link',{name:/Issuer notice/})).toBeNull();
        expect(screen.getByText(/issuer source not recorded/)).toBeInTheDocument();
    });
});
