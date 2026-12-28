// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/ipu-mbbs-historical-ranks/page';
describe('GGSIPU MBBS exact ORCR route',()=>{
 it('shows the complete default two Home State Open records and separate PDF evidence',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published GGSIPU MBBS historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(2);
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('Dr. BSA Hospital'))!;
  expect(within(row).getByText('186')).toBeInTheDocument();
  expect(within(row).getByText('4,096')).toBeInTheDocument();
  expect(within(row).getByRole('link',{name:'Official PDF ↗'})).toHaveAttribute('href',expect.stringMatching(/20260827300118955\.pdf#page=1$/));
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('preserves original reversed defence PDF min/max annotation separately from sorted ORCR endpoints',async()=>{
  render(await Page({searchParams:Promise.resolve({round:'1',quota:'Home State',category:'Open Defence'})}));
  const list=screen.getByRole('list',{name:'Published GGSIPU MBBS historical records'});
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('Dr. BSA Hospital'))!;
  expect(within(row).getByText('1,93,792')).toBeInTheDocument();
  expect(within(row).getByText('7,96,023')).toBeInTheDocument();
  expect(within(row).getByText('Min Rank - 796023(II) Max Rank - 193792(IV)')).toBeInTheDocument();
  expect(within(row).getByText(/PDF min\/max order differs/)).toBeInTheDocument();
 });
 it('round4 only ORCR and rejects fabricated stray-round alias',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({round:'4'})}));
  expect(screen.getByText(/Only the public ORCR report is included/)).toBeInTheDocument();
  expect(within(screen.getByRole('list',{name:'Published GGSIPU MBBS historical records'})).queryByRole('link',{name:'Official PDF ↗'})).not.toBeInTheDocument();a.unmount();
  render(await Page({searchParams:Promise.resolve({round:'stray'})}));expect(screen.getByRole('alert')).toHaveTextContent('unsupported or repeated');
 });
});
