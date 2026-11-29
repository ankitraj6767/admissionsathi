import { law2027OfficialCollegeLinks, type Law2027CollegeExam } from '@/config/law-2027-colleges';

export function Law2027CollegeLinks({ exam }: { exam: Law2027CollegeExam }) {
    return (
        <aside aria-label="Official 2027 college information" className="rounded-xl border border-line bg-muted/50 p-4">
            <p className="text-sm text-ink-soft">
                {exam === 'clat'
                    ? 'Check the Consortium’s separate lists of participating universities and affiliates for CLAT 2027.'
                    : 'For AILET 2027 admission to NLU Delhi’s programmes, check the university’s official admissions portal.'}
                {' '}Directory links are not confirmation of exam acceptance.
            </p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {law2027OfficialCollegeLinks(exam).map(({ label, href }) => (
                    <li key={href}><a className="link-more" href={href}>{label}</a></li>
                ))}
            </ul>
        </aside>
    );
}
