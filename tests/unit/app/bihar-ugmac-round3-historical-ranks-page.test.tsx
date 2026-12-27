// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/bihar-ugmac-round3-historical-ranks/page';
describe('Bihar UGMAC Round 3 historical reference page',()=>{
 it('shows exact literal NEET ranks, source links, no rank input or AIR conversion',async()=>{
  render(await Page({searchParams:Promise.resolve({course:'M.B.B.S.',seatType:'General',category:'BC'})}));
  expect(screen.getByText(/no personal AIR comparison or cross-round rank subtraction/i)).toBeInTheDocument();
  const list=screen.getByRole('list',{name:'Published Bihar UGMAC Round 3 NEET rank records'});
  const row=within(list).getAllByRole('listitem').find(el=>el.textContent?.includes('A.N.M.M.C. GAYA'))!;
  expect(row).toBeDefined();
  expect(within(row).getByText('15,020')).toBeInTheDocument();
  expect(within(row).getByText('18,591')).toBeInTheDocument();
  expect(within(row).getByText('NEET opening rank')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/UGMAC26_OCR_R3.pdf#page=1');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('paginates full 25-record default scope as 24+1 without mixing any round or category',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published Bihar UGMAC Round 3 NEET rank records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(24);
  expect(screen.getByRole('link',{name:/Next/})).toHaveAttribute('href','/bihar-ugmac-round3-historical-ranks?course=M.B.B.S.&seatType=General&category=UR&page=2');a.unmount();
  render(await Page({searchParams:Promise.resolve({page:'2'})}));
  expect(within(screen.getByRole('list',{name:'Published Bihar UGMAC Round 3 NEET rank records'})).getAllByRole('listitem')).toHaveLength(1);
  expect(screen.getByRole('link',{name:/Previous/})).toHaveAttribute('href','/bihar-ugmac-round3-historical-ranks?course=M.B.B.S.&seatType=General&category=UR&page=1');
 });
 it('abstains at Round 1 labels or repeated category input',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({category:'MUSLIM-MINORITY'})}));
  expect(screen.getByRole('alert')).toHaveTextContent(/unrecognised or repeated/i);expect(screen.queryByRole('list',{name:'Published Bihar UGMAC Round 3 NEET rank records'})).not.toBeInTheDocument();a.unmount();
  render(await Page({searchParams:Promise.resolve({category:['MM','SM']})}));expect(screen.getByRole('alert')).toBeInTheDocument();
 });
});
