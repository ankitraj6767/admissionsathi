// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
const change=vi.hoisted(()=>vi.fn());vi.mock('@/actions/admin/evidence-response.actions',()=>({changeEvidenceResponseAction:change}));
import {EvidenceResponseEditor} from '@/components/admin/evidence-response-editor';
const selection={collegeSlug:'college',programmeId:null,topic:'fees'} as const;
const initial={revision:0,draft:null,published:null};
const source={kind:'source_link',sourceUrl:'https://iitm.ac.in/fees.pdf',reviewedOn:'2026-12-26'} as const;
describe('private draft and separate publication UI',()=>{
 it('stages URL/date without automatic publish, publishes only on separate explicit button',async()=>{
  change.mockResolvedValueOnce({ok:true,data:{revision:1,draft:source,published:null}}).mockResolvedValueOnce({ok:true,data:{revision:2,draft:source,published:source}});
  render(<EvidenceResponseEditor selection={selection} initial={initial} canPublish/>);
  expect(screen.getByRole('button',{name:'Publish saved draft'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Official institutional HTTPS source URL'),{target:{value:source.sourceUrl}});
  fireEvent.change(screen.getByLabelText('Date you reviewed the source (India)'),{target:{value:source.reviewedOn}});
  fireEvent.click(screen.getByRole('button',{name:'Stage private draft'}));
  await waitFor(()=>expect(change).toHaveBeenCalledWith({operation:'stage',selection,expectedRevision:0,response:source}));
  expect(change).toHaveBeenCalledTimes(1);
  await waitFor(()=>expect(screen.getByRole('button',{name:'Publish saved draft'})).not.toBeDisabled());
  fireEvent.click(screen.getByRole('button',{name:'Publish saved draft'}));await waitFor(()=>expect(change).toHaveBeenLastCalledWith({operation:'publish',selection,expectedRevision:1}));
 });
 it('does not render publish/canonical update capability to editor without permission',()=>{
  render(<EvidenceResponseEditor selection={selection} initial={{revision:1,draft:source,published:null}} canPublish={false}/>);
  expect(screen.queryByRole('button',{name:'Publish saved draft'})).not.toBeInTheDocument();expect(screen.queryByRole('button',{name:'Withdraw published response'})).not.toBeInTheDocument();
 });
});
