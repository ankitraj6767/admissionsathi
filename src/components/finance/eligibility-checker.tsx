'use client';

import { useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { useForm } from 'react-hook-form';
import { Calculator } from 'lucide-react';
import { z } from 'zod';
import { estimateRepaymentBudget, type RepaymentBudgetResult } from '@/lib/finance/emi';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { KeyValueGrid } from '@/components/shared/section-views';
import { loanScenarioMoney } from '@/lib/finance/catalogue-trust';

const schema = z.object({
    amount: z.number().min(10_000).max(50_000_000),
    monthlyPaymentBudget: z.number().min(0).max(10_000_000),
    annualRatePercent: z.number().min(0).max(30),
    tenureMonths: z.number().int().min(6).max(360),
    moratoriumMonths: z.number().int().min(0).max(120),
});
type FormValues = z.infer<typeof schema>;

/** Repayment scenario, computed locally. Not an underwriting or credit-score tool. */
export function EligibilityChecker() {
    const [result, setResult] = useState<RepaymentBudgetResult | null>(null);
    const { register, handleSubmit, setError, setFocus, clearErrors, formState: { isSubmitting, errors } } = useForm<FormValues>({
        defaultValues: { amount: 500000, monthlyPaymentBudget: 10000, annualRatePercent: 10, tenureMonths: 84, moratoriumMonths: 12 },
    });
    const onSubmit = (values: FormValues) => {
        clearErrors();
        const parsed = schema.safeParse(values);
        if (!parsed.success) {
            setResult(null);
            const fields:Record<keyof FormValues,string>={amount:'Enter ₹10,000 to ₹5,00,00,000.',monthlyPaymentBudget:'Enter ₹0 to ₹1,00,00,000.',annualRatePercent:'Enter an annual rate from 0 to 30%.',tenureMonths:'Enter 6 to 360 whole months.',moratoriumMonths:'Enter 0 to 120 whole months.'};
            const keys=parsed.error.issues.map(issue=>issue.path[0] as keyof FormValues).filter(key=>key in fields);
            for(const key of keys)setError(key,{message:fields[key]});
            if(keys[0])setFocus(keys[0]);
            return;
        }
        setResult(estimateRepaymentBudget(parsed.data));
    };

    return (
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3 rounded-panel border border-line bg-white p-4 shadow-card" noValidate onChange={() => {setResult(null);clearErrors();}}>
                <h2 className="text-base font-extrabold text-navy-800">Choose hypothetical assumptions</h2>
                <p className="text-sm text-ink-soft">Example values are editable and are not lender quotes. Use your own estimate of the monthly payment you want to model.</p>
                <Field label="Funding gap / hypothetical loan amount (₹)" htmlFor="el-amount" error={errors.amount?.message} required>
                    <Input id="el-amount" type="number" required invalid={Boolean(errors.amount)} aria-describedby={errors.amount ? "el-amount-error" : undefined} min={10000} max={50000000} {...register('amount', { valueAsNumber: true })} />
                </Field>
                <Field label="Chosen monthly repayment budget (₹)" htmlFor="el-budget" error={errors.monthlyPaymentBudget?.message} required>
                    <Input id="el-budget" type="number" required invalid={Boolean(errors.monthlyPaymentBudget)} aria-describedby={errors.monthlyPaymentBudget ? "el-budget-error" : undefined} min={0} max={10000000} {...register('monthlyPaymentBudget', { valueAsNumber: true })} />
                </Field>
                <Field label="Assumed fixed annual interest rate (%)" htmlFor="el-rate" error={errors.annualRatePercent?.message} required>
                    <Input id="el-rate" type="number" required invalid={Boolean(errors.annualRatePercent)} aria-describedby={errors.annualRatePercent ? "el-rate-error" : undefined} min={0} max={30} step="0.01" {...register('annualRatePercent', { valueAsNumber: true })} />
                </Field>
                <Field label="Repayment period (months)" htmlFor="el-tenure" error={errors.tenureMonths?.message} required>
                    <Input id="el-tenure" type="number" required invalid={Boolean(errors.tenureMonths)} aria-describedby={errors.tenureMonths ? "el-tenure-error" : undefined} min={6} max={360} {...register('tenureMonths', { valueAsNumber: true })} />
                </Field>
                <Field label="Assumed moratorium (months)" htmlFor="el-moratorium" error={errors.moratoriumMonths?.message} required>
                    <Input id="el-moratorium" type="number" required invalid={Boolean(errors.moratoriumMonths)} aria-describedby={errors.moratoriumMonths ? "el-moratorium-error" : undefined} min={0} max={120} {...register('moratoriumMonths', { valueAsNumber: true })} />
                </Field>
                <Button type="submit" variant="primary" full loading={isSubmitting} loadingText="Calculating…"><Calculator className="h-4 w-4" aria-hidden /> Model repayment budget</Button>
            </form>
            <div className="space-y-4">
                {result ? (
                    <div className="rounded-panel border border-line bg-white p-4 shadow-card" aria-live="polite">
                        <h3 className="text-base font-bold text-ink">Hypothetical repayment scenario</h3>
                        <p className="my-3 text-sm text-ink-soft">{result.budgetDifference >= 0 ? 'The calculated monthly instalment fits within your selected model budget.' : 'The calculated monthly instalment exceeds your selected model budget.'} This is arithmetic, not an assessment of your ability to repay.</p>
                        <KeyValueGrid columns={2} items={[
                            { label: 'Modelled monthly EMI', value: loanScenarioMoney(result.modelledEmi) },
                            { label: 'Your selected payment budget', value: loanScenarioMoney(result.monthlyPaymentBudget) },
                            { label: 'Budget minus modelled EMI', value: loanScenarioMoney(result.budgetDifference) },
                            { label: 'Principal equivalent to chosen budget (model limit ₹5 Cr)', value: loanScenarioMoney(result.scenarioPrincipal) },
                            { label: 'Remaining funding gap in this model', value: loanScenarioMoney(result.scenarioGap) },
                        ]} />
                        <div className="mt-4 flex flex-wrap gap-2">
                            <Link href="/education-loans/calculator" className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-700">Explore full repayment schedule</Link>
                            <Link href="/education-funding" className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-700">Official funding resources</Link>
                        </div>
                    </div>
                ) : (
                    <div className="rounded-panel border border-dashed border-line bg-white/70 p-6 text-center">
                        <p className="font-semibold text-ink">Enter your chosen assumptions to compare the monthly payment</p>
                        <p className="mt-2 text-sm text-ink-soft">This calculator does not request income, credit score, collateral or identity information. The scenario inputs are used locally.</p>
                    </div>
                )}
                <p className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm leading-relaxed text-ink">
                    No loan eligibility, sanction, collateral requirement or approval likelihood is calculated. The scenario assumes a fixed annual interest rate, full upfront disbursal, simple moratorium interest added to principal and monthly repayment thereafter. It excludes fees, taxes, insurance, rate resets and lender-specific terms.
                </p>
            </div>
        </div>
    );
}
