/* eslint-disable no-console */
import '@/db/load-script-env';
import { connectToDatabase, disconnectFromDatabase, mongoose } from '@/db/connect';
import '@/db/models';
import { requireDemoSeedConfiguration } from './seed-safety';
import {
    log,
    resetDatabase,
    seedCommunicationTemplates,
    seedForms,
    seedGeo,
    seedHomepageSections,
    seedNavigation,
    seedRolesAndPermissions,
    seedSettings,
    seedStaticPages,
    seedUsers,
} from './seed-core';
import {
    recomputeCounters,
    seedCategories,
    seedColleges,
    seedCourses,
    seedExams,
} from './seed-catalog';
import {
    seedContent,
    seedCounsellors,
    seedFinance,
    seedPredictors,
    seedSampleLeads,
} from './seed-modules';
import { STATE_SEEDS } from './data/geo.data';

/**
 * Development seed script.
 *
 * Usage:
 *   npm run db:seed          # demonstration seed (destructive)
 *   npm run db:seed:fresh    # clear all collections first
 *
 * Every record inserted here is demonstration data. Fees, cut-offs, rankings,
 * ratings and placement figures are illustrative samples and must be replaced
 * with verified information before production use.
 */
async function main() {
    const credentials = requireDemoSeedConfiguration(process.env);
    mongoose.set('debug', false);
    const fresh = process.argv.includes('--fresh');
    const started = Date.now();

    console.log('\n🌱  Admission Sathi — seeding demonstration data\n');
    await connectToDatabase();
    log('Connected to MongoDB');

    if (fresh) {
        console.log('\n▸ Resetting collections');
        await resetDatabase();
    }

    console.log('\n▸ Access control');
    await seedRolesAndPermissions();
    const adminId = await seedUsers(credentials);

    console.log('\n▸ Platform configuration');
    await seedSettings(adminId);
    await seedHomepageSections(adminId);
    await seedNavigation(adminId);
    await seedStaticPages(adminId);
    await seedCommunicationTemplates(adminId);
    await seedForms(adminId);

    console.log('\n▸ Geography');
    const { stateIdBySlug, cityIdBySlug } = await seedGeo(adminId, STATE_SEEDS);

    console.log('\n▸ Catalogue');
    const categoryIdBySlug = await seedCategories(adminId);
    const examIdBySlug = await seedExams(adminId, categoryIdBySlug);
    const courseIdBySlug = await seedCourses(adminId, categoryIdBySlug, examIdBySlug);
    const collegeIdBySlug = await seedColleges(adminId, {
        cityIdBySlug,
        categoryIdBySlug,
        courseIdBySlug,
        examIdBySlug,
    });

    console.log('\n▸ Modules');
    await seedPredictors(adminId, { examIdBySlug });
    await seedFinance(adminId, { courseIdBySlug, stateIdBySlug });
    await seedCounsellors(adminId, { categoryIdBySlug, stateIdBySlug });
    await seedContent(adminId, { examIdBySlug, collegeIdBySlug, courseIdBySlug, stateIdBySlug });
    await seedSampleLeads(adminId);

    console.log('\n▸ Post-processing');
    await recomputeCounters();

    console.log(`\n✅  Seed complete in ${((Date.now() - started) / 1000).toFixed(1)}s\n`);
    console.log('   Admin login:   ', credentials.adminEmail);
    console.log('   Student login: ', credentials.studentEmail);
    console.log('   Staff logins:  content@ / colleges@ / exams@ / predictors@ / leads@ / finance@ / support@ / analyst@admissionsathi.org (development accounts only)');
    console.log('\n   ⚠️  All seeded records are demonstration data. Replace before production use.\n');

    await disconnectFromDatabase();
    process.exit(0);
}

main().catch(async (error) => {
    console.error('\n❌  Demo seed failed. Check the database target, seed configuration and connection.');
    if (error instanceof Error && /^(Demo |Demonstration |SEED_)/.test(error.message)) console.error(error.message);
    await disconnectFromDatabase().catch(() => undefined);
    process.exit(1);
});
