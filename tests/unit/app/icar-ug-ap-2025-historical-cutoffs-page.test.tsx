// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/icar-ug-ap-2025-historical-cutoffs/page';
describe('ICAR historical archive public page',()=>{
 it('bounded precise cohort with source link and no personal input',async()=>{
  const {container}=render(await Page({searchParams:Promise.resolve({})}));expect(screen.getAllByRole('article')).toHaveLength(24);expect(screen.getByText(/not nationwide coverage/)).toBeInTheDocument();expect(screen.getByText(/no equivalence to national CUET AIR/)).toBeInTheDocument();expect(screen.getByRole('link',{name:/Official ICAR 2025 cutoff PDF/})).toHaveAttribute('href','https://icarcounseling.com/Images/ICAR-UG-Counseling-CUT-OFF-2025.pdf?a=2');expect(screen.getAllByText('477.1761013')).toHaveLength(2);expect(container.querySelector('form,input')).toBeNull();
 });
 it('literal programme filter and invalid scope withheld',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({course:'B.Sc. (Hons.) Nutural Farming',page:'1'})}));expect(screen.getAllByRole('article')).toHaveLength(1);unmount();render(await Page({searchParams:Promise.resolve({course:'B.Sc. (Hons.) Natural Farming',page:'1'})}));expect(screen.queryAllByRole('article')).toHaveLength(0);expect(screen.getByText(/Invalid or ambiguous public source scope/)).toBeInTheDocument();
 });
});
