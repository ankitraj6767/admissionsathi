// @vitest-environment jsdom
import {beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
const change=vi.hoisted(()=>vi.fn());vi.mock('@/actions/admin/evidence-response.actions',()=>({changeEvidenceResponseAction:change}));
import {EvidenceResponseEditor} from '@/components/admin/evidence-response-editor';
const selection={collegeSlug:'college',programmeId:null,topic:'fees'} as const;
const initial={revision:0,draft:null,published:null};
const source={kind:'source_link',sourceUrl:'https://iitm.ac.in/fees.pdf',reviewedOn:'2026-12-26'} as const;
beforeEach(()=>change.mockReset());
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
 it('does not publish a previous saved source while the visible form has unstaged URL/date/disposition changes',async()=>{
  render(<EvidenceResponseEditor selection={selection} initial={{revision:1,draft:source,published:source}} canPublish/>);
  const publish=screen.getByRole('button',{name:'Publish saved draft'});
  const url=screen.getByLabelText('Official institutional HTTPS source URL');
  expect(publish).not.toBeDisabled();
  fireEvent.change(url,{target:{value:'https://iitm.ac.in/new-fees.pdf'}});
  expect(publish).toBeDisabled();
  expect(screen.getByText(/form has unstaged edits/)).toBeInTheDocument();
  fireEvent.click(publish);expect(change).not.toHaveBeenCalled();
  expect(screen.getByRole('button',{name:'Withdraw published response'})).not.toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Discard unstaged edits'}));
  expect(url).toHaveValue(source.sourceUrl);expect(change).not.toHaveBeenCalled();expect(publish).not.toBeDisabled();
  fireEvent.change(screen.getByLabelText('Date you reviewed the source (India)'),{target:{value:'2026-12-27'}});
  expect(publish).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Discard unstaged edits'}));
  fireEvent.change(screen.getByLabelText('Review disposition'),{target:{value:'unresolved'}});
  expect(publish).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Discard unstaged edits'}));
  change.mockResolvedValueOnce({ok:true,data:{revision:2,draft:source,published:source}});
  fireEvent.click(publish);
  await waitFor(()=>expect(change).toHaveBeenCalledExactlyOnceWith({operation:'publish',selection,expectedRevision:1}));
 });
 it('staging changed form syncs exactly the returned reviewed source before separate publication',async()=>{
  const next={...source,sourceUrl:'https://iitm.ac.in/new-fees.pdf'};
  // Source canonicalization can return a different exact safe URL.
  const saved={...next,sourceUrl:'https://iitm.ac.in/admissions/fees.pdf'};
  change.mockResolvedValueOnce({ok:true,data:{revision:2,draft:saved,published:source}})
    .mockResolvedValueOnce({ok:true,data:{revision:3,draft:saved,published:saved}});
  render(<EvidenceResponseEditor selection={selection} initial={{revision:1,draft:source,published:source}} canPublish/>);
  fireEvent.change(screen.getByLabelText('Official institutional HTTPS source URL'),{target:{value:next.sourceUrl}});
  expect(screen.getByRole('button',{name:'Publish saved draft'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Stage private draft'}));
  await waitFor(()=>expect(change).toHaveBeenCalledExactlyOnceWith({operation:'stage',selection,expectedRevision:1,response:next}));
  await waitFor(()=>expect(screen.getByLabelText('Official institutional HTTPS source URL')).toHaveValue(saved.sourceUrl));
  expect(screen.queryByRole('button',{name:'Discard unstaged edits'})).not.toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Publish saved draft'})).not.toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Publish saved draft'}));
  await waitFor(()=>expect(change).toHaveBeenLastCalledWith({operation:'publish',selection,expectedRevision:2}));
 });
 it('compares effective unresolved draft without hidden URL and keeps withdrawal independent of unstaged edits',async()=>{
  const unresolved={kind:'unresolved',sourceUrl:null,reviewedOn:source.reviewedOn} as const;
  render(<EvidenceResponseEditor selection={selection} initial={{revision:4,draft:unresolved,published:source}} canPublish/>);
  fireEvent.change(screen.getByLabelText('Review disposition'),{target:{value:'source_link'}});
  fireEvent.change(screen.getByLabelText('Official institutional HTTPS source URL'),{target:{value:source.sourceUrl}});
  expect(screen.getByRole('button',{name:'Publish saved draft'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Review disposition'),{target:{value:'unresolved'}});
  expect(screen.getByRole('button',{name:'Publish saved draft'})).not.toBeDisabled();
  fireEvent.change(screen.getByLabelText('Date you reviewed the source (India)'),{target:{value:'2026-12-27'}});
  expect(screen.getByRole('button',{name:'Publish saved draft'})).toBeDisabled();
  change.mockResolvedValueOnce({ok:true,data:{revision:5,draft:unresolved,published:null}});
  fireEvent.click(screen.getByRole('button',{name:'Withdraw published response'}));
  await waitFor(()=>expect(change).toHaveBeenCalledExactlyOnceWith({operation:'withdraw',selection,expectedRevision:4}));
  expect(screen.getByLabelText('Date you reviewed the source (India)')).toHaveValue('2026-12-27');
  expect(screen.getByRole('button',{name:'Publish saved draft'})).toBeDisabled();
 });
});
