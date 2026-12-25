import { isBlankHtml } from '@/lib/html/policy';

export const EXAM_EVIDENCE_REVIEWED_ON = '2026-12-26';
export type ExamEvidenceSection = 'eligibility' | 'application' | 'counselling';

type EvidenceSource = { label: string; url: string };
export type ExamEvidenceBlock = {
    title: string;
    scope: string;
    points: readonly string[];
    sources: readonly EvidenceSource[];
};

type ExamEvidence = {
    issuer: string;
    sections: Partial<Record<ExamEvidenceSection, readonly ExamEvidenceBlock[]>>;
};

const jeeMainBulletin = 'https://www.nta.gov.in/uploads/202610241890224107_99f99f3e0d.pdf';
const advancedEligibility = { label: 'IIT Delhi 2027 eligibility criteria, A1–A5 and B1–B4', url: 'https://jeeadv.ac.in/eligibility.html' };
const clatUg = { label: 'Consortium: CLAT 2027 UG eligibility', url: 'https://consortiumofnlus.ac.in/clat-2027/ug-eligibility.html' };
const clatPg = { label: 'Consortium: CLAT 2027 PG eligibility', url: 'https://consortiumofnlus.ac.in/clat-2027/pg-eligibility.html' };
const clatInstructions = [
    { label: 'Consortium: CLAT 2027 UG instructions', url: 'https://consortiumofnlus.ac.in/clat-2027/ug-instructions.html' },
    { label: 'Consortium: CLAT 2027 PG instructions', url: 'https://consortiumofnlus.ac.in/clat-2027/pg-instructions.html' },
];
const ailetFaq = { label: 'NLU Delhi: AILET 2027 FAQs', url: 'https://nationallawuniversitydelhi.in/faq.html' };
const gateEligibility = { label: 'IIT Madras: GATE 2027 eligibility criteria', url: 'https://gate2027.iitm.ac.in/eligibility_criteria' };
const xatBulletin = { label: 'XLRI: XAT 2027 bulletin, application procedure', url: 'https://www.xatonline.in/assets/pdf/xat-bulletin-2027.pdf#page=3' };

