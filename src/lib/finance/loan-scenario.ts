/** UI-side validation mirrors the existing server action and PDF bounds.
 * Empty/invalid numeric text is never the number zero. */
export type LoanScenarioDraft = {
    courseFee:string;
    amount:string;
    rate:string;
    tenure:string;
    moratorium:string;
    fee:string;
};
export const SCENARIO_FIELDS = [
    {key:'courseFee',label:'Total course fee (₹) · optional',min:0,max:100_000_000,step:0.01,optional:true,hint:'Reference only; does not determine EMI.'},
    {key:'amount',label:'Hypothetical loan amount (₹)',min:10_000,max:50_000_000,step:0.01,optional:false,hint:'Enter the amount in rupees.'},
    {key:'rate',label:'Assumed fixed annual interest rate (%)',min:0,max:30,step:0.01,optional:false,hint:'Editable hypothetical rate, not a lender quote.'},
    {key:'tenure',label:'Repayment period (months)',min:6,max:360,step:1,optional:false,hint:'Months of repayment, excluding the moratorium.'},
    {key:'moratorium',label:'Assumed moratorium (months)',min:0,max:120,step:1,optional:false,hint:'Time before repayment; simple interest is added to principal.'},
    {key:'fee',label:'Assumed processing fee (%)',min:0,max:10,step:0.01,optional:false,hint:'Paid separately in this model.'},
] as const;
export function parseLoanScenario(draft:LoanScenarioDraft) {
    const values:Partial<Record<keyof LoanScenarioDraft,number>>={};
    const errors:Partial<Record<keyof LoanScenarioDraft,string>>={};
    for(const field of SCENARIO_FIELDS) {
        const raw=draft[field.key].trim();
        if(!raw&&field.optional)continue;
        const value=raw?Number(raw):NaN;
        const valid=Number.isFinite(value)&&value>=field.min&&value<=field.max&&(field.step===1?Number.isInteger(value):Math.abs(value*100-Math.round(value*100))<1e-5);
        if(!valid) errors[field.key]=!raw?'Enter a value':`Enter ${field.step===1?'a whole number':'a number (up to two decimal places)'} from ${field.min.toLocaleString('en-IN')} to ${field.max.toLocaleString('en-IN')}`;
        else values[field.key]=value;
    }
    if(Object.keys(errors).length)return {valid:false as const,errors};
    const scenario={
        courseFee:values.courseFee,
        loanAmount:values.amount!,
        interestRate:values.rate!,
        tenureMonths:values.tenure!,
        moratoriumMonths:values.moratorium!,
        processingFeePercent:values.fee!,
    };
    // All input values are included, even optional reference-fee edits.
    return {valid:true as const,errors,scenario,key:JSON.stringify(scenario)};
}
