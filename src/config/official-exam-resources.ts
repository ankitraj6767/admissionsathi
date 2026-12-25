export const OFFICIAL_EXAM_RESOURCES_REVIEWED_ON = '2026-12-26';

export const EXAM_RESOURCE_KINDS = {
    syllabus: 'Syllabus',
    pattern: 'Exam format',
    papers: 'Question papers / keys',
    mock: 'Sample / mock',
} as const;
export type ExamResourceKind = keyof typeof EXAM_RESOURCE_KINDS;

export const EXAM_RESOURCE_AVAILABILITY = {
    listed: 'Official source lists material',
    page: 'Official information page',
    pdf: 'Official PDF identified',
    pending: 'Publication pending at review',
} as const;
type ExamResourceAvailability = keyof typeof EXAM_RESOURCE_AVAILABILITY;

export const EXAM_RESOURCE_EXAMS = {
    'jee-main': 'JEE Main',
    'jee-advanced': 'JEE Advanced',
    gate: 'GATE',
    'neet-ug': 'NEET UG',
    'cuet-ug': 'CUET UG',
    'cuet-pg': 'CUET PG',
    clat: 'CLAT',
    ailet: 'AILET',
    xat: 'XAT',
} as const;

export type ExamResourceExam = keyof typeof EXAM_RESOURCE_EXAMS;
export type ExamResourceEdition = '2027' | 'historical';
export type ExamResource = {
    id: string;
    exam: ExamResourceExam;
    kind: ExamResourceKind;
    title: string;
    issuer: string;
    yearFrom: number;
    yearTo: number;
    scope: string;
    availability: ExamResourceAvailability;
    detail: string;
    url: string;
    checkedOn: string;
};

const nta = 'National Testing Agency';
const gate = 'IIT Madras (GATE 2027)';
const clat = 'Consortium of National Law Universities';
const ailet = 'National Law University Delhi';
const advanced = 'IIT Delhi (JEE Advanced 2027)';
const xat = 'XLRI';

const resource = (entry: Omit<ExamResource, 'checkedOn'>): ExamResource => ({
    ...entry,
    checkedOn: OFFICIAL_EXAM_RESOURCES_REVIEWED_ON,
});

