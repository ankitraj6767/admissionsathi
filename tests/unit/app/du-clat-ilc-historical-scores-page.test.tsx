// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it} from 'vitest';
import Page from '@/app/(public)/du-clat-ilc-historical-scores/page';
describe('DU ILC historical notices archive page',()=>{
    it('one default notice only and no personal score field, literal label and priority',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getAllByRole('article')).toHaveLength(2);
        expect(screen.getByText('BB.A. LL.B. (H)',{exact:true})).toBeInTheDocument();
        expect(screen.getByText('Upto Priority V (viii)',{exact:false})).toBeInTheDocument();
        expect(screen.getByText(/not CLAT All India Rank/)).toBeInTheDocument();
        expect(container.querySelector('input,textarea,form')).toBeNull();
    });
    it('spot3 prints one BA UR row only and no inferred categories; repeated selection rejects',async()=>{
        const {unmount}=render(await Page({searchParams:Promise.resolve({notice:'spot3'})}));
        const cards=screen.getAllByRole('article');expect(cards).toHaveLength(2);
        expect(cards[0].querySelectorAll('dt')).toHaveLength(1);
        expect(cards[1].querySelectorAll('dt')).toHaveLength(7);
        expect(screen.getByRole('link',{name:/Official selected notice PDF/})).toHaveAttribute('href','https://admission.uod.ac.in/userfiles/downloads/2026/01082026_SpotRound-3-CutOff.pdf');
        unmount();render(await Page({searchParams:Promise.resolve({notice:['spot1','spot3']})}));expect(screen.getByRole('alert')).toBeInTheDocument();expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
});
