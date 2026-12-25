// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MccHistoricalGuide } from '@/components/predictors/mcc-historical-guide';
import { mccGuide } from '@/lib/mcc-historical-sources';

describe('MCC source guide',()=>{
 it('provides accessible exact source links with scope and no rank entry',()=>{
  render(<MccHistoricalGuide records={mccGuide.records}/>);
  expect(screen.getByRole('status')).toHaveTextContent('13 listed documents');
  expect(screen.getByLabelText('Counselling year')).toHaveValue('all');
  expect(screen.getByLabelText('Document type')).toHaveValue('all');
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  expect(screen.getByRole('link',{name:/Open issuer PDF\s*:\s*Final allotment Result for Second Stray Vacancy Round/i})).toHaveAttribute('href',mccGuide.records.find(r=>r.id==='2026-second-stray-result')?.documentUrl);
 });
 it('filters and clears, and distinguishes no matching source from no allotment',()=>{
  render(<MccHistoricalGuide records={mccGuide.records}/>);
  fireEvent.change(screen.getByLabelText('Counselling year'),{target:{value:'2025'}});
  expect(screen.getByRole('status')).toHaveTextContent('3 listed documents');
  fireEvent.change(screen.getByLabelText('Document type'),{target:{value:'seat-matrix'}});
  expect(screen.getByRole('status')).toHaveTextContent('0 listed documents');
  expect(screen.getByText(/does not establish that no official result exists/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Reset filters'}));
  expect(screen.getByRole('status')).toHaveTextContent('13 listed documents');
 });
});