export const EXAM_APPLICATION_EVIDENCE_2027: Readonly<Record<string, ExamEvidence>> = {
    'jee-main': {
        issuer: 'National Testing Agency',
        sections: {
            eligibility: [
                {
                    title: 'Who may sit the examination',
                    scope: 'JEE Main 2027 examination eligibility, not institute admission',
                    points: [
                        'The qualifying Class XII or equivalent examination must have been first passed in 2025 or 2026, or be taken in 2027. Improving earlier marks does not reset the first passing year.',
                        'NTA does not impose an age cap for this exam; individual institutions may impose separate admission conditions, including subject or age requirements.',
                    ],
                    sources: [{ label: 'NTA information bulletin 2027, Chapter 3', url: jeeMainBulletin + '#page=22' }],
                },
            ],
            application: [
                {
                    title: 'Application and document checklist',
                    scope: 'Published procedure for both 2027 sessions; confirm the latest session-specific notice',
                    points: [
                        'Register on the NTA portal, keep the generated application number for both sessions, and complete the paper choice, examination cities, personal and educational details.',
                        'The bulletin requires a live photograph, a recent saved photograph, signature and Class 10 certificate or mark sheet. Follow its prescribed file formats and sizes.',
                        'Supply disability/UDID or writing-limitation certificates when applicable, and non-Indian passport evidence for the specified foreign/OCI applicants.',
                        'After paying the applicable session fee, retain payment evidence and the generated confirmation page. If payment succeeds but the page is not generated, follow the bank/NTA help instructions rather than blindly paying again.',
                    ],
                    sources: [
                        { label: 'NTA bulletin 2027, registration and uploads', url: jeeMainBulletin + '#page=9' },
                        { label: 'NTA bulletin 2027, payment and confirmation', url: jeeMainBulletin + '#page=11' },
                    ],
                },
            ],
        },
    },
    'jee-advanced': {
        issuer: 'IIT Delhi (organising institute)',
        sections: {
            eligibility: [
                {
                    title: 'Indian nationals and OCI/PIO (I)',
                    scope: 'JEE Advanced 2027 criteria A1–A5; all five conditions apply',
                    points: [
                        'The issuer lists approximately the top 2,50,000 successful JEE Main 2027 Paper 1 candidates across categories, subject to its category and tied-rank rules.',
                        'The usual age threshold is birth on or after 1 October 2002; specified SC, ST and PwD candidates have a five-year relaxation. At most two attempts in consecutive years are permitted.',
                        'First appearance in Class XII (or equivalent) is normally in 2026 or 2027, with Physics, Chemistry and Mathematics compulsory. The official rules include a limited exception for boards declaring 2024–25 results on or after 12 June 2025.',
                        'The prior-IIT/IISc-admission restriction includes specified exceptions. Check criterion A5 alongside A1–A4; JEE Main qualification alone is insufficient.',
                    ],
                    sources: [advancedEligibility],
                },
                {
                    title: 'Foreign nationals and OCI/PIO (F)',
                    scope: 'JEE Advanced 2027 separate criteria B1–B4; do not apply the Indian-national shortlist',
                    points: [
                        'These candidates may register directly for JEE Advanced without taking JEE Main, provided their separate conditions are satisfied.',
                        'Review the issuer’s rules on age, attempts, qualifying examination and previous admission, together with the distinct seat-allocation rules.',
                    ],
                    sources: [advancedEligibility],
                },
            ],
            application: [
                {
                    title: 'Registration instructions pending',
                    scope: 'JEE Advanced 2027 registration page status reviewed 26 December 2026',
                    points: [
                        'The organising institute has published the 2027 eligibility criteria, but its registration instructions and information brochure pages indicated that they would be updated.',
                        'Use the 2027 official registration page for the final procedures, certificate formats and fees when issued. Do not rely on a 2026 checklist.',
                    ],
                    sources: [
                        { label: 'IIT Delhi: 2027 registration', url: 'https://jeeadv.ac.in/registration.html' },
                        { label: 'IIT Delhi: 2027 information brochure', url: 'https://jeeadv.ac.in/information_brochure.html' },
                    ],
                },
            ],
        },
    },
    gate: {
        issuer: 'IIT Madras (organising institute)',
        sections: {
            eligibility: [
                {
                    title: 'Minimum stage of study',
                    scope: 'GATE 2027 examination; qualification is not an admission offer',
                    points: [
                        'Candidates in year three or later of an eligible undergraduate degree, or those holding a government-approved degree in the listed fields, may sit GATE. The issuer has additional tables for equivalent qualifications and degrees pursued outside India.',
                        'Institutions determine their own programme-entry criteria independently of exam eligibility.',
                    ],
                    sources: [gateEligibility],
                },
            ],
            application: [
                {
                    title: 'Published registration and uploads',
                    scope: 'GATE 2027 application procedure; not an assertion registration is still open',
                    points: [
                        'Indian applicants register using DigiLocker. The issuer describes both verified and unverified accounts, with additional scrutiny for the latter; check name and identity details carefully.',
                        'Prepare degree and institution details, permitted test-paper choices, city preferences, live photo, saved photograph and signature. Review the issuer’s precise file instructions.',
                        'SC/ST, disability/UDID and scribe or compensatory-time certificates are conditional on applicable status. The ID used for registration must be produced in original at the exam centre.',
                    ],
                    sources: [
                        { label: 'IIT Madras: GATE 2027 data and documents', url: 'https://gate2027.iitm.ac.in/required_documents' },
                        { label: 'IIT Madras: photograph and signature specifications', url: 'https://gate2027.iitm.ac.in/photograph_and_signature' },
                    ],
                },
            ],
            counselling: [
                {
                    title: 'Programme admission after GATE',
                    scope: 'GATE exam issuer; institution-specific 2027 admissions procedures are separate',
                    points: [
                        'The organiser states that GATE qualification does not ensure a seat, funding or employment. Apply according to each institution’s selection and admission requirements.',
                    ],
                    sources: [gateEligibility, { label: 'IIT Madras: GATE 2027 FAQs', url: 'https://gate2027.iitm.ac.in/faqs' }],
                },
            ],
        },
    },
    clat: {
        issuer: 'Consortium of National Law Universities',
        sections: {
            eligibility: [
                {
                    title: 'Undergraduate integrated law',
                    scope: 'CLAT 2027 UG; academic year 2027–28',
                    points: [
                        'The qualifying Class 12 or equivalent result must meet 45% or equivalent grade, reduced to 40% for SC, ST and PwD applicants.',
                        'There is no upper age threshold for UG. Those taking the qualifying examination in March/April 2027 may apply, but must prove they passed at admission.',
                    ],
                    sources: [clatUg],
                },
                {
                    title: 'Postgraduate law (LL.M.)',
                    scope: 'CLAT 2027 PG; academic year 2027–28',
                    points: [
                        'LL.B. or equivalent qualification requires 50% or equivalent grade, reduced to 45% for SC, ST and PwD applicants.',
                        'PG has no upper age threshold; candidates finishing the qualifying examination in 2027 must submit passing evidence when admitted.',
                    ],
                    sources: [clatPg],
                },
            ],
            application: [
                {
                    title: 'Published registration and supporting documents',
                    scope: 'CLAT 2027 UG/PG application process; not a current application-status statement',
                    points: [
                        'Use the Consortium portal with personal mobile and email details; validate the account, select the correct UG or PG route, and match all identity details to certificates.',
                        'The instructions list photograph, signature and conditional category, disability or BPL documents. Follow the exact upload and certificate requirements in the applicable UG/PG instructions.',
                        'Review institution-specific reservation rules and fees. Applicants for foreign-national or NRI-sponsored seats should consult the respective NLU’s separate procedure where applicable.',
                    ],
                    sources: clatInstructions,
                },
            ],
            counselling: [
                {
                    title: 'Admission document verification',
                    scope: 'CLAT 2027 participating NLU instructions; not a round-date announcement',
                    points: [
                        'A provisional allotment does not confer a guaranteed admission. Participating universities require the prescribed original documents at admission, including valid reservation certificates where claimed.',
                        'Use the Consortium’s 2027 notifications and your allotted university’s instructions to confirm counselling steps and the timing of qualifying-result submission.',
                    ],
                    sources: clatInstructions,
                },
            ],
        },
    },
    ailet: {
        issuer: 'National Law University Delhi',
        sections: {
            eligibility: [
                {
                    title: 'B.A. LL.B. (Hons.)',
                    scope: 'AILET 2027 domestic admission route',
                    points: [
                        'The 10+2 or equivalent aggregate threshold is 45%, 42% for OBC applicants, and 40% for SC, ST and persons with disabilities.',
                        'Applicants awaiting results may take the test subject to proving eligibility by the notified date; separate rules apply to foreign-national and OCI/PIO routes.',
                    ],
                    sources: [{ label: 'NLU Delhi: 2027 B.A. LL.B. eligibility', url: 'https://nationallawuniversitydelhi.in/ballb/eligibility.html' }, ailetFaq],
                },
                {
                    title: 'One-year LL.M.',
                    scope: 'AILET 2027 domestic admission route',
                    points: [
                        'The recognised LL.B. or equivalent aggregate threshold is 50%, reduced to 45% for SC, ST and persons with disabilities. Candidates awaiting results must satisfy the notified eligibility deadline.',
                        'The issuer describes a distinct foreign-national and OCI/PIO application route. Do not assume the domestic thresholds apply to every applicant.',
                    ],
                    sources: [{ label: 'NLU Delhi: 2027 LL.M. eligibility', url: 'https://nationallawuniversitydelhi.in/llm/eligibility.html' }, ailetFaq],
                },
            ],
            application: [
                {
                    title: 'Application account and documents',
                    scope: 'AILET 2027 published procedure (not a new-registration invitation)',
                    points: [
                        'Use the NLU Delhi admissions portal and your own registered email. The published FAQ says application status can be checked using the AILET account.',
                        'Review the correct programme and applicant category; enter information matching academic records, and follow the applicable photograph, signature and supporting certificate instructions.',
                        'The FAQ specifies that physical copies of the initial application and documents need not be sent. Keep originals for required admission verification.',
                    ],
                    sources: [ailetFaq, { label: 'NLU Delhi: LL.M. 2027 application guidelines', url: 'https://nationallawuniversitydelhi.in/llm/guidelines.html' }],
                },
            ],
            counselling: [
                {
                    title: 'Counselling registration for invited candidates',
                    scope: 'NLU Delhi notice dated 18 December 2026; academic year 2027–28',
                    points: [
                        'The university published an online registration and payment deadline of 28 December 2026 for candidates invited to counselling for B.A. LL.B. (Hons.) or LL.M. This was not an AILET exam application deadline.',
                        'Check the AILET login for the invitation and the relevant programme’s counselling notice; verify valid supporting documents and retain payment evidence.',
                        'An invitation or counselling registration does not guarantee a place. Admission depends on merit, available seats, verification and the applicable eligibility and reservation rules.',
                        'Confirm any amended schedule on the issuer portal; this dated notice does not establish present registration status.',
                    ],
                    sources: [{ label: 'NLU Delhi: AILET 2027 counselling invitees notice (PDF)', url: 'https://nationallawuniversitydelhi.in/notification/Counselling_Invitees_AILET_2027.pdf' }],
                },
            ],
        },
    },
    xat: {
        issuer: 'XLRI',
        sections: {
            application: [
                {
                    title: 'Published XAT application steps',
                    scope: 'XAT 2027 bulletin; not an assertion registration is open',
                    points: [
                        'Create an account with accurate contact details and verify the email. Complete educational and work-experience information and provide the required photograph and signature.',
                        'Review the form against official identity and academic records. Select any applicable XLRI programme choice and the test-city preferences, then finish the prescribed payment and submission steps.',
                        'Keep the submitted application form and payment receipt. Other institutions using XAT may require separate programme applications.',
                    ],
                    sources: [xatBulletin, { label: 'XLRI XAT 2027 bulletin, payment instructions', url: 'https://www.xatonline.in/assets/pdf/xat-bulletin-2027.pdf#page=4' }],
                },
            ],
            counselling: [
                {
                    title: 'Programme applications using XAT',
                    scope: 'XAT 2027 and distinct institution-admission processes',
                    points: [
                        'The official bulletin describes registration for XAT and XLRI, and separate use of the score for applications to XAT associate institutions. Check each institute’s own admission procedure and deadlines.',
                    ],
                    sources: [{ label: 'XLRI: XAT 2027 registration introduction', url: 'https://www.xatonline.in/assets/pdf/xat-bulletin-2027.pdf#page=2' }],
                },
            ],
        },
    },
};

/** Mirror GuideContent's conservative presence check, including legacy/media-only rich text. */
export function hasRecordedExamGuide(html?: string | null): boolean {
    return !isBlankHtml(html) || /<(?:img|video|table)\b/i.test(html ?? '');
}

/** The fallback is cycle/section-specific and never competes with existing recorded content. */
export function verifiedExamApplicationEvidence(slug: string, year: number, section: string, html?: string | null) {
    if (year !== 2027 || hasRecordedExamGuide(html) || !['eligibility', 'application', 'counselling'].includes(section)) return null;
    const evidence = Object.hasOwn(EXAM_APPLICATION_EVIDENCE_2027, slug) ? EXAM_APPLICATION_EVIDENCE_2027[slug] : undefined;
    if (!evidence) return null;
    const blocks = evidence.sections[section as ExamEvidenceSection];
    return blocks?.length ? { issuer: evidence.issuer, year, blocks } : null;
}
