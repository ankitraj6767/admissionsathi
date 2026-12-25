import { MongoClient } from 'mongodb';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const demoNotice = 'Demonstration data — figures shown are illustrative samples for development and must be replaced with verified information before production use.';
const demoMarkerRegex = new RegExp(demoNotice.replace(/[.*+?^\$\{\}()|[\]\\]/g, '\\$&'));
const publicRecord = { status: 'published', isDeleted: { $ne: true } };
const activeRecord = { status: 'active' };
const officialNirf = /^https:\/\/www\.nirfindia\.org\/Rankings\//;
const https = /^https:\/\//i;
const recordedNumber = { $type: 'number' };
const exactDemoLenders = [
    ['bharat-sampann-bank','Bharat Sampann Bank'],
    ['sethu-cooperative-bank','Sethu Cooperative Bank'],
    ['meridian-private-bank','Meridian Private Bank'],
    ['nexora-finance','Nexora Finance'],
    ['vidyakosh-capital','Vidyakosh Capital'],
    ['campuspay-fintech','CampusPay Fintech'],
    ['anantam-education-finance','Anantam Housing & Education Finance'],
    ['globaled-lenders','GlobalEd Lenders'],
].map(([slug,name])=>({slug,name}));

export const AUDIT_SECTIONS = [
    { collection: 'colleges', counts: {
        published: publicRecord,
        exactDemoMarker: { dataSourceNote: demoNotice },
        withHttpsWebsite: { ...publicRecord, 'contact.website': https },
        withNirfSourceNote: { ...publicRecord, dataSourceNote: /https:\/\/www\.nirfindia\.org\/Rankings\// },
        recordedMinimumFee: { ...publicRecord, 'feeRange.min': recordedNumber },
        recordedAveragePackage: { ...publicRecord, 'placement.averagePackage': recordedNumber },
        withRecordedReviewCount: { ...publicRecord, 'rating.count': { $gt: 0 } },
    }},
    { collection: 'collegecourses', counts: {
        active: activeRecord,
        programmeSourceRecorded: { ...activeRecord, 'provenance.programmeSourceUrl': https, 'provenance.retrievedOn': { $type: 'string' } },
        feeSchedulePresent: { ...activeRecord, 'feeEvidence.0': { $exists: true } },
        scalarAnnualFeeRecorded: { ...activeRecord, annualFee: recordedNumber },
    }},
    { collection: 'courses', counts: {
        published: publicRecord,
        exactIllustrativeSalaryNote: { 'averageSalary.note': 'Illustrative demonstration range.' },
    }},
    { collection: 'rankings', counts: {
        active: activeRecord,
        exactDemoPublisher: { publisher: 'NIRF (demonstration data)' },
        nirfSourceLinkRecorded: { ...activeRecord, publisher: 'NIRF', sourceUrl: officialNirf },
        sourceRetrievalDateRecorded: { ...activeRecord, sourceUrl: https, sourceRetrievedAt: { $type: 'date' } },
    }},
    { collection: 'exams', counts: {
        published: publicRecord,
        exactIllustrativeFeeNote: { 'applicationFee.note': 'Indicative demonstration fee. Confirm on the official portal.' },
    }},
    { collection: 'examdates', counts: {
        active: activeRecord,
        explicitSourceLinkRecorded: { ...activeRecord, sourceUrl: https },
        legacyIssuerLinkRecorded: { ...activeRecord, description: /Issuer: https:\/\// },
        tentative: { ...activeRecord, isTentative: true },
    }},
    { collection: 'scholarships', counts: {
        published: publicRecord,
        sourceLinkRecorded: { ...publicRecord, sourceUrl: https },
        sourceRetrievalDateRecorded: { ...publicRecord, sourceUrl: https, sourceRetrievedAt: { $type: 'date' } },
        applicationLinkRecorded: { ...publicRecord, applicationUrl: https },
        deadlineRecorded: { ...publicRecord, applicationDeadline: { $type: 'date' } },
    }},
    { collection: 'loanproviders', counts: {
        published: publicRecord,
        exactDemoIdentityOrMarker: { $or: [...exactDemoLenders, { detailsHtml: demoMarkerRegex }] },
        applicationLinkRecorded: { ...publicRecord, applyUrl: https },
    }},
    { collection: 'predictordatasets', counts: {
        canonicalDemoFileAndMarker: { sourceNote: demoNotice, sourceFileName: /-demo\.csv$/ },
    }},
    { collection: 'resources', counts: {
        published: publicRecord,
        exactDemoWebinarLink: { externalUrl: 'https://meet.example.com/admission-sathi-demo-webinar' },
    }},
];

/** Counts only. Do not retrieve document content, user accounts, leads, or PII. */
export async function auditPublicCatalogue(db) {
    const result={};
    for(const {collection,counts} of AUDIT_SECTIONS) {
        const values={};
        for(const [field,filter] of Object.entries(counts)) {
            values[field]=await db.collection(collection).countDocuments(filter,{maxTimeMS:8000});
        }
        result[collection]=values;
    }
    return result;
}

async function main() {
    const args=process.argv.slice(2);
    if(args.length!==1||!/^--database=[A-Za-z0-9_-]+$/.test(args[0])||!process.env.MONGODB_URI) {
        throw new Error('Explicit --database=NAME and temporary authorized MONGODB_URI are required. This command is read-only.');
    }
    const database=args[0].slice('--database='.length);
    const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:15000});
    try {
        await client.connect();
        const counts=await auditPublicCatalogue(client.db(database));
        console.log(JSON.stringify({
            mode:'read-only counts',
            checkedAt:new Date().toISOString(),
            counts,
            limitations:'A recorded link, numeric field or legacy issuer description is not independent verification. Exact demo fingerprints are narrow review signals, not evidence that all other records are accurate. No private student/CRM records were read.',
        },null,2));
    } finally {await client.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
    main().catch(error=>{
        const message=(error instanceof Error?error.message:'Unknown error').replace(/mongodb(?:\+srv)?:\/\/[^\s'"]+/gi,'[redacted database connection]');
        console.error('Catalogue audit did not complete: '+message);
        process.exitCode=1;
    });
}
