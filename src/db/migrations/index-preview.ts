import { College, CollegeCourse } from '@/db/models/college.model';
import { Course } from '@/db/models/course.model';
import { Exam, ExamDate } from '@/db/models/exam.model';
import { Lead } from '@/db/models/lead.model';
import { CounsellingBooking } from '@/db/models/counselling.model';

/** Offline only. These models are registered in memory; this module never connects. */
const plan = [
    [College, 'directory_relevance_v1', 'college.repository:listColleges (relevance)'],
    [College, 'directory_rank_v1', 'college.repository:listColleges (ranking), listRankedCollegeLinks'],
    [College, 'admin_college_default_order_v1', 'admin.repository:paginateAdminDocs (college default order)'],
    [CollegeCourse, 'college_programmes_active_v1', 'college.repository:listCollegeCourses, countActiveCollegeCourses'],
    [Course, 'directory_default_v1', 'course.repository:listCourses (default)'],
    [Course, 'admin_course_default_order_v1', 'admin.repository:paginateAdminDocs (course default order)'],
    [ExamDate, 'upcoming_exam_dates_v1', 'exam.repository:listUpcomingExamDates'],
    [Exam, 'admin_exam_default_order_v1', 'admin.repository:paginateAdminDocs (exam default order)'],
    [Lead, 'recent_phone_duplicate_v1', 'lead.repository:findRecentDuplicate'],
    [Lead, 'crm_recent_stable_v1', 'lead.repository:listLeads, listLeadsForExport, leadBoardColumns'],
    [CounsellingBooking, 'counsellor_reservation_window_v1', 'booking-reservation.repository:overlappingBookingFilter and daily capacity'],
    [CounsellingBooking, 'student_booking_history_v1', 'counsellor.repository:listBookingsForUser, listBookingsForUserExport'],
] as const;

export function previewReadinessIndexes() {
    return plan.map(([model, name, query]) => {
        const matches = model.schema.indexes().filter(([, options]) => options.name === name);
        if (matches.length !== 1) throw new Error(`Expected exactly one declared index ${model.modelName}.${name}`);
        const [key, options] = matches[0];
        // All wave-one proposals must be additive, non-unique, ordinary B-tree indexes.
        // No TTL, partial-filter, hidden, sparse, collation or text semantics.
        if (Object.values(key).some((value) => value !== 1 && value !== -1)
            || Object.keys(options).some((option) => !['name', 'background'].includes(option))) {
            throw new Error(`Unexpected index semantics in ${model.modelName}.${name}`);
        }
        return {
            model: model.modelName,
            collection: model.collection.name,
            name,
            key,
            query,
        };
    });
}
