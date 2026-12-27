// @vitest-environment jsdom
import {fireEvent,render,screen,within} from '@testing-library/react';
import {beforeEach,describe,expect,it,vi} from 'vitest';
import {DirectoryQueryScope} from '@/components/shared/directory-query-scope';
import {FilterPanel,type FilterGroup} from '@/components/shared/filter-panel';
import {SortSelect} from '@/components/shared/sort-select';
const mocks=vi.hoisted(()=>({query:'q=engineering&page=3&year=2027',push:vi.fn()}));
vi.mock('next/navigation',()=>({useSearchParams:()=>new URLSearchParams(mocks.query),useRouter:()=>({push:mocks.push})}));
const groups:FilterGroup[]=[{key:'ownership',label:'Ownership',type:'checkbox',options:[{label:'Government',value:'government'}]}];
const sorts=[{value:'relevance',label:'Recommended'},{value:'name-asc',label:'Name'}];
function Controls({basePath='/colleges'}:{basePath?:string}){return <><FilterPanel groups={groups} basePath={basePath}/><SortSelect options={sorts} basePath={basePath} defaultValue="relevance"/></>}
describe('page-local directory query scope',()=>{
 beforeEach(()=>{mocks.query='q=engineering&page=3&year=2027';mocks.push.mockReset()});
 it('keeps unrelated URL keys and clears page on filter and sort navigation',()=>{
  const {rerender}=render(<DirectoryQueryScope basePath="/colleges"><Controls/></DirectoryQueryScope>);
  fireEvent.click(screen.getByRole('checkbox',{name:'Government'}));expect(mocks.push).toHaveBeenLastCalledWith('/colleges?q=engineering&year=2027&ownership=government',{scroll:false});
  mocks.query='q=engineering&year=2027&ownership=government';rerender(<DirectoryQueryScope basePath="/colleges"><Controls/></DirectoryQueryScope>);
  fireEvent.change(screen.getByRole('combobox',{name:'Sort results'}),{target:{value:'name-asc'}});expect(mocks.push).toHaveBeenLastCalledWith('/colleges?q=engineering&year=2027&ownership=government&sort=name-asc',{scroll:false});
  mocks.query='q=engineering&year=2027';rerender(<DirectoryQueryScope basePath="/colleges"><Controls/></DirectoryQueryScope>);expect(screen.getByRole('checkbox',{name:'Government'})).not.toBeChecked();expect(screen.getByRole('combobox',{name:'Sort results'})).toHaveValue('relevance');
 });
 it('discards a mobile draft and leaves unrelated scopes using their own local behavior',()=>{
  render(<DirectoryQueryScope basePath="/courses"><Controls/></DirectoryQueryScope>);fireEvent.click(screen.getByRole('button',{name:'Filters'}));const sheet=within(screen.getByRole('dialog'));fireEvent.click(sheet.getByRole('checkbox',{name:'Government'}));fireEvent.click(sheet.getByRole('button',{name:'Close filters'}));expect(mocks.push).not.toHaveBeenCalled();fireEvent.change(screen.getByRole('combobox',{name:'Sort results'}),{target:{value:'name-asc'}});expect(mocks.push).toHaveBeenCalledExactlyOnceWith('/colleges?q=engineering&year=2027&sort=name-asc',{scroll:false});
 });
});
