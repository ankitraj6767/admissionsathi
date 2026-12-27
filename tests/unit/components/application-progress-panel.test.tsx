// @vitest-environment jsdom
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {beforeEach,describe,it,expect,vi} from 'vitest';
const m=vi.hoisted(()=>({save:vi.fn()}));
vi.mock('@/actions/application-progress.actions',()=>({saveApplicationProgressAction:m.save}));
import { ApplicationProgressPanel } from '@/components/dashboard/application-progress-panel';
const savedId='a'.repeat(24),programmeId='b'.repeat(24),option={id:programmeId,name:'Reviewed programme',sourceUrl:'https://iitm.ac.in/',href:'/colleges/college/courses#programme-'+programmeId};
beforeEach(()=>m.save.mockReset());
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
  fireEvent.click(screen.getByRole('button',{name:'Remove this programme progress for Previous programme'}));
  expect(m.save).not.toHaveBeenCalled();
  expect(screen.getByRole('button',{name:'Keep saved progress'})).toHaveFocus();
  fireEvent.click(screen.getByRole('button',{name:'Keep saved progress'}));
  expect(m.save).not.toHaveBeenCalled();
  expect(screen.getByText('Previous programme')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Remove this programme progress for Previous programme'}));
  fireEvent.click(screen.getByRole('button',{name:'Confirm remove progress'}));
  await waitFor(()=>expect(m.save).toHaveBeenCalledWith({operation:'remove',savedId,programmeId,expectedRevision:2}));
  await waitFor(()=>expect(screen.queryByText('Previous programme')).not.toBeInTheDocument());
 });
});

describe('explicit draft and removal review',()=>{
 const secondId='c'.repeat(24),second={...option,id:secondId,name:'Second programme',href:'/colleges/college/courses#programme-'+secondId};
 const firstEntry={programmeId,programmeName:option.name,status:'applied' as const,submittedOn:'2026-12-25',followUpOn:'2027-01-02'};
 const secondEntry={programmeId:secondId,programmeName:second.name,status:'preparing' as const,submittedOn:'',followUpOn:''};

 it('keeps dates on cancel and switches to exact saved state only after explicit discard',()=>{
  render(<ApplicationProgressPanel savedId={savedId} initial={{revision:2,entries:[firstEntry,secondEntry]}} options={[option,second]}/>);
  fireEvent.click(screen.getByRole('button',{name:'Edit Reviewed programme'}));
  fireEvent.change(screen.getByLabelText('Personal follow-up date (optional)'),{target:{value:'2027-02-01'}});
  fireEvent.change(screen.getByLabelText('Exact reviewed programme'),{target:{value:secondId}});
  expect(screen.getByRole('button',{name:'Keep editing'})).toHaveFocus();
  expect(screen.getByLabelText('Exact reviewed programme')).toHaveValue(programmeId);
  expect(screen.getByRole('button',{name:'Save private progress'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Keep editing'}));
  expect(screen.getByLabelText('Personal follow-up date (optional)')).toHaveValue('2027-02-01');
  fireEvent.click(screen.getByRole('button',{name:'Edit Second programme'}));
  fireEvent.click(screen.getByRole('button',{name:'Discard draft and switch'}));
  expect(screen.getByLabelText('Exact reviewed programme')).toHaveValue(secondId);
  expect(screen.getByLabelText('Your reported stage')).toHaveValue('preparing');
  expect(screen.getByLabelText('Personal follow-up date (optional)')).toHaveValue('');
  expect(m.save).not.toHaveBeenCalled();
 });

 it('does not remove or discard a selected draft on cancel or failed CAS',async()=>{
  m.save.mockResolvedValueOnce({ok:false,error:'Progress changed elsewhere',code:'CONFLICT'});
  render(<ApplicationProgressPanel savedId={savedId} initial={{revision:2,entries:[firstEntry,secondEntry]}} options={[option,second]}/>);
  fireEvent.click(screen.getByRole('button',{name:'Edit Reviewed programme'}));
  fireEvent.change(screen.getByLabelText('Personal follow-up date (optional)'),{target:{value:'2027-02-01'}});
  const remove=screen.getByRole('button',{name:'Remove this programme progress for Reviewed programme'});
  fireEvent.click(remove);
  expect(screen.getByText(/unsaved draft for this programme will also be discarded/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Keep saved progress'}));
  expect(m.save).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Personal follow-up date (optional)')).toHaveValue('2027-02-01');
  fireEvent.click(remove);
  fireEvent.click(screen.getByRole('button',{name:'Confirm remove progress'}));
  await waitFor(()=>expect(m.save).toHaveBeenCalledWith({operation:'remove',savedId,programmeId,expectedRevision:2}));
  expect(await screen.findByText('Progress changed elsewhere')).toBeInTheDocument();
  expect(screen.getByLabelText('Personal follow-up date (optional)')).toHaveValue('2027-02-01');
  expect(screen.getByRole('button',{name:'Save private progress'})).toBeDisabled();
  expect(screen.getByRole('button',{name:'Remove this programme progress for Reviewed programme'})).toBeDisabled();
 });
});
