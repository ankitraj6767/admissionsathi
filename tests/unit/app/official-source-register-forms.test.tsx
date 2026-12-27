// @vitest-environment jsdom
import type {ComponentProps} from 'react';
import {fireEvent,render,screen,within} from '@testing-library/react';
import {describe,expect,it,vi} from 'vitest';
import TechnicalPage from '@/app/(public)/official-technical-course-nomenclature/page';
import NmcPage from '@/app/(public)/official-medical-pg-programmes/page';
import {parseTechnicalFilters,searchTechnicalNomenclature,AICTE_NOMENCLATURE_ROUTE} from '@/lib/official-aicte-technical-nomenclature';
import {parseNmcPgFilters,searchNmcPgMatrix,NMC_PG_ROUTE} from '@/lib/nmc-pg-programme-matrix';
vi.mock('next/form',()=>({default:({prefetch,...props}:ComponentProps<'form'>&{prefetch?:boolean|null})=><form {...props} data-next-prefetch={String(prefetch)}/>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/lib/seo/json-ld',()=>({JsonLd:()=>null,buildBreadcrumbJsonLd:()=>({})}));
const form=()=>screen.getByRole('search') as HTMLFormElement;
const values=()=>Object.fromEntries(new FormData(form()));
function assertForm(route:string){expect(form()).toHaveAttribute('action',route);expect(form().method).toBe('get');expect(form()).toHaveAttribute('data-next-prefetch','false');expect(form().querySelector('[name=page]')).toBeNull();}
function expectResult(r:{first:number;last:number;total:number}){expect(screen.getByRole('status')).toHaveTextContent(`Showing ${r.first.toLocaleString('en-IN')}–${r.last.toLocaleString('en-IN')} of ${r.total.toLocaleString('en-IN')} matching`);}
describe('official source register progressive forms',()=>{
 it('technical exact filters, stale clear and Back restore including page reset',async()=>{
  const initial={q:'Civil',section:'11.3'},next={q:'Civil',section:'11.1',page:'2'},view=(p:Record<string,string>)=>TechnicalPage({searchParams:Promise.resolve(p)});
  const {rerender}=render(await view(initial));assertForm(AICTE_NOMENCLATURE_ROUTE);expect(values()).toEqual(initial);expectResult(searchTechnicalNomenclature(parseTechnicalFilters(initial)));
  const first=form();fireEvent.change(within(first).getByLabelText('Course title'),{target:{value:'unsaved'}});
  rerender(await view(next));expect(form()).not.toBe(first);expect(values()).toEqual({q:'Civil',section:'11.1'});expectResult(searchTechnicalNomenclature(parseTechnicalFilters(next)));
  rerender(await view({}));expect(values()).toEqual({q:'',section:''});expectResult(searchTechnicalNomenclature(parseTechnicalFilters({})));
  rerender(await view(initial));expect(values()).toEqual(initial);expectResult(searchTechnicalNomenclature(parseTechnicalFilters(initial)));
 });
 it('NMC exact hidden code, query, type and state remain canonical and clear together',async()=>{
  const initial={q:'general medicine',state:'Tamil Nadu',type:'Broad Speciality'},exact={code:'TN/008/P/4',q:'',state:'',type:''},view=(p:Record<string,string>)=>NmcPage({searchParams:Promise.resolve(p)});
  const {rerender}=render(await view(initial));assertForm(NMC_PG_ROUTE);expect(values()).toEqual(initial);expectResult(searchNmcPgMatrix(parseNmcPgFilters(initial)));
  const first=form();fireEvent.change(within(first).getByLabelText('Institution, source code or course title'),{target:{value:'unsaved'}});
  rerender(await view(exact));expect(form()).not.toBe(first);expect(values()).toEqual(exact);expectResult(searchNmcPgMatrix(parseNmcPgFilters(exact)));
  rerender(await view({}));expect(values()).toEqual({q:'',state:'',type:''});expectResult(searchNmcPgMatrix(parseNmcPgFilters({})));
  rerender(await view(exact));expect(values()).toEqual(exact);expectResult(searchNmcPgMatrix(parseNmcPgFilters(exact)));
  rerender(await view({...exact,code:'bad-code'}));expect(values()).toEqual({q:'',state:'',type:''});
 });
});
