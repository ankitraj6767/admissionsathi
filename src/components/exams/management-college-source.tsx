import { managementCollegeSource, type ManagementCollegeExam } from '@/config/management-exam-colleges';

export function ManagementCollegeSource({ exam }: { exam: ManagementCollegeExam }) {
    const source = managementCollegeSource[exam];
    return (
        <aside aria-label="Official admissions information" className="rounded-xl border border-line bg-muted/50 p-4">
            <p className="text-sm text-ink-soft">
                Directory results are not an official list of participating colleges. Confirm score acceptance and application requirements for your exact programme and cycle.
            </p>
            <a className="link-more mt-2 inline-block text-sm" href={source.href}>{source.label}</a>
        </aside>
    );
}
