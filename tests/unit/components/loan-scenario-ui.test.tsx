// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({save:vi.fn(), canSave:vi.fn()}));
vi.mock('@/actions/finance.actions',()=>({canSaveLoanCalculationAction:mocks.canSave,calculateLoanAction:mocks.save}));
import { LoanCalculator } from '@/components/finance/loan-calculator';
import { EligibilityChecker } from '@/components/finance/eligibility-checker';
beforeEach(()=>mocks.canSave.mockResolvedValue(true));
afterEach(()=>{cleanup();vi.resetAllMocks();vi.unstubAllGlobals();});
it('keeps blank required fields invalid and computes explicit zero rate, fee, moratorium',()=>{
    render(<LoanCalculator defaultAmount={12000} defaultRate={0}/>);
    const rate=screen.getByLabelText(/Assumed fixed annual interest rate/);
    fireEvent.change(rate,{target:{value:''}});
    expect(screen.getByText(/Blank required fields are not treated as zero/)).toBeInTheDocument();
    expect(screen.getByRole('button',{name:'Save this calculation'})).toBeDisabled();
    expect(screen.queryByRole('heading',{name:'Modelled EMI'})).not.toBeInTheDocument();
    fireEvent.change(rate,{target:{value:'0'}});
    fireEvent.change(screen.getByLabelText('Repayment period (months)'),{target:{value:'12'}});
    fireEvent.change(screen.getByLabelText('Assumed moratorium (months)'),{target:{value:'0'}});
    fireEvent.change(screen.getByLabelText('Assumed processing fee (%)'),{target:{value:'0'}});
    expect(screen.getByText('₹1,000',{selector:'p'})).toBeInTheDocument();
    expect(screen.getByRole('button',{name:'Save this calculation'})).toBeEnabled();
    fireEvent.click(screen.getByRole('button',{name:'Show amortisation schedule'}));
    const scroller=screen.getByRole('region',{name:'Scrollable monthly repayment schedule'});
    expect(scroller).toHaveAttribute('tabindex','0');
    expect(screen.getByRole('table',{name:'Monthly amortisation schedule in Indian rupees'})).toBeInTheDocument();
    expect(mocks.save).not.toHaveBeenCalled();
});
it('never associates a completed save with modified assumptions or an analytics ID',async()=>{
    let resolve!:(value:unknown)=>void;
    mocks.save.mockReturnValueOnce(new Promise(done=>{resolve=done;}));
    render(<LoanCalculator/>);
    fireEvent.change(screen.getByLabelText(/Total course fee/),{target:{value:''}});
    fireEvent.click(screen.getByRole('button',{name:'Save this calculation'}));
    await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith({courseFee:undefined,loanAmount:500000,interestRate:10.5,tenureMonths:84,moratoriumMonths:12,processingFeePercent:1}));
    fireEvent.change(screen.getByLabelText(/Hypothetical loan amount/),{target:{value:'700000'}});
    expect(screen.getByText(/Saving the earlier assumptions/)).toBeInTheDocument();
    await act(async()=>resolve({ok:true,data:{calculationId:'saved'}}));
    expect(screen.getByText(/Earlier assumptions were saved. Current edits are not saved/)).toBeInTheDocument();
    expect(screen.getByRole('button',{name:'Save this calculation'})).toBeEnabled();
});
it('PDF is an explicit server request; failed download leaves local model and CSV available',async()=>{
    const fetch=vi.fn().mockResolvedValue({ok:false,status:429});
    vi.stubGlobal('fetch',fetch);
    render(<LoanCalculator/>);
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Download summary (PDF)'}));
    await screen.findByText(/PDF could not be generated/);
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('amount=500000'),{cache:'no-store',referrerPolicy:'no-referrer'});
    expect(screen.getByRole('button',{name:'Schedule (CSV)'})).toBeEnabled();
    expect(screen.getByRole('heading',{name:'Modelled EMI'})).toBeInTheDocument();
});
it('local budget tool exposes field-specific validation rather than an unlabelled generic error',async()=>{
    render(<EligibilityChecker />);
    const rate=screen.getByLabelText(/Assumed fixed annual interest rate/);
    fireEvent.change(rate,{target:{value:''}});
    fireEvent.click(screen.getByRole('button',{name:'Model repayment budget'}));
    await waitFor(()=>expect(rate).toHaveFocus());
    expect(rate).toHaveAttribute('aria-describedby','el-rate-error');
    expect(screen.getByText('Enter an annual rate from 0 to 30%.')).toBeInTheDocument();
    fireEvent.change(rate,{target:{value:'0'}});
    fireEvent.click(screen.getByRole('button',{name:'Model repayment budget'}));
    await screen.findByRole('heading',{name:'Hypothetical repayment scenario'});
    expect(mocks.save).not.toHaveBeenCalled();
});

it('guest save preflight sends no financial assumptions and offers sign-in/local CSV instead of fake saved status',async()=>{
    mocks.canSave.mockResolvedValueOnce(false);
    render(<LoanCalculator/>);
    fireEvent.click(screen.getByRole('button',{name:'Save this calculation'}));
    expect(await screen.findByText(/No assumptions were sent for saving/)).toBeInTheDocument();
    expect(mocks.canSave).toHaveBeenCalledExactlyOnceWith();
    expect(mocks.save).not.toHaveBeenCalled();
    expect(screen.getByRole('link',{name:'Sign in to save'})).toHaveAttribute('href','/login?callbackUrl=%2Feducation-loans%2Fcalculator');
    expect(screen.getByRole('button',{name:'Schedule (CSV)'})).toBeEnabled();
    expect(screen.queryByText(/saved to your account/)).not.toBeInTheDocument();
});
