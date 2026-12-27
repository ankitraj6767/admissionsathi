// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/bihar-ugmac-ayush-historical-ranks/page';
describe('Bihar UGMAC AYUSH exact source route',()=>{
 it('shows the full default 57-row report and original rank fields without a rank box',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published UGMAC AYUSH historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(57);
  expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('4,14,381');
  expect(within(list).getAllByRole('link')[0]).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/UGAAC26_OCR_R1.pdf#page=1');
  expect(within(list).getAllByRole('link')[56]).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/UGAAC26_OCR_R1.pdf#page=2');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('keeps later round seat labels distinct with exact filter and direct official citation',async()=>{
  render(await Page({searchParams:Promise.resolve({round:'stray3'})}));
  const select=screen.getByLabelText('Published seat type');
  expect(within(select).queryByRole('option',{name:'OPEN'})).not.toBeInTheDocument();
  expect(within(select).getByRole('option',{name:'OPEN SEAT'})).toBeInTheDocument();
  const list=screen.getByRole('list',{name:'Published UGMAC AYUSH historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(7);
  expect(within(list).getAllByRole('link')[0]).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/UGAAC26_OCR_R6.pdf#page=1');
 });
 it('rejects renamed seat scope and displays no misleading results',async()=>{
  render(await Page({searchParams:Promise.resolve({round:'stray3',seatType:'OPEN'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('unrecognised or repeated');
  expect(screen.queryByRole('list',{name:'Published UGMAC AYUSH historical records'})).not.toBeInTheDocument();
 });
});
