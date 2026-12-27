// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/bihar-pgmac-historical-ranks/page';
describe('Bihar PGMAC Round 1 source-only postgraduate route',()=>{
 it('shows all 14 default exact degree records, literal rank label and direct source',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published Bihar PGMAC Round 1 historical NEET rank records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(14);
  const row=within(list).getAllByRole('listitem').find(el=>el.textContent?.includes('D.M.C.LAHERIASARAI'))!;
  expect(within(row).getByText('3,185')).toBeInTheDocument();expect(within(row).getByText('3,708')).toBeInTheDocument();
  expect(within(row).getByText('NEET opening rank')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/PGMAC26_OCR_R1.pdf#page=2');
  expect(screen.getByText(/do not relabel them as All India Rank/i)).toBeInTheDocument();expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('keeps DNB DEGREE and exact BC open-seat General Medicine separate',async()=>{
  render(await Page({searchParams:Promise.resolve({courseType:'DNB DEGREE',branch:'General Medicine',courseCode:'BC',seatType:'OPEN SEAT'})}));
  const list=screen.getByRole('list',{name:'Published Bihar PGMAC Round 1 historical NEET rank records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(1);
  expect(within(list).getByText('A.N.M.M.C. GAYA')).toBeInTheDocument();expect(within(list).getAllByText('74,201')).toHaveLength(2);
 });
 it('rejects inferred aliases and repeated scope values, leaves unsupported valid scope empty',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({courseCode:'MUSLIM MINORITY'})}));expect(screen.getByRole('alert')).toHaveTextContent(/unrecognised or repeated/i);a.unmount();
  const b=render(await Page({searchParams:Promise.resolve({branch:['General Medicine','General Surgery']})}));expect(screen.getByRole('alert')).toBeInTheDocument();b.unmount();
  render(await Page({searchParams:Promise.resolve({courseType:'DIPLOMA REMOTE',branch:'General Medicine',courseCode:'UR',seatType:'OPEN SEAT'})}));
  expect(screen.getByRole('status')).toHaveTextContent('No published record');expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
});
