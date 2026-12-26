// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CollegeTabs } from '@/components/colleges/college-tabs';
import { CourseTabs } from '@/components/courses/course-tabs';
import { ExamTabs } from '@/components/exams/exam-tabs';
import { GuideSectionsNav } from '@/components/shared/guide-sections-nav';
const route=vi.hoisted(()=>({pathname:'/colleges/example' as string|null}));
vi.mock('next/navigation',()=>({usePathname:()=>route.pathname}));
vi.mock('next/link',()=>({default:({prefetch,...props}:ComponentProps<'a'>&{prefetch?:boolean|'auto'})=><a {...props} data-prefetch={String(prefetch)}/>}));
afterEach(()=>{vi.useRealTimers();route.pathname='/colleges/example';});
const prefetch=(a:HTMLElement)=>a.getAttribute('data-prefetch');
describe('reviewed section tab intent',()=>{
    it('keeps exact college content anchors, current/denied tabs cold and incidental hover cancelled',()=>{
        vi.useFakeTimers();const {rerender}=render(<CollegeTabs base="/colleges/example"/>);const nav=screen.getByRole('navigation',{name:'College sections'});const links=within(nav).getAllByRole('link');expect(links).toHaveLength(10);expect(links.every(a=>prefetch(a)==='false')).toBe(true);
        const overview=within(nav).getByRole('link',{name:'Overview'}),fees=within(nav).getByRole('link',{name:/^Fees$/}),reviews=within(nav).getByRole('link',{name:'Reviews'});
        expect(fees).toHaveAttribute('href','/colleges/example/fees#college-section-content');expect(overview).toHaveAttribute('aria-current','page');
        fireEvent.focus(overview);fireEvent.touchStart(reviews);expect(prefetch(overview)).toBe('false');expect(prefetch(reviews)).toBe('false');
        fireEvent.mouseEnter(fees);act(()=>vi.advanceTimersByTime(100));fireEvent.mouseLeave(fees);act(()=>vi.advanceTimersByTime(200));expect(prefetch(fees)).toBe('false');
        fireEvent.mouseEnter(fees);act(()=>vi.advanceTimersByTime(120));expect(prefetch(fees)).toBe('auto');
        route.pathname='/colleges/example/fees';rerender(<CollegeTabs base="/colleges/example"/>);expect(within(nav).getByRole('link',{name:/^Fees$/})).toBe(fees);expect(fees).toHaveAttribute('aria-current','page');expect(prefetch(fees)).toBe('false');
        route.pathname='/colleges/example';rerender(<CollegeTabs base="/colleges/example"/>);expect(prefetch(fees)).toBe('false');expect(fees).not.toHaveAttribute('aria-current');fireEvent.touchStart(fees);expect(prefetch(fees)).toBe('auto');
        expect(prefetch(reviews)).toBe('false');
    });
    it('warms exact course/exam sections on keyboard/touch, with unchanged destinations',()=>{
        route.pathname='/courses/b-tech';const {unmount}=render(<CourseTabs slug="b-tech"/>);let nav=screen.getByRole('navigation',{name:'Course sections'});const career=within(nav).getByRole('link',{name:'Career'}),colleges=within(nav).getByRole('link',{name:'Colleges'}),overview=within(nav).getByRole('link',{name:'Overview'});
        expect(career).toHaveAttribute('href','/courses/b-tech/career');expect(colleges).toHaveAttribute('href','/colleges/course/b-tech');fireEvent.focus(career);fireEvent.touchStart(colleges);fireEvent.focus(overview);expect(prefetch(career)).toBe('auto');expect(prefetch(colleges)).toBe('auto');expect(prefetch(overview)).toBe('false');unmount();
        route.pathname='/exams/ailet';render(<ExamTabs base="/exams/ailet"/>);nav=screen.getByRole('navigation',{name:'Exam sections'});const dates=within(nav).getByRole('link',{name:'Important Dates'});expect(dates).toHaveAttribute('href','/exams/ailet/dates');fireEvent.focus(dates);expect(prefetch(dates)).toBe('auto');
    });
    it('does not warm unknown/query/fragment/private links or malformed college base',()=>{
        const links=[{label:'Private',href:'/dashboard'},{label:'Query',href:'/courses/b-tech?q=foo'},{label:'Fragment',href:'/exams/ailet#arbitrary'},{label:'Other public',href:'/college-match'}];render(<GuideSectionsNav label="Guide sections" links={links}/>);for(const a of within(screen.getByRole('navigation',{name:'Guide sections'})).getAllByRole('link')){fireEvent.focus(a);fireEvent.touchStart(a);expect(prefetch(a)).toBe('false')}
        render(<CollegeTabs base="/colleges/example?x=1"/>);const fee=within(screen.getByRole('navigation',{name:'College sections'})).getByRole('link',{name:/^Fees$/});fireEvent.focus(fee);expect(prefetch(fee)).toBe('false');
    });
});
