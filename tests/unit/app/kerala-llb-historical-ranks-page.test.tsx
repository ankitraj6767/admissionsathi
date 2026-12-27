// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/kerala-llb-historical-ranks/page';
describe('CEE Kerala historical LL.B. source page',()=>{
 it('exact three-year source and blank college preserved',async()=>{
  const {container}=render(await Page({searchParams:Promise.resolve({})}));expect(screen.getAllByRole('article')).toHaveLength(24);expect(screen.getByText('College name blank in source')).toBeInTheDocument();expect(screen.getByText(/No cross-phase change asserted/)).toBeInTheDocument();expect(screen.getByRole('link',{name:/Open exact official PDF/})).toHaveAttribute('href','https://cee.kerala.gov.in/llb32026/list/p2_lrank_final.pdf');expect(container.querySelector('form,input')).toBeNull();
 });
 it('provisional five-year source and blank programme shown only in its printed scope',async()=>{
  render(await Page({searchParams:Promise.resolve({source:'5-1',page:'3'})}));expect(screen.getAllByRole('article')).toHaveLength(14);expect(screen.getByText('Programme heading blank in source')).toBeInTheDocument();expect(screen.getByText(/Printed First Phase Allotment \(Provisional\)/)).toBeInTheDocument();
 });
 it('unsupported query shows no rows',async()=>{
  render(await Page({searchParams:Promise.resolve({source:'3-1',page:'2'})}));expect(screen.queryAllByRole('article')).toHaveLength(0);expect(screen.getByText(/Invalid or ambiguous public source scope/)).toBeInTheDocument();
 });
});
