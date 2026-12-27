// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/bihar-pgdac-historical-ranks/page';
describe('Bihar PGDAC exact source route',()=>{
 it('shows the full default 14-row source with official evidence and no rank box',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published PGDAC historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(14);
  expect(within(list).getByText('4,177')).toBeInTheDocument();
  expect(within(list).getAllByRole('link')[0]).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/PGDAC26_OCR_R1.pdf#page=1');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('separates round 3 with no seat column or inferred seat type',async()=>{
  render(await Page({searchParams:Promise.resolve({round:'round3'})}));
  expect(screen.queryByLabelText('Published seat type')).not.toBeInTheDocument();
  const list=screen.getByRole('list',{name:'Published PGDAC historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(13);
  expect(within(list).getAllByText(/Seat type not published/)).toHaveLength(13);
  expect(within(list).getAllByRole('link')[0]).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/PGDAC26_OCR_R3.pdf#page=1');
 });
 it('rejects an invented later-round seat type and keeps the list absent',async()=>{
  render(await Page({searchParams:Promise.resolve({round:'stray',seatType:'OPEN'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('unrecognised or repeated');
  expect(screen.queryByRole('list',{name:'Published PGDAC historical records'})).not.toBeInTheDocument();
 });
});
