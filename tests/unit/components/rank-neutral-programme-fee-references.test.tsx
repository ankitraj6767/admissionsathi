// @vitest-environment jsdom
import { render,screen } from '@testing-library/react';
import { describe,it,expect } from 'vitest';
import { RankNeutralProgrammeFeeReferences } from '@/components/colleges/rank-neutral-programme-fee-references';
import { validateRankNeutralFeeReferences } from '@/lib/rank-neutral-programme-fee-references';
import data from '../../../data/verified/rank-neutral-programme-fee-references-1.json';
describe('rank-neutral programme fee source-only panel',()=>{
    it('clearly displays provisional and refund cues without a derived total',()=>{
        const row=validateRankNeutralFeeReferences(data).rows.find(r=>r.sourceId==='issuer-central-university-jharkhand')!;
        render(<RankNeutralProgrammeFeeReferences rows={[row]} reviewedOn="2026-12-26"/>);
        expect(screen.getByText(/not stored catalogue programme records/)).toBeTruthy();
        expect(screen.getByText('₹20,421')).toBeTruthy();
        expect(screen.getAllByText('Provisional; subject to revision')).toHaveLength(row.facts.length);
        expect(screen.getAllByText('Refundable subject to issuer terms')).toHaveLength(2);
        expect(screen.getByText('Non-refundable as published')).toBeTruthy();
        expect(screen.getByRole('link',{name:/Official fee document/}).getAttribute('href')).toBe(row.sourceUrl);
        expect(screen.queryByText(/programme total/i)).toBeNull();
    });
    it('suppresses empty references completely',()=>{
        const rendered=render(<RankNeutralProgrammeFeeReferences rows={[]}/>);
        expect(rendered.container.textContent).toBe('');
    });
});