export const OFFICIAL_EXAM_RESOURCES: readonly ExamResource[] = [
    resource({
        id: 'jee-main-2027-syllabus', exam: 'jee-main', kind: 'syllabus', title: 'JEE Main 2027 syllabus',
        issuer: nta, yearFrom: 2027, yearTo: 2027, scope: '2027 exam syllabus', availability: 'listed',
        detail: 'The NTA document page identifies the published 2027 syllabus and a linked accessible version. Check the correct paper for your programme.',
        url: 'https://jeemain.nta.nic.in/document/syllabus-2027/',
    }),
    resource({
        id: 'jee-main-2026-papers', exam: 'jee-main', kind: 'papers', title: 'JEE Main 2026 question paper links',
        issuer: nta, yearFrom: 2026, yearTo: 2026, scope: 'Selected 2026 shifts', availability: 'listed',
        detail: 'The official 2026 archive navigation lists selected April 2026 B.Tech shift papers. Follow the issuer’s Question Papers menu; completeness of every shift is not asserted.',
        url: 'https://jeemain.nta.nic.in/2026-archive/',
    }),
    resource({
        id: 'jee-main-2025-papers', exam: 'jee-main', kind: 'papers', title: 'JEE Main 2025 question paper archive',
        issuer: nta, yearFrom: 2025, yearTo: 2025, scope: 'Selected B.Tech, B.Arch and B.Planning papers', availability: 'listed',
        detail: 'NTA lists a selection of examination papers by date and shift. Use the named year as historical practice, not the 2027 format.',
        url: 'https://jeemain.nta.nic.in/question-papers-2025/',
    }),
    resource({
        id: 'jee-advanced-2027-syllabus', exam: 'jee-advanced', kind: 'syllabus', title: 'JEE Advanced 2027 syllabus publication page',
        issuer: advanced, yearFrom: 2027, yearTo: 2027, scope: '2027 syllabus release status', availability: 'pending',
        detail: 'The official syllabus page stated that publication was forthcoming when reviewed. Check the page for updates; no 2027 syllabus file is confirmed here.',
        url: 'https://jeeadv.ac.in/syllabus.html',
    }),
    resource({
        id: 'jee-advanced-archive', exam: 'jee-advanced', kind: 'papers', title: 'JEE Advanced previous question papers',
        issuer: advanced, yearFrom: 2007, yearTo: 2026, scope: 'Paper 1 and Paper 2, with separate AAT papers also listed', availability: 'listed',
        detail: 'The organiser’s archive displays earlier examination paper links, including 2026. English and Hindi links are shown for recent years.',
        url: 'https://jeeadv.ac.in/archive.html',
    }),
    resource({
        id: 'gate-2027-syllabus', exam: 'gate', kind: 'syllabus', title: 'GATE 2027 test paper syllabi',
        issuer: gate, yearFrom: 2027, yearTo: 2027, scope: 'Paper-specific syllabi and codes', availability: 'listed',
        detail: 'Check the syllabus for the exact paper code and any revisions posted by the organiser.',
        url: 'https://gate2027.iitm.ac.in/exam_papers_and_syllabus',
    }),
    resource({
        id: 'gate-2027-pattern', exam: 'gate', kind: 'pattern', title: 'GATE 2027 question paper pattern',
        issuer: gate, yearFrom: 2027, yearTo: 2027, scope: 'Paper-specific exam format', availability: 'page',
        detail: 'Official guidance explains paper types, marking and question distribution. Some papers have distinct arrangements.',
        url: 'https://gate2027.iitm.ac.in/question_paper_pattern',
    }),
    resource({
        id: 'gate-2027-mock', exam: 'gate', kind: 'mock', title: 'GATE 2027 mock interface and RA sample',
        issuer: gate, yearFrom: 2027, yearTo: 2027, scope: 'Listed online interface demonstrations and Robotics & Automation sample', availability: 'listed',
        detail: 'The issuer lists paper-specific mock links and an RA sample. The mocks illustrate the computer interface and are not a prediction of actual questions or paper mix; individual link access is not guaranteed.',
        url: 'https://gate2027.iitm.ac.in/mock_test_links',
    }),
    resource({
        id: 'gate-archive', exam: 'gate', kind: 'papers', title: 'GATE previous papers and answer keys',
        issuer: gate, yearFrom: 2007, yearTo: 2026, scope: 'Bulk papers 2007–2026; year-wise papers with keys 2021–2026', availability: 'listed',
        detail: 'The organiser provides an archive index with bulk and recent year-wise options. Choose the exact paper code and year.',
        url: 'https://gate2027.iitm.ac.in/download',
    }),
    resource({
        id: 'neet-ug-2026-syllabus', exam: 'neet-ug', kind: 'syllabus', title: 'NEET UG 2026 syllabus',
        issuer: nta, yearFrom: 2026, yearTo: 2026, scope: 'Historical 2026 syllabus, not a 2027 confirmation', availability: 'listed',
        detail: 'The official 2026 syllabus notice is available as a historical reference. A 2027 syllabus file was not established during this review.',
        url: 'https://neet.nta.nic.in/document/syllabus-for-neet-ug-2026-examination/',
    }),
    resource({
        id: 'neet-ug-2020-papers', exam: 'neet-ug', kind: 'papers', title: 'NEET UG 2020 question paper archive',
        issuer: nta, yearFrom: 2020, yearTo: 2020, scope: 'Archived language and set-specific question papers', availability: 'listed',
        detail: 'Look for the 2020 entries in the official archive. Do not assume they represent the latest syllabus or marking format.',
        url: 'https://neet.nta.nic.in/archive/',
    }),
    resource({
        id: 'neet-ug-2026-keys', exam: 'neet-ug', kind: 'papers', title: 'NEET UG 2026 re-examination final keys',
        issuer: nta, yearFrom: 2026, yearTo: 2026, scope: 'Final answer key for the 2026 re-examination', availability: 'listed',
        detail: 'The documents index lists the final key for the 2026 re-examination. This is a key, not a verified complete question paper archive.',
        url: 'https://neet.nta.nic.in/documents/',
    }),
    resource({
        id: 'cuet-ug-2026-syllabus', exam: 'cuet-ug', kind: 'syllabus', title: 'CUET UG 2026 subject syllabi',
        issuer: nta, yearFrom: 2026, yearTo: 2026, scope: 'Historical undergraduate language, domain and aptitude papers', availability: 'listed',
        detail: 'NTA’s 2026 subject index identifies paper codes and specifications. Check a newly issued 2027 syllabus separately.',
        url: 'https://cuet.nta.nic.in/cuetug-2026-syllabus/',
    }),
    resource({
        id: 'cuet-pg-2027-syllabus', exam: 'cuet-pg', kind: 'syllabus', title: 'CUET PG 2027 subject syllabi',
        issuer: nta, yearFrom: 2027, yearTo: 2027, scope: 'Postgraduate paper codes, including subject-specific syllabus links', availability: 'listed',
        detail: 'NTA lists the 2027 postgraduate syllabus documents. Match the paper code to the programme and university; this is distinct from CUET UG.',
        url: 'https://nta.gov.in/exams/cuet-pg/',
    }),
    resource({
        id: 'clat-2027-ug-syllabus', exam: 'clat', kind: 'syllabus', title: 'CLAT 2027 undergraduate syllabus',
        issuer: clat, yearFrom: 2027, yearTo: 2027, scope: 'UG law entrance cycle 2027', availability: 'page',
        detail: 'Official subject-area syllabus and preparation guidance for undergraduate applicants.',
        url: 'https://consortiumofnlus.ac.in/clat-2027/ug-syllabus.html',
    }),
    resource({
        id: 'clat-2027-ug-format', exam: 'clat', kind: 'pattern', title: 'CLAT 2027 UG question paper format',
        issuer: clat, yearFrom: 2027, yearTo: 2027, scope: 'UG question format and approximate weightage', availability: 'page',
        detail: 'Read the format and approximate subject distribution for this cycle. This page is not itself a sample question paper.',
        url: 'https://consortiumofnlus.ac.in/clat-2027/ug-question-format.html',
    }),
    resource({
        id: 'clat-2027-pg-format', exam: 'clat', kind: 'pattern', title: 'CLAT 2027 PG question paper format',
        issuer: clat, yearFrom: 2027, yearTo: 2027, scope: 'Postgraduate LL.M. exam format and subject coverage', availability: 'page',
        detail: 'The official PG format page lists law subject areas and exam structure separately from the UG specification.',
        url: 'https://consortiumofnlus.ac.in/clat-2027/pg-question-format.html',
    }),
    resource({
        id: 'clat-2027-ug-mock2', exam: 'clat', kind: 'mock', title: 'CLAT 2027 UG mock 2',
        issuer: clat, yearFrom: 2027, yearTo: 2027, scope: 'Issuer-hosted UG sample/mock paper 2', availability: 'pdf',
        detail: 'An official mock PDF was identified on the Consortium domain. This is the issuer’s practice material, not an AdmissionSathi test or a guarantee of exam content.',
        url: 'https://consortiumofnlus.ac.in/clat-2027/mock/CLAT_2027_UG_Mock_2.pdf',
    }),
    resource({
        id: 'clat-2027-pg-mock2', exam: 'clat', kind: 'mock', title: 'CLAT 2027 PG mock 2',
        issuer: clat, yearFrom: 2027, yearTo: 2027, scope: 'Issuer-hosted PG sample/mock paper 2', availability: 'pdf',
        detail: 'A distinct postgraduate mock PDF was identified on the Consortium domain. Open it at the issuer; no copy or answer explanation is hosted here.',
        url: 'https://consortiumofnlus.ac.in/clat-2027/mock/CLAT_2027_PG_Mock_2.pdf',
    }),
    resource({
        id: 'ailet-2027-ug-pattern', exam: 'ailet', kind: 'pattern', title: 'AILET 2027 B.A. LL.B. exam details',
        issuer: ailet, yearFrom: 2027, yearTo: 2027, scope: 'UG law exam details', availability: 'page',
        detail: 'NLU Delhi’s programme page describes the undergraduate examination sections and related instructions.',
        url: 'https://nationallawuniversitydelhi.in/ballb/exam-details.html',
    }),
    resource({
        id: 'ailet-2027-pg-pattern', exam: 'ailet', kind: 'pattern', title: 'AILET 2027 LL.M. exam details',
        issuer: ailet, yearFrom: 2027, yearTo: 2027, scope: 'Postgraduate law examination details', availability: 'page',
        detail: 'The university describes the LL.M. examination separately from the undergraduate examination.',
        url: 'https://nationallawuniversitydelhi.in/llm/exam-details.html',
    }),
    resource({
        id: 'ailet-2027-ug-papers', exam: 'ailet', kind: 'papers', title: 'AILET 2027 UG booklets and final answer keys',
        issuer: ailet, yearFrom: 2027, yearTo: 2027, scope: 'Already-held December 2026 exam, admission cycle 2027; UG series A–D', availability: 'listed',
        detail: 'NLU Delhi lists question booklet and answer-key links for four series, with final keys distinct from provisional keys.',
        url: 'https://nationallawuniversitydelhi.in/ballb/answer-key.html',
    }),
    resource({
        id: 'ailet-2027-pg-papers', exam: 'ailet', kind: 'papers', title: 'AILET 2027 PG booklets and final answer keys',
        issuer: ailet, yearFrom: 2027, yearTo: 2027, scope: 'Already-held December 2026 exam, admission cycle 2027; PG series A–D', availability: 'listed',
        detail: 'The LL.M. answer-key page separately identifies booklets and final keys for the postgraduate paper series.',
        url: 'https://nationallawuniversitydelhi.in/llm/answer-key.html',
    }),
    resource({
        id: 'xat-2027-pattern', exam: 'xat', kind: 'pattern', title: 'XAT 2027 official examination overview',
        issuer: xat, yearFrom: 2027, yearTo: 2027, scope: '2027 entrance exam sections and issuer updates', availability: 'page',
        detail: 'XLRI’s exam page describes the examination and publishes updates. Use the latest issuer notice where guidance differs from an earlier bulletin.',
        url: 'https://xatonline.in/',
    }),
    resource({
        id: 'xat-archive', exam: 'xat', kind: 'papers', title: 'XAT 2018–2024 previous paper links',
        issuer: xat, yearFrom: 2018, yearTo: 2024, scope: 'Historical paper links on page 24 of the 2027 bulletin', availability: 'listed',
        detail: 'XLRI’s 2027 bulletin identifies links for each listed historical year. Individual historical links may change and have not all been opened.',
        url: 'https://www.xatonline.in/assets/pdf/xat-bulletin-2027.pdf#page=24',
    }),
];

