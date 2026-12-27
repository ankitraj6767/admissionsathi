'use client';
import {useId,useState} from 'react';
import {emptyIimgProfileInput,iimgProfileScore,parseAcademicPercentage,parseExperienceMonths,type IimgScope,type IimgProfileInput} from '@/lib/iimg-profile-score';
import {percentileHundredths,CAT_PERCENTILE_FIELDS,type CatField} from '@/lib/cat-percentile-comparison';
const classes='min-h-12 min-w-0 rounded-xl border border-line bg-card px-3 focus-visible:ring-2 focus-visible:ring-navy-500';
const fieldLabels={overall:'Overall CAT percentile',varc:'VARC percentile',dilr:'DILR percentile',qa:'QA percentile'};
const bounded=(v:string)=>v.length>64?'Input too long':v;
const fmt=(v:number)=>v.toLocaleString('en-IN',{maximumFractionDigits:6});
const key=(s:IimgScope)=>s.categoryLabel+'/'+s.sourceColumn;
const numericHelp={
 percentile:'Enter a percentile from 0 to 100 with at most two decimal places (e.g. 75.25), without leading zeros, signs or a percent symbol.',
 academic:'Enter the official percentage from 0 to 100 with at most six decimal places (e.g. 80.125), without leading zeros, signs or a percent symbol. Do not round or guess a conversion.',
 months:'Enter the whole month count recorded in your CAT application using one to four digits, without leading zeros, signs or decimal places (0 is valid).',
} as const;

function NumericField({label,value,invalid,kind,onChange}:{label:string;value:string;invalid:boolean;kind:keyof typeof numericHelp;onChange:(value:string)=>void}){
 const id=useId(),helpId=id+'-help',errorId=id+'-error';
 return <div className="grid min-w-0 content-start text-sm font-bold text-ink">
  <label htmlFor={id} className="mb-1">{label}</label>
  <input id={id} type="text" inputMode={kind==='months'?'numeric':'decimal'} autoComplete="off" className={classes} value={value}
   aria-invalid={invalid} aria-describedby={invalid?errorId:helpId} onChange={e=>onChange(e.target.value)}/>
  <span id={helpId} className="sr-only">{numericHelp[kind]}</span>
  <p id={errorId} aria-live="polite" aria-atomic="true" className={invalid?'mt-1 rounded-lg bg-amber-50 p-2 text-xs font-normal leading-relaxed text-amber-900':''}>{invalid?numericHelp[kind]:null}</p>
 </div>;
}

