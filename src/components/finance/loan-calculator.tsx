'use client';

import { useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { calculateEmi } from '@/lib/finance/emi';
import { loanScenarioMoney } from '@/lib/finance/catalogue-trust';
import { parseLoanScenario, SCENARIO_FIELDS, type LoanScenarioDraft } from '@/lib/finance/loan-scenario';
import { canSaveLoanCalculationAction, calculateLoanAction } from '@/actions/finance.actions';
import { Field, Input } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { KeyValueGrid } from '@/components/shared/section-views';

type SaveStatus={key:string;status:'saving'|'saved'|'error'|'login';message?:string};
type DownloadStatus={key:string;status:'loading'|'done'|'error'};
function downloadBlob(blob:Blob,filename:string) {
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;link.download=filename;
    document.body.append(link);link.click();link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

/** Local hypothetical model. The server receives inputs only on explicit Save
 * to a verified signed-in account or PDF download; no lender is contacted
 * and no analytics identity is attached. Guest calculation/CSV stays local. */
export function LoanCalculator({defaultAmount=500000,defaultRate=10.5}:{defaultAmount?:number;defaultRate?:number}) {
    const [draft,setDraft]=useState<LoanScenarioDraft>({courseFee:String(defaultAmount),amount:String(defaultAmount),rate:String(defaultRate),tenure:'84',moratorium:'12',fee:'1'});
    const [receipt,setReceipt]=useState<SaveStatus|null>(null);
    const [pdf,setPdf]=useState<DownloadStatus|null>(null);
    const [showSchedule,setShowSchedule]=useState(false);
    const saving=useRef(false);
    const downloading=useRef(false);
    const parsed=useMemo(()=>parseLoanScenario(draft),[draft]);
    const result=useMemo(()=>parsed.valid?calculateEmi({
        loanAmount:parsed.scenario.loanAmount,annualRatePercent:parsed.scenario.interestRate,tenureMonths:parsed.scenario.tenureMonths,
        moratoriumMonths:parsed.scenario.moratoriumMonths,processingFeePercent:parsed.scenario.processingFeePercent,
    }):null,[parsed]);
    const currentKey=parsed.valid?parsed.key:null;
    const matchesReceipt=receipt?.key===currentKey;
    const onSave=async()=>{
        if(!parsed.valid||saving.current)return;
        const {scenario,key}=parsed;
        saving.current=true;setReceipt({key,status:'saving'});
        try {
            // No numerical inputs are sent unless the preflight confirms a
            // current account. The write action independently verifies ownership.
            if(!await canSaveLoanCalculationAction()) {
                setReceipt({key,status:'login',message:'Sign in or retry account verification. No assumptions were sent for saving.'});
                return;
            }
            const response=await calculateLoanAction(scenario);
            if(response.ok&&response.data.calculationId) setReceipt({key,status:'saved'});
            else setReceipt({key,status:!response.ok&&response.code==='UNAUTHENTICATED'?'login':'error',message:!response.ok?response.error:undefined});
        } catch{setReceipt({key,status:'error'});}
        finally{saving.current=false;}
    };
    const downloadCsv=()=>{
        if(!result||!parsed.valid)return;
        const {scenario}=parsed;
        const assumptions=`Hypothetical INR scenario; principal ${scenario.loanAmount}; annual fixed rate ${scenario.interestRate}%; repayment ${scenario.tenureMonths} months; moratorium ${scenario.moratoriumMonths} months; fee ${scenario.processingFeePercent}%; upfront disbursal; simple moratorium interest capitalised; not a lender quote`;
        const header='Repayment month,Opening balance (INR),EMI (INR),Interest (INR),Principal (INR),Closing balance (INR),Scenario assumptions\n';
        const body=result.schedule.map(row=>[row.month,row.openingBalance.toFixed(2),row.emi.toFixed(2),row.interest.toFixed(2),row.principal.toFixed(2),row.closingBalance.toFixed(2),assumptions].join(',')).join('\n');
        downloadBlob(new Blob([header+body],{type:'text/csv;charset=utf-8;'}),'admission-sathi-hypothetical-loan-schedule.csv');
    };
    const downloadPdf=async()=>{
        if(!parsed.valid||downloading.current)return;
        const {scenario,key}=parsed;
        downloading.current=true;setPdf({key,status:'loading'});
        const query=new URLSearchParams({
            amount:String(scenario.loanAmount),rate:String(scenario.interestRate),tenure:String(scenario.tenureMonths),
            moratorium:String(scenario.moratoriumMonths),fee:String(scenario.processingFeePercent),
        });
        try {
            const response=await fetch('/api/education-loans/summary?'+query,{cache:'no-store',referrerPolicy:'no-referrer'});
            if(!response.ok||!response.headers.get('content-type')?.includes('application/pdf'))throw new Error('PDF unavailable');
            downloadBlob(await response.blob(),'admission-sathi-hypothetical-loan-summary.pdf');
            setPdf({key,status:'done'});
        } catch{setPdf({key,status:'error'});}
        finally{downloading.current=false;}
    };

    return <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <form onSubmit={e=>{e.preventDefault();void onSave();}} className="min-w-0 space-y-3 rounded-panel border border-line bg-white p-4 shadow-card" noValidate>
            <h2 className="text-base font-extrabold text-navy-800">Hypothetical loan details</h2>
            <p className="text-sm leading-relaxed text-ink-soft">Editable example assumptions, not current rates, quotes or sanction. All fields except the reference course fee are required.</p>
            {SCENARIO_FIELDS.map(field=>{
                const id=`loan-scenario-${field.key}`,error=parsed.errors[field.key];
                return <Field key={field.key} label={field.label} htmlFor={id} hint={field.hint} error={error}>
                    <Input id={id} type="number" inputMode={field.step===1?'numeric':'decimal'} min={field.min} max={field.max} step={field.step} required={!field.optional}
                        value={draft[field.key]} onChange={e=>setDraft(previous=>({...previous,[field.key]:e.target.value}))}
                        invalid={Boolean(error)} aria-describedby={id+(error?'-error':'-hint')} />
                </Field>;
            })}
            <p className="rounded-xl bg-muted/50 p-3 text-xs leading-relaxed text-ink-soft">The model and CSV stay on this page. Save first checks sign-in without sending your assumptions, then saves the selected numeric values to your account. Guests cannot save to account history. PDF is generated on the server only on request. No lender is contacted.</p>
            <Button type="submit" variant="navy" full disabled={!parsed.valid||receipt?.status==='saving'||Boolean(matchesReceipt&&receipt?.status==='saved')} loading={receipt?.status==='saving'} loadingText="Saving…">
                {matchesReceipt&&receipt?.status==='saved'?'Scenario saved':'Save this calculation'}
            </Button>
            {receipt ? <div role={receipt.status==='error'?'alert':'status'} className={receipt.status==='error'?'text-sm font-semibold text-red-alert':'text-sm font-semibold text-ink-soft'}>
                {receipt.status==='saving' ? (matchesReceipt?'Saving these assumptions…':'Saving the earlier assumptions. Current edits are not saved.')
                    : receipt.status==='saved' ? (matchesReceipt?'This exact calculation was saved to your account.':'Earlier assumptions were saved. Current edits are not saved.')
                    : receipt.status==='login' ? (matchesReceipt ? receipt.message ?? 'Sign in to save this calculation to your account.' : 'Current edits are not saved. Sign in to save.')
                    : (matchesReceipt?receipt.message ?? 'Calculation could not be saved. Your local estimate is still shown.':'Earlier assumptions could not be saved. Current edits are not saved.')}
                {receipt.status==='login' && <Link href="/login?callbackUrl=%2Feducation-loans%2Fcalculator" className="mt-1 block font-bold text-navy-700 underline">Sign in to save</Link>}
                {receipt.status==='saved' && <Link href="/dashboard/loans" className="mt-1 block font-bold text-navy-700 underline">Open my loan history</Link>}
            </div>:null}
        </form>
        <div className="min-w-0 space-y-4">
            {!result?<p role="status" className="rounded-xl border border-line bg-white p-4 text-sm text-ink-soft">Enter valid hypothetical amounts, rate and periods to calculate or download. Blank required fields are not treated as zero.</p>:<>
                <section aria-labelledby="emi-result-heading" className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card">
                    <h2 id="emi-result-heading" className="mb-3 text-base font-extrabold text-navy-800">Modelled EMI</h2>
                    <p className="break-words text-3xl font-extrabold leading-none text-navy-800" aria-live="polite">
                        {loanScenarioMoney(result.emi)} <span className="text-sm font-semibold text-ink-soft">/ month</span>
                    </p>
                    <KeyValueGrid className="mt-4" columns={2} items={[
                        {label:'Principal (with moratorium interest)',value:loanScenarioMoney(result.principal)},
                        {label:'Interest during moratorium',value:loanScenarioMoney(result.moratoriumInterest)},
                        {label:'Interest during repayment',value:loanScenarioMoney(result.repaymentInterest)},
                        {label:'All interest (including moratorium)',value:loanScenarioMoney(result.totalInterest)},
                        {label:'Total principal and interest paid',value:loanScenarioMoney(result.totalRepayment)},
                        {label:'Processing fee',value:loanScenarioMoney(result.processingFee)},
                        {label:'Total outflow incl. assumed fee',value:loanScenarioMoney(result.totalCost)},
                        {label:'EMIs',value:`${result.schedule.length} months`},
                        {label:'Total commitment',value:`${result.effectiveTenureMonths} months`},
                    ]}/>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Button type="button" variant="outline" className="h-auto min-h-11 max-w-full whitespace-normal px-3 py-2" aria-expanded={showSchedule} aria-controls="loan-amortisation" onClick={()=>setShowSchedule(s=>!s)}>{showSchedule?'Hide':'Show'} amortisation schedule</Button>
                        <Button type="button" variant="soft" className="h-auto min-h-11 max-w-full whitespace-normal px-3 py-2" onClick={()=>void downloadPdf()} loading={pdf?.status==='loading'} loadingText="Generating PDF…"><Download className="h-4 w-4" aria-hidden/> Download summary (PDF)</Button>
                        <Button type="button" variant="soft" className="h-auto min-h-11 max-w-full whitespace-normal px-3 py-2" onClick={downloadCsv}><Download className="h-4 w-4" aria-hidden/> Schedule (CSV)</Button>
                    </div>
                    {pdf ? <p role={pdf.status==='error'?'alert':'status'} className="mt-2 text-xs text-ink-soft">{pdf.status==='loading'?'Generating summary for selected assumptions…':pdf.status==='done'?(pdf.key===currentKey?'PDF download requested for these assumptions.':'PDF download requested for earlier assumptions. Current values differ.'):(pdf.key===currentKey?'PDF could not be generated. The local CSV schedule is still available.':'PDF for earlier assumptions could not be generated. Current values differ.')}</p>:null}
                </section>
                <section id="loan-amortisation" hidden={!showSchedule} className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card">
                    {showSchedule?<><h3 className="mb-2 text-base font-extrabold text-navy-800">Amortisation schedule</h3>
                    <p className="mb-2 text-xs text-ink-soft">Repayment month 1 starts after the assumed moratorium. Scroll this table for all amounts in INR.</p>
                    <div className="max-h-[420px] overflow-auto focus-visible:outline-2 focus-visible:outline-navy-600" tabIndex={0} role="region" aria-label="Scrollable monthly repayment schedule">
                        <table className="w-full min-w-[570px] text-left text-xs"><caption className="sr-only">Monthly amortisation schedule in Indian rupees</caption>
                            <thead className="sticky top-0 z-10 bg-white"><tr className="border-b border-line text-ink-soft">
                                {['Month','Opening','EMI','Interest','Principal','Closing'].map(label=><th key={label} scope="col" className="p-2 first:sticky first:left-0 first:bg-white">{label}</th>)}
                            </tr></thead>
                            <tbody>{result.schedule.map(row=><tr key={row.month} className="border-b border-line/60 last:border-0">
                                <th scope="row" className="sticky left-0 bg-white p-2 font-semibold text-ink">{row.month}</th>
                                {[row.openingBalance,row.emi,row.interest,row.principal,row.closingBalance].map((amount,i)=><td key={i} className="whitespace-nowrap p-2 text-ink">{loanScenarioMoney(amount)}</td>)}
                            </tr>)}</tbody>
                        </table>
                    </div></>:null}
                </section>
                <p className="rounded-xl border border-orange-100 bg-orange-50 p-3 text-sm leading-relaxed text-ink-soft">Assumes full upfront disbursal, fixed annual interest, simple moratorium interest added to principal, monthly repayments, and selected fee paid separately. Excludes staged disbursals, insurance, taxes and rate changes. Final instalment may differ by rounding. Confirm the written schedule with the lender.</p>
            </>}
        </div>
    </div>;
}
