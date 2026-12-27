// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/bihar-pgmac-ayush-historical-ranks/page';
describe('Bihar PGMAC AYUSH exact source route',()=>{
 it('shows all 93 default Round 2 records, separate exact filters and source citations',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published PGMAC AYUSH historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(93);
  expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('4512');
  expect(within(list).getAllByRole('link')[0]).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/PGAAC26_OCR_R2.pdf#page=1');
  expect(within(list).getAllByRole('link')[92]).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/PGAAC26_OCR_R2.pdf#page=2');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('displays literal fractional ranks and course absence in stray report',async()=>{
  render(await Page({searchParams:Promise.resolve({round:'stray1'})}));
  expect(screen.queryByLabelText('Published course',{exact:true})).not.toBeInTheDocument();
  const list=screen.getByRole('list',{name:'Published PGMAC AYUSH historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(4);
  expect(within(list).getAllByText('5234.5')).toHaveLength(2);
  expect(within(list).getAllByText(/Course not published/)).toHaveLength(4);
  expect(within(list).getAllByRole('link')[0]).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/PGAAC26_OCR_R4.pdf#page=1');
 });
 it('withholds unsupported R1 and inferred stray course scopes',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({round:'round1'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('unrecognised or repeated');a.unmount();
  render(await Page({searchParams:Promise.resolve({round:'stray1',course:'AYURVEDA'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('unrecognised or repeated');
  expect(screen.queryByRole('list',{name:'Published PGMAC AYUSH historical records'})).not.toBeInTheDocument();
 });
});
