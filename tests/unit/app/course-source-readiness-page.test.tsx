import {renderToStaticMarkup} from 'react-dom/server';
import type {ReactElement} from 'react';
import {describe,it,expect,vi,beforeEach} from 'vitest';
const m=vi.hoisted(()=>({require:vi.fn(),list:vi.fn(),counts:vi.fn(),redirect:vi.fn((v:string)=>{throw new Error(v);}),summary:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:m.require}));
vi.mock('next/navigation',()=>({redirect:m.redirect,notFound:()=>{throw Error('notFound');}}));
vi.mock('@/services/admin/crud.service',()=>({listResourceDocs:m.list,countByStatus:m.counts}));
vi.mock('@/components/admin/data-table',()=>({DataTable:()=>null}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
vi.mock('@/lib/admin/course-source-readiness-summary',async()=>{const actual=await vi.importActual<typeof import('@/lib/admin/course-source-readiness-summary')>('@/lib/admin/course-source-readiness-summary');m.summary.mockImplementation(actual.getCourseSourceReadinessSummary);return {...actual,getCourseSourceReadinessSummary:m.summary};});
import Page from '@/app/admin/courses/source-readiness/page';
import ResourceList from '@/app/admin/[resource]/page';
const actor={roles:['content_manager'],permissions:['course.read','course.manage']};
describe('offline course readiness admin page',()=>{
 beforeEach(()=>{m.require.mockResolvedValue(actor);});
 it('requires staff/read via guard and course.manage before even packaged report read',async()=>{
  m.require.mockResolvedValueOnce({...actor,permissions:['course.read']});
  await expect(Page()).rejects.toThrow('/403');
  expect(m.require).toHaveBeenCalledWith('course.read');
  expect(m.summary).not.toHaveBeenCalled();
  expect(m.list).not.toHaveBeenCalled();
  expect(m.counts).not.toHaveBeenCalled();
 });
 it('renders three distinct source scopes and exact blockers, no live queries or mutation controls',async()=>{
  const html=renderToStaticMarkup(await Page());
  for(const text of ['1,273','1,174','54 2026 Gazette rows','40 historical Gazette serials','45 printed edition rows','49 AICTE Post Diploma','1 historical Post PhD','Category reference','Actual duration in months','Canonical identity and slug','Not a count of live courses','No live Course or CourseCategory records are queried here'])expect(html).toContain(text);
  expect(html).not.toContain('--apply');expect(html).not.toContain('<form');expect(html).not.toContain('<button');
  expect(m.list).not.toHaveBeenCalled();expect(m.counts).not.toHaveBeenCalled();
 });
 it('packaged report unavailable shows no inferred counts',async()=>{
  m.summary.mockReturnValueOnce(null);
  const html=renderToStaticMarkup(await Page());
  expect(html).toContain('Exact reviewed report unavailable. No readiness counts inferred.');
  expect(html).not.toContain('1,273');expect(html).not.toContain('1,174');expect(html).not.toContain('54 2026 Gazette rows');
 });
 it('static generic list link restricted to courses with manage permission',async()=>{
  const actions=async(resource:string)=>{const tree=await ResourceList({params:Promise.resolve({resource}),searchParams:Promise.resolve({})});return renderToStaticMarkup((tree.props.children[0] as ReactElement<{actions:ReactElement}>).props.actions);};
  expect(await actions('courses')).toContain('/admin/courses/source-readiness');
  m.require.mockResolvedValueOnce({...actor,permissions:['course.read']});
  expect(await actions('courses')).not.toContain('/admin/courses/source-readiness');
  m.require.mockResolvedValueOnce({...actor,permissions:['college.read','course.manage']});
  expect(await actions('colleges')).not.toContain('/admin/courses/source-readiness');
  expect(m.list).not.toHaveBeenCalled();expect(m.counts).not.toHaveBeenCalled();
 });
});
