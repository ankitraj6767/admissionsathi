// @vitest-environment jsdom
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
const m=vi.hoisted(()=>({save:vi.fn()}));
vi.mock('@/actions/application-progress.actions',()=>({saveApplicationProgressAction:m.save}));
import { ApplicationProgressPanel } from '@/components/dashboard/application-progress-panel';
const savedId='a'.repeat(24),programmeId='b'.repeat(24),option={id:programmeId,name:'Reviewed programme',sourceUrl:'https://iitm.ac.in/',href:'/colleges/college/courses#programme-'+programmeId};
describe('private progress UI',()=>{
 it('does not save automatically, explicitly records user-reported status/date with source and no PII input',async()=>{
  m.save.mockResolvedValueOnce({ok:true,data:{revision:1,entries:[{programmeId,programmeName:option.name,status:'applied',submittedOn:'2026-12-25',followUpOn:'2027-01-02'}]}});
  render(<ApplicationProgressPanel savedId={savedId} initial={{revision:0,entries:[]}} options={[option]}/>);
  expect(m.save).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Exact reviewed programme'),{target:{value:programmeId}});
  expect(screen.getByRole('link',{name:/Confirm official programme/})).toHaveAttribute('href',option.sourceUrl);
  fireEvent.change(screen.getByLabelText('Your reported stage'),{target:{value:'applied'}});
  fireEvent.change(screen.getByLabelText('Reported submission date (optional)'),{target:{value:'2026-12-25'}});
  fireEvent.change(screen.getByLabelText('Personal follow-up date (optional)'),{target:{value:'2027-01-02'}});
  fireEvent.click(screen.getByRole('button',{name:'Save private progress'}));
  await waitFor(()=>expect(m.save).toHaveBeenCalledWith({operation:'save',savedId,programmeId,expectedRevision:0,status:'applied',submittedOn:'2026-12-25',followUpOn:'2027-01-02'}));
  expect(await screen.findByText(/Reported submitted date: 2026-12-25/)).toBeInTheDocument();
 });
 it('permits removing retained private progress when the public programme is unavailable, but does not offer a false current link',async()=>{
  m.save.mockResolvedValueOnce({ok:true,data:{revision:3,entries:[]}});
  render(<ApplicationProgressPanel savedId={savedId} initial={{revision:2,entries:[{programmeId,programmeName:'Previous programme',status:'considering',submittedOn:'',followUpOn:''}]}} options={[]}/>);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Remove this programme progress'}));
  await waitFor(()=>expect(m.save).toHaveBeenCalledWith({operation:'remove',savedId,programmeId,expectedRevision:2}));
  await waitFor(()=>expect(screen.queryByText('Previous programme')).not.toBeInTheDocument());
 });
});