export function examResourceEdition(resource: ExamResource): ExamResourceEdition {
    return resource.yearTo === 2027 ? '2027' : 'historical';
}

export function examResourceYearLabel(resource: ExamResource): string {
    const years = resource.yearFrom === resource.yearTo ? String(resource.yearFrom) : resource.yearFrom + '–' + resource.yearTo;
    return examResourceEdition(resource) === '2027' ? years + ' cycle' : 'Historical ' + years;
}

export type ExamResourceFilters = {
    query?: string;
    exam?: ExamResourceExam | '';
    kind?: ExamResourceKind | '';
    edition?: ExamResourceEdition | '';
};

const tokenize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);

export function filterOfficialExamResources(filters: ExamResourceFilters = {}): ExamResource[] {
    const terms = tokenize((filters.query ?? '').slice(0, 160));
    return OFFICIAL_EXAM_RESOURCES.filter((resource) => {
        if (filters.exam && resource.exam !== filters.exam) return false;
        if (filters.kind && resource.kind !== filters.kind) return false;
        if (filters.edition && examResourceEdition(resource) !== filters.edition) return false;
        const text = tokenize([
            resource.title, EXAM_RESOURCE_EXAMS[resource.exam], resource.issuer, resource.scope,
            resource.detail, EXAM_RESOURCE_KINDS[resource.kind], EXAM_RESOURCE_AVAILABILITY[resource.availability], examResourceYearLabel(resource),
        ].join(' ')).join(' ');
        return terms.every(term => {
            if (/^20\d{2}$/.test(term)) {
                const year = Number(term);
                return year >= resource.yearFrom && year <= resource.yearTo;
            }
            return text.includes(term);
        });
    });
}
