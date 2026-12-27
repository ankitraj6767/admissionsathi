// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/nata-qualification-evidence/page';
describe('NATA historical evidence page',()=>{
 it('separates 2025 minima, latest 2026 raw-only phase and no 2026 verdict',()=>{
  render(<Page/>);expect(screen.getByText(/no minimum raw score is prescribed/)).toBeInTheDocument();expect(screen.getByText(/do not extrapolate a nonzero-percentile condition to Phase 2/)).toBeInTheDocument();expect(screen.getByText(/No 2026 personal threshold calculator/)).toBeInTheDocument();expect(screen.getByRole('link',{name:/Official version control/})).toHaveAttribute('href',expect.stringContaining('lid=1506'));expect(screen.getByText('1st & 2nd Attempt (Phase-I)')).toBeInTheDocument();expect(screen.getAllByRole('textbox')).toHaveLength(2);
 });
 it('local same-attempt scope and all three minima without private submission',()=>{
  const f=vi.spyOn(globalThis,'fetch'),s=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(<Page/>);const url=window.location.href,a=screen.getByLabelText('Part A marks (out of 80)'),b=screen.getByLabelText('Part B marks (out of 120)'),confirm=screen.getByRole('checkbox',{name:/Confirm both values are official raw section marks/});
   fireEvent.change(a,{target:{value:'20'}});expect(confirm).toBeDisabled();fireEvent.change(b,{target:{value:'50'}});expect(screen.getByRole('status')).toHaveTextContent('No numerical comparison');fireEvent.click(confirm);expect(screen.getByRole('status')).toHaveTextContent('All three 2025 numerical minima are met');
   fireEvent.change(b,{target:{value:'49.999999'}});expect(confirm).not.toBeChecked();fireEvent.click(confirm);expect(screen.getByRole('status')).toHaveTextContent('Aggregate minimum 70: not met');
   fireEvent.change(a,{target:{value:'80.000001'}});expect(confirm).toBeDisabled();expect(screen.getByRole('status')).toHaveTextContent('No numerical comparison');
   fireEvent.keyDown(a,{key:'Enter',code:'Enter'});expect(container.querySelector('form,input[name]')).toBeNull();expect(window.location.href).toBe(url);expect(f).not.toHaveBeenCalled();expect(s).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Clear local inputs'}));expect(a).toHaveValue('');expect(b).toHaveValue('');
  }finally{f.mockRestore();s.mockRestore();}
 });
});
