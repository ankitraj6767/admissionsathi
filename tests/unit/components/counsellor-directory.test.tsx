// @vitest-environment jsdom
import { fireEvent,render,screen } from '@testing-library/react';
import { describe,expect,it,vi } from 'vitest';
import { CounsellorDirectory } from '@/components/counselling/counsellor-directory';
import type { CounsellorSummary } from '@/lib/counselling/public-profile';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()})}));
const first:CounsellorSummary={slug:'first',name:'First Counsellor',designation:'Guide',bio:'',languages:['English'],specializations:['Engineering'],experience:'2 years recorded',rating:'No recorded ratings',sessionMinutes:30,sessionModes:['Phone Call'],requestState:'request-preferences',featured:true};
const second:CounsellorSummary={...first,slug:'second',name:'Second Counsellor',languages:['Hindi'],specializations:['Law'],requestState:'not-accepting',featured:false};
describe('public counsellor directory',()=>{
    it('filters listed language/topic and supported named requests without inferring current availability',()=>{
        render(<CounsellorDirectory profiles={[first,second]} unavailable={false}/>);
        expect(screen.getByText('Showing 2 of 2 listed profiles.')).toBeInTheDocument();
        expect(screen.getByText('Featured profile')).toBeInTheDocument();
        expect(screen.queryByText('Top rated')).not.toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Request preferred time with First Counsellor'})).toHaveAttribute('href','/book-counselling?counsellor=first');
        expect(screen.queryByRole('link',{name:'Request preferred time with Second Counsellor'})).not.toBeInTheDocument();
        expect(screen.getByRole('link',{name:'General request'})).toHaveAttribute('href','/book-counselling');
        fireEvent.change(screen.getByLabelText('Listed language'),{target:{value:'Hindi'}});
        expect(screen.getByText('Showing 1 of 2 listed profiles.')).toBeInTheDocument();
        fireEvent.click(screen.getByLabelText('Show profiles supporting named requests'));
        expect(screen.getByText('No listed profiles match these filters')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button',{name:'Reset filters'}));
        expect(screen.getByText('Showing 2 of 2 listed profiles.')).toBeInTheDocument();
    });
    it('distinguishes unavailable data from a healthy empty directory with a general request alternative',()=>{
        const {rerender}=render(<CounsellorDirectory profiles={[]} unavailable/>);
        expect(screen.getByRole('alert')).toHaveTextContent('temporarily unavailable');
        expect(screen.queryByText('No counsellor profiles are listed right now')).not.toBeInTheDocument();
        rerender(<CounsellorDirectory profiles={[]} unavailable={false}/>);
        expect(screen.getByText('No counsellor profiles are listed right now')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Start a general counselling request/})).toHaveAttribute('href','/book-counselling');
    });
});
