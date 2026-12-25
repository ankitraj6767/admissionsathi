/** Shared report contract; importing this file into an editor loads no DB code. */
export function supportsPublicationReview(key: string): boolean {
    return ['colleges', 'courses', 'exams', 'articles', 'news', 'pages'].includes(key);
}

export type PublicationFinding = {
    category: 'validation' | 'permission' | 'review' | 'info';
    field?: string;
    label: string;
    message: string;
};

export interface PublicationReport {
    mode: 'saved' | 'unsaved';
    storedStatus: string;
    candidateStatus: string;
    deployment: 'immutable' | 'news';
    schemaChecked: boolean;
    findings: PublicationFinding[];
}
