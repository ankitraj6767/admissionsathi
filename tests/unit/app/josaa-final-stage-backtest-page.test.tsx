// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {render,screen,within} from '@testing-library/react';
import Page,{metadata} from '@/app/(public)/josaa-final-stage-backtest/page';
describe('JoSAA final-stage backtest page',()=>{
 it('renders honest holdout denominator, misses, broad widths and distinct actual round schedule sources',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  expect(screen.getByText(/107 of 112 supported rows were inside; 112 of 250 rows were eligible/)).toBeInTheDocument();
  expect(screen.getByText(/all five misses were Other State EWS/)).toBeInTheDocument();
  expect(screen.getByText(/77,110/)).toBeInTheDocument();
  for(const label of ['2023 Round 6 schedule','2024 Round 5 schedule','2025 Round 6 schedule','2026 Round 5 schedule'])expect(screen.getByRole('link',{name:label})).toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Inspect historical intervals'}).closest('form')).toHaveAttribute('method','get');
  expect(metadata.robots).toMatchObject({index:false});
 });
 it('exposes every EWS miss with exact historical source rows',async()=>{
  render(await Page({searchParams:Promise.resolve({quota:'OS',seatType:'EWS',genderPool:'Gender-Neutral'})}));
  expect(screen.getByText(/5 inside of 10 supported · 5 outside · 0 abstained/)).toBeInTheDocument();
  expect(screen.getAllByText('Outside historical interval')).toHaveLength(5);
  const holdout=screen.getByRole('heading',{name:'Exact-pool holdout results'}).closest('section')!;
  const patna=within(holdout).getByRole('heading',{name:'National Institute of Technology Patna'}).closest('li')!;
  expect(within(patna).getByText('Outside historical interval')).toBeInTheDocument();
  expect(within(patna).getByText(/2025 R6 source row \d+ · 2026 R5 source row \d+/)).toBeInTheDocument();
 });
 it('fails closed on repeated filters',async()=>{
  render(await Page({searchParams:Promise.resolve({quota:['OS','HS']})}));
  expect(screen.getByRole('alert')).toHaveTextContent('No comparison shown');
  expect(screen.queryByRole('heading',{name:'Exact-pool holdout results'})).not.toBeInTheDocument();
  expect(screen.queryByRole('heading',{name:'Four-year observed closing-rank history'})).not.toBeInTheDocument();
 });
});

describe('four-year exact history decision evidence',()=>{
 it('shows four year/round observations and source coordinates without asking for a personal rank',async()=>{
  render(await Page({searchParams:Promise.resolve({quota:'OS',seatType:'EWS',genderPool:'Gender-Neutral'})}));
  const history=screen.getByRole('region',{name:'Four-year observed closing-rank history'});
  expect(within(history).getByText(/223 of 272 exact histories/)).toBeInTheDocument();
  expect(within(history).getByText(/22 appeared in an earlier year/)).toBeInTheDocument();
  const patna=within(history).getByRole('heading',{name:'National Institute of Technology Patna'}).closest('li')!;
  expect(within(patna).getByText('2023 Round 6')).toBeInTheDocument();
  expect(within(patna).getByText('2024 Round 5')).toBeInTheDocument();
  expect(within(patna).getByText('2025 Round 6')).toBeInTheDocument();
  expect(within(patna).getByText('2026 Round 5')).toBeInTheDocument();
  expect(within(patna).getAllByText(/Source row /)).toHaveLength(4);
  expect(within(patna).getByText('2,136 – 2,511')).toBeInTheDocument();
  expect(within(history).queryByRole('textbox')).toBeNull();
 });
 it('includes prior-only and incomplete histories independent of the 2026 outcome table',async()=>{
  render(await Page({searchParams:Promise.resolve({quota:'HS',seatType:'SC (PwD)',genderPool:'Gender-Neutral'})}));
  const history=screen.getByRole('region',{name:'Four-year observed closing-rank history'});
  expect(within(history).getAllByText(/Prior-only \(no exact 2026 row\)/)).toHaveLength(3);
  expect(within(history).getAllByText('Not available (incomplete history)').length).toBeGreaterThanOrEqual(3);
  expect(within(history).getAllByText('missing source row').length).toBeGreaterThanOrEqual(3);
 });

});
