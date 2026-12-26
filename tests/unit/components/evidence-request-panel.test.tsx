// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
const m=vi.hoisted(()=>({save:vi.fn()}));vi.mock('@/actions/evidence-requests.actions',()=>({saveEvidenceRequestAction:m.save}));
import {EvidenceRequestPanel} from '@/components/dashboard/evidence-request-panel';
const savedId='a'.repeat(24),programmeId='b'.repeat(24),option={id:programmeId,name:'Reviewed programme',sourceUrl:'https://www.iitm.ac.in/',href:'/colleges/college/courses#programme-'+programmeId};
describe('structured evidence request UI',()=>{
 it('requires explicit request, no free text, shows exact programme source and avoids duplicate request',async()=>{
  m.save.mockResolvedValueOnce({ok:true,data:{revision:1,entries:[{scope:'programme',programmeId,programmeName:'Reviewed programme',topic:'cutoff'}]}});
  render(<EvidenceRequestPanel savedId={savedId} initial={{revision:0,entries:[]}} available options={[option]}/>);
  expect(m.save).not.toHaveBeenCalled();expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Public evidence scope'),{target:{value:programmeId}});
  expect(screen.getByRole('link',{name:/Current official programme/})).toHaveAttribute('href',option.sourceUrl);
  fireEvent.change(screen.getByLabelText('Evidence topic'),{target:{value:'cutoff'}});
  fireEvent.click(screen.getByRole('button',{name:'Request review'}));
  await waitFor(()=>expect(m.save).toHaveBeenCalledWith({operation:'request',savedId,expectedRevision:0,selection:{scope:'programme',programmeId},topic:'cutoff'}));
  expect(await screen.findByText(/already requested this exact scope/)).toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Request review'})).toBeDisabled();
 });
 it('owner can remove previous request from unavailable college without offering new request',async()=>{
  m.save.mockResolvedValueOnce({ok:true,data:{revision:2,entries:[]}});
  render(<EvidenceRequestPanel savedId={savedId} initial={{revision:1,entries:[{scope:'college',programmeId:null,programmeName:null,topic:'fees'}]}} available={false}/>);
  expect(screen.queryByRole('button',{name:'Request review'})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Remove request'}));
  await waitFor(()=>expect(m.save).toHaveBeenCalledWith({operation:'remove',savedId,expectedRevision:1,selection:{scope:'college',programmeId:null},topic:'fees'}));
  await waitFor(()=>expect(screen.queryByText(/Requested for review/)).not.toBeInTheDocument());
 });
});
