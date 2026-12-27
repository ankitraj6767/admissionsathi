// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/bihar-ugmac-stray-historical-ranks/page';
describe('Bihar UGMAC late-round exact source route',()=>{
 it('shows 38 default MBBS source rows without mixing other courses',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published UGMAC late-round historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(38);
  expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('8,42,992');
  expect(within(list).getAllByRole('link')[0]).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/UGMAC26_OCR_R4.pdf#page=1');
  expect(within(list).queryByText(/B\.V\.Sc/)).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('separately exposes the literal fisheries course, no mixed MBBS ranking',async()=>{
  render(await Page({searchParams:Promise.resolve({round:'special2',course:'B.F.Sc.'})}));
  const list=screen.getByRole('list',{name:'Published UGMAC late-round historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(6);
  expect(within(list).queryByText(/M\.B\.B\.S/)).not.toBeInTheDocument();
  expect(within(list).getAllByRole('link')[0]).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/UGMAC26_OCR_R6.pdf#page=1');
 });
 it('rejects unsupported course on the special round II instead of silently substituting MBBS',async()=>{
  render(await Page({searchParams:Promise.resolve({round:'special2',course:'B.D.S.'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('unsupported or repeated');
  expect(screen.queryByRole('list',{name:'Published UGMAC late-round historical records'})).not.toBeInTheDocument();
 });
});
