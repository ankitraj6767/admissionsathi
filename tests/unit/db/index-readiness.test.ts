import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { previewReadinessIndexes } from '@/db/migrations/index-preview';

describe('offline additive index readiness', () => {
    it('reports the exact compound keys and ordering declared for reviewed query paths', () => {
        const actual = Object.fromEntries(previewReadinessIndexes().map((index) => [index.name, Object.entries(index.key)]));
        expect(actual).toEqual({
            directory_relevance_v1: [['status', 1], ['isFeatured', -1], ['ranking.nirfOverall', 1], ['rating.overall', -1]],
            directory_rank_v1: [['status', 1], ['ranking.nirfOverall', 1]],
            admin_college_default_order_v1: [['updatedAt', -1], ['_id', 1]],
            college_programmes_active_v1: [['college', 1], ['status', 1], ['level', 1], ['courseName', 1]],
            directory_default_v1: [['status', 1], ['displayOrder', 1], ['isFeatured', -1], ['collegeCount', -1]],
            admin_course_default_order_v1: [['displayOrder', 1], ['_id', 1]],
            upcoming_exam_dates_v1: [['status', 1], ['startDate', 1]],
            admin_exam_default_order_v1: [['displayOrder', 1], ['_id', 1]],
            recent_phone_duplicate_v1: [['phoneNormalized', 1], ['createdAt', -1]],
            crm_recent_stable_v1: [['createdAt', -1], ['_id', -1]],
            counsellor_reservation_window_v1: [['counsellor', 1], ['status', 1], ['scheduledAt', 1]],
            student_booking_history_v1: [['user', 1], ['scheduledAt', -1]],
        });
    });

    it('never connects while listing declarations and never reports credentials or document values', () => {
        expect(mongoose.connection.readyState).toBe(0);
        const report = previewReadinessIndexes();
        expect(report).toHaveLength(12);
        expect(new Set(report.map((index) => `${index.collection}.${index.name}`)).size).toBe(report.length);
        for (const entry of report) {
            expect(Object.keys(entry)).toEqual(['model', 'collection', 'name', 'key', 'query']);
            const keys = Object.entries(entry.key);
            const declared = mongoose.models[entry.model].schema.indexes();
            expect(declared.filter(([key]) => JSON.stringify(Object.entries(key)) === JSON.stringify(keys))).toHaveLength(1);
        }
        expect(mongoose.connection.readyState).toBe(0);
    });
});