export function IimgProfileScoreCalculator({scopes}:{scopes:readonly IimgScope[]}){
 const [scopeKey,setScopeKey]=useState('');
 const [input,setInput]=useState<IimgProfileInput>(emptyIimgProfileInput);
 const scope=scopes.find(s=>key(s)===scopeKey);
 function set<K extends keyof IimgProfileInput>(k:K,v:IimgProfileInput[K]){setInput(p=>({...p,[k]:v,confirmed:false}));}
 function setPct(field:CatField,value:string){setInput(p=>({...p,percentiles:{...p.percentiles,[field]:bounded(value)},confirmed:false}));}
 const result=iimgProfileScore(scope,input);
 const anyInput=scopeKey||Object.values(input.percentiles).some(Boolean)||input.class10||input.class12||input.degree||input.months||input.nonMale||input.nonEngineering;
 const canConfirm=result.status==='prerequisites-unconfirmed'||result.status==='educational-score';
 return <section aria-labelledby="profile-tool" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
 <h2 id="profile-tool" className="text-xl font-extrabold text-ink">Inspect your Stage 2 profile score locally</h2>
 <p className="mt-2 text-sm text-ink-soft">Enter CAT 2026 percentiles, official academic percentages and the work experience recorded in your CAT application. All values stay in this browser component, with no form submission or saved profile.</p>
 <div className="mt-4 grid gap-3 sm:grid-cols-2">
 <label className="grid gap-1 text-sm font-bold text-ink sm:col-span-2">Exact Table I category and PwBD scope<select value={scopeKey} className={classes} onChange={e=>{setScopeKey(e.target.value);setInput(p=>({...p,positiveRaw:false,academicEligibility:false,confirmed:false}));}}><option value="">Select exact published scope</option>{scopes.map(s=><option key={key(s)} value={key(s)}>{s.categoryLabel} · {s.sourceColumn}</option>)}</select></label>
 {scope&&<p className="rounded-xl bg-muted p-3 text-sm text-ink-soft sm:col-span-2">Stage 0 degree minimum: {scope.degreeMinimum}%. Stage 1 minimum: overall {scope.overall}, VARC {scope.varc}, DILR {scope.dilr}, QA {scope.qa}; each raw section score must be positive.</p>}
 {CAT_PERCENTILE_FIELDS.map(k=><NumericField key={k} label={fieldLabels[k]} value={input.percentiles[k]} invalid={input.percentiles[k].length>0&&percentileHundredths(input.percentiles[k].trim())===null} kind="percentile" onChange={value=>setPct(k,value)}/>)}
 {([{key:'class10',label:'Class 10 official percentage'},{key:'class12',label:'Class 12 official percentage'},{key:'degree',label:'Bachelor’s official percentage'}] as const).map(f=><NumericField key={f.key} label={f.label} value={input[f.key]} invalid={input[f.key].length>0&&parseAcademicPercentage(input[f.key])===null} kind="academic" onChange={value=>set(f.key,bounded(value))}/>)}
 <NumericField label="Work experience in CAT application (whole months)" value={input.months} invalid={input.months.length>0&&parseExperienceMonths(input.months)===null} kind="months" onChange={value=>set('months',bounded(value))}/>
 <label className="grid gap-1 text-sm font-bold text-ink">Non-male criterion (Table 4)<select className={classes} value={input.nonMale} onChange={e=>set('nonMale',e.target.value==='yes'?'yes':e.target.value==='no'?'no':'')}><option value="">Unknown / not entered</option><option value="yes">Criterion applies · 1 point</option><option value="no">Does not apply · 0 points</option></select></label>
 <label className="grid gap-1 text-sm font-bold text-ink">Non-engineering undergraduate criterion (Table 4)<select className={classes} value={input.nonEngineering} onChange={e=>set('nonEngineering',e.target.value==='yes'?'yes':e.target.value==='no'?'no':'')}><option value="">Unknown / not entered</option><option value="yes">Criterion applies · 1 point</option><option value="no">Does not apply · 0 points</option></select></label>
 <p className="text-xs text-ink-soft sm:col-span-2">Percentiles accept up to two decimals and academic percentages up to six decimals without rounding. Work experience is a whole-number month count as declared on the CAT form. No missing or unknown criterion is scored as zero. Use university-certified percentage conversion; do not guess a CGPA conversion.</p>
 <label className="flex min-h-11 items-start gap-2 text-sm font-semibold sm:col-span-2"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={input.positiveRaw} onChange={e=>set('positiveRaw',e.target.checked)}/><span>Each of my three CAT 2026 raw section scores is greater than zero (not just a positive percentile).</span></label>
 <label className="flex min-h-11 items-start gap-2 text-sm font-semibold sm:col-span-2"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={input.academicEligibility} onChange={e=>set('academicEligibility',e.target.checked)}/><span>The Stage 0 degree/equivalence, duration, academic category, marks conversion and applicable completion/document rules are met. If uncertain, leave unchecked.</span></label>
 <label className="flex min-h-11 items-start gap-2 text-sm font-semibold sm:col-span-2"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0" disabled={!canConfirm||!input.positiveRaw||!input.academicEligibility} checked={input.confirmed} onChange={e=>setInput(p=>({...p,confirmed:e.target.checked}))}/><span>Confirm these exact CAT 2026 inputs and prerequisites for an educational score, not an official application or invite.</span></label>
 <button type="button" className="min-h-11 rounded-xl border border-line px-3 text-sm font-bold sm:col-span-2" onClick={()=>{setScopeKey('');setInput(emptyIimgProfileInput());}}>Clear local inputs</button>
 </div>
 <div role="status" aria-live="polite" aria-atomic="true" className="mt-4">{result.status==='educational-score'?<div className="rounded-xl border border-line p-4"><p className="text-sm font-bold text-ink-soft">Educational Stage 2 composite · out of 1</p><p className="mt-1 text-3xl font-extrabold text-navy-700">{fmt(result.composite)}</p><p className="mt-2 text-xs text-ink-soft">Displayed to at most six decimals; no official rounding procedure is stated.</p><dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{[
 ['A · Class 10',result.components.A],['B · Class 12',result.components.B],['C · Bachelor’s',result.components.C],['D · Work experience',result.components.D],['E · Non-male criterion',result.components.E],['F · Non-engineering criterion',result.components.F],['Profile subtotal (out of 37)',result.academicTotal],['Normalized CAT score',result.ncat],['Normalized profile score',result.nar],['65% CAT contribution',result.catContribution],['35% profile contribution',result.academicContribution],
 ].map(([label,value])=><div key={label} className="rounded-lg bg-muted p-2"><dt>{label}</dt><dd className="font-bold">{fmt(Number(value))}</dd></div>)}</dl><p className="mt-3 font-semibold text-sm">No published numerical shortlist cutoff; no category rank, interview call or admission outcome inferred.</p></div>:anyInput?<p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{result.status==='below-degree-minimum'?'Degree percentage is below the published Stage 0 minimum of '+result.minimum+'%. No Stage 2 score.':result.status==='below-cat-minimum'?'Below published Stage 1 numerical minimums: '+result.below.map(x=>fieldLabels[x]).join(', ')+'. No Stage 2 score.':result.status==='prerequisites-unconfirmed'?'Confirm the positive raw section scores, academic eligibility and exact inputs before displaying a Stage 2 score.':'Choose one exact policy scope and enter every valid percentage, whole-month value and diversity criterion. No score for missing or malformed inputs.'}</p>:null}</div>
 </section>;
}
