import {IntentLink as Link} from '@/components/ui/intent-link';

const linkClass='inline-flex min-h-11 min-w-0 items-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
const medicalRounds=[1,2] as const;
const dentalRounds=[1,2,3,4] as const;

/** Display the separate historical scopes; no link changes the predictor metric. */
export function MedicalPgSourceLinks(){
 return <section aria-labelledby="medical-pg-source-links-title" className="space-y-3 rounded-xl border border-line bg-surface p-3">
  <h3 id="medical-pg-source-links-title" className="text-sm font-extrabold text-navy-900">Qualification and separate Gujarat counselling archives</h3>
  <p className="text-xs leading-relaxed text-ink-soft">NBEMS exam qualification thresholds are not seat allotment ranks. Gujarat historical Last Merit values are not AIR and cannot be converted to national ranks.</p>
  <div className="grid gap-2">
   <Link href="/neet-pg-historical-qualification" className={linkClass}>NEET PG 2025 qualification score checker</Link>
   <Link href="/neet-pg-qualification-policy-archive" className={linkClass}>NEET PG selected 2021–2024 qualification notices</Link>
  </div>
  <div>
   <h4 className="text-xs font-bold text-ink">Gujarat PG medical · 2026–27 · Last Merit</h4>
   <div className="mt-2 grid grid-cols-2 gap-2">{medicalRounds.map(round=><Link key={round} href={'/gujarat-pg-round'+round+'-historical-merit'} className={linkClass}>PG medical Round {round}</Link>)}</div>
  </div>
  <div>
   <h4 className="text-xs font-bold text-ink">Separate MDS dental · 2026–27 · Last Merit</h4>
   <p className="mt-1 text-xs leading-relaxed text-ink-soft">MDS uses a distinct dental counselling scope, not NEET PG medical ranks. Historical conversion markers are shown separately where printed.</p>
   <div className="mt-2 grid grid-cols-2 gap-2">{dentalRounds.map(round=><Link key={round} href={'/gujarat-mds-round'+round+'-historical-merit'} className={linkClass}>MDS Round {round}</Link>)}</div>
  </div>
 </section>;
}
