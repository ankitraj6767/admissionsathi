import { expect, it } from 'vitest';
import { parseLoanScenario } from '@/lib/finance/loan-scenario';
import { recordedLoanInformationUrl, hasRecordedLoanTerms } from '@/lib/finance/loan-provider-evidence';
import { loanScenarioMoney, recordedLoanMoney } from '@/lib/finance/catalogue-trust';
const base={courseFee:'',amount:'10000',rate:'0',tenure:'6',moratorium:'0',fee:'0'};
it('distinguishes optional blank from explicit zero and permits realistic period bounds without coercion',()=>{
    const parsed=parseLoanScenario(base);
    expect(parsed.valid).toBe(true);
    if(!parsed.valid)throw new Error('invalid fixture');
    expect(parsed.scenario).toEqual({courseFee:undefined,loanAmount:10000,interestRate:0,tenureMonths:6,moratoriumMonths:0,processingFeePercent:0});
    const zero=parseLoanScenario({...base,courseFee:'0'});
    expect(zero.valid&&zero.scenario.courseFee).toBe(0);
    expect(zero.valid&&zero.key).not.toBe(parsed.key);
    for(const key of ['amount','rate','tenure','moratorium','fee'] as const)expect(parseLoanScenario({...base,[key]:''}).valid).toBe(false);
    expect(parseLoanScenario({...base,tenure:'6.5'}).valid).toBe(false);
    expect(parseLoanScenario({...base,amount:'10000.001'}).valid).toBe(false);
    expect(parseLoanScenario({...base,tenure:'360',moratorium:'120',fee:'10'}).valid).toBe(true);
});
it('preserves paise/zero and only marks actual recorded terms or credential-free public URLs',()=>{
    expect(recordedLoanMoney(123456.78)).toBe('₹1,23,456.78');
    expect(recordedLoanMoney(0)).toBe('₹0');
    expect(loanScenarioMoney(-0.25)).toBe('-₹0.25');
    expect(recordedLoanMoney(undefined)).toBe('Not recorded');
    expect(hasRecordedLoanTerms({interestRateMin:101})).toBe(false);
    expect(hasRecordedLoanTerms({processingFeeNote:'Fee by product'})).toBe(true);
    expect(recordedLoanInformationUrl('https://bank.in/apply?token=private')).toBeNull();
    expect(recordedLoanInformationUrl('https://example.org/apply')).toBeNull();
    expect(recordedLoanInformationUrl('https://bank.in/apply')).toBe('https://bank.in/apply');
});
