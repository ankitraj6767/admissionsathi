// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/nift-2023-historical-cmr/page';
describe('NIFT 2023 archive source page',()=>{
 it('exact bounded source rows with unspecified round and separate rank scopes',async()=>{
  const {container}=render(await Page({searchParams:Promise.resolve({course:'Accessory Design',page:'1'})}));expect(screen.getAllByRole('article')).toHaveLength(24);expect(screen.getByText('Bangalore - (NRI Sponsored Seat)')).toBeInTheDocument();expect(screen.getByText(/does not identify a counselling round/)).toBeInTheDocument();expect(screen.getByRole('link',{name:/Official 2023 CMR archive PDF/})).toHaveAttribute('href',expect.stringContaining('2023.pdf'));expect(container.querySelector('form,input')).toBeNull();
 });
 it('small exact course and invalid course abstention',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({course:'Master of Fashion Technology',page:'1'})}));expect(screen.getAllByRole('article')).toHaveLength(6);unmount();render(await Page({searchParams:Promise.resolve({course:'B.Des',page:'1'})}));expect(screen.getByText(/Invalid or ambiguous public archive scope/)).toBeInTheDocument();expect(screen.queryAllByRole('article')).toHaveLength(0);
 });
});
