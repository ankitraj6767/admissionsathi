// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PredictorStrip } from '@/components/homepage/predictor-strip';
import { collegePredictorConfigSchema } from '@/schemas/homepage.schema';
import type { ResolvedSection } from '@/services/homepage.service';
import type { CollegePredictorConfig } from '@/schemas/homepage.schema';

vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
const section = (patch: Partial<ResolvedSection<CollegePredictorConfig>> = {}): ResolvedSection<CollegePredictorConfig> => ({
    key: 'college_predictor', name: 'Admission tools', isEnabled: true, displayOrder: 5,
    config: collegePredictorConfigSchema.parse({}), ...patch,
});
const predictor = (slug: string, name: string) => ({ slug, name, icon: 'Activity', themeColor: 'navy', ctaLabel: 'Custom tool' });
afterEach(cleanup);

describe('homepage source-aware predictor shortcuts', () => {
    it('shows marks and cutoff sources independently of CMS catalogue rows', () => {
        const {container}=render(<PredictorStrip section={section()} predictors={[]}/>);
        const heading=screen.getByRole('heading',{name:'Rank & college predictors'});
        expect(heading).toBeInTheDocument();
        // Global heading colors are explicit, not inherited from navy strip.
        expect(heading).toHaveClass('text-white');
        expect(heading.parentElement?.parentElement).toHaveClass('flex-col','sm:flex-row');
        expect(screen.getByRole('link',{name:/More Predictors/})).toHaveClass('self-start');
        expect(screen.getByRole('link',{name:/JEE Advanced rank evidence/})).toHaveAttribute('href','/rank-evidence');
        expect(screen.getByRole('link',{name:/NEET UG score evidence/})).toHaveAttribute('href','/neet-ug-score-evidence');
        expect(screen.getByRole('link',{name:/Compare college cutoffs/})).toHaveAttribute('href','/historical-admission-ranks');
        expect(screen.getByText(/not an admission probability or guarantee/)).toBeInTheDocument();
        expect(screen.queryByRole('heading',{name:'Featured admission tools'})).not.toBeInTheDocument();
        expect(container.querySelectorAll('a[href="/predictors"]')).toHaveLength(1);
        expect(screen.getAllByRole('link').every(link=>link.className.includes('min-h-11') && link.className.includes('focus-visible:outline-2'))).toBe(true);
    });
    it('preserves admin CTA, order and limit; distinguishes source guides from dataset profiles', () => {
        const {container}=render(<PredictorStrip section={section({heading:'Custom heading',ctaUrl:'/historical-admission-ranks',ctaLabel:'Custom guides',config:collegePredictorConfigSchema.parse({limit:2})})}
            predictors={[predictor('neet-ug-college-predictor','Legacy name'),predictor('other-tool','Other tool'),predictor('excluded','Excluded')]}/>);
        expect(screen.getByRole('heading',{name:'Custom heading'})).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Custom guides'})).toHaveAttribute('href','/historical-admission-ranks');
        expect(container.querySelectorAll('a[href="/historical-admission-ranks"]')).toHaveLength(1);
        expect(screen.getByRole('link',{name:/NEET UG Official admission evidence Open source guide/})).toHaveAttribute('href','/predictors/neet-ug-college-predictor');
        expect(screen.getByRole('link',{name:/Other tool Dataset-based comparison profile Custom tool/})).toHaveAttribute('href','/predictors/other-tool');
        expect(screen.queryByText('Legacy name')).not.toBeInTheDocument();
        expect(screen.queryByText('Excluded')).not.toBeInTheDocument();
    });
    it('respects disabled section even if a live profile exists', () => {
        const {container}=render(<PredictorStrip section={section({isEnabled:false})} predictors={[predictor('other-tool','Other tool')]}/>);
        expect(container).toBeEmptyDOMElement();
    });
});
