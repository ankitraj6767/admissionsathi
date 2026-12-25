'use server';

import { predictorLeadSchema, predictorRunSchema } from '@/schemas/predictor.schema';
import {
    getPredictionSessionSummary,
    linkLeadToPredictionSession,
    reservePredictionLead,
    runPrediction,
    PredictorDatasetUnavailableError,
    PredictorMetricInvalidError,
    type PredictionResult,
} from '@/services/predictor.service';
import { createLeadFromForm } from '@/services/lead.service';
import { predictionSessionAccess, predictionLeadCaptureKey } from '@/lib/prediction-session-access';
import { getCurrentActor } from '@/lib/auth/session';
import { RATE_LIMITS, rateLimit } from '@/lib/rate-limit';
import { NotFoundError, fail, runAction, succeed } from '@/lib/action-helpers';
import type { ActionResult } from '@/types/common';

/** Runs a predictor and returns the probability bands. */
export async function runPredictorAction(input: unknown): Promise<ActionResult<PredictionResult>> {
    return runAction({ action: 'predictor.run' }, async () => {
        const data = predictorRunSchema.parse(input);

        const limited = await rateLimit(RATE_LIMITS.predictorRun);
        if (!limited.success) {
            return fail(
                `Too many predictions from this device. Try again in ${Math.ceil(limited.retryAfterSeconds / 60)} minute(s).`,
                'RATE_LIMITED',
            );
        }

        const actor = await getCurrentActor();
        let result: PredictionResult | null;
        try {
            result = await runPrediction(data, actor?.id);
        } catch (error) {
            if (error instanceof PredictorDatasetUnavailableError) return fail(error.message, 'CONFLICT');
            if (error instanceof PredictorMetricInvalidError) return fail(error.message, 'VALIDATION', { metricValue: [error.message] });
            throw error;
        }
        if (!result) throw new NotFoundError('Predictor not found or not published.');

        if (result.rows.length === 0) {
            return succeed(
                result,
                'No historical matches for these inputs. Try widening the branch, quota or round filters.',
            );
        }

        return succeed(result, `${result.totalMatched} matching options found.`);
    });
}

/** Captures a lead against a completed prediction session. */
export async function savePredictorLeadAction(
    input: unknown,
): Promise<ActionResult<{ reference: string }>> {
    return runAction({ action: 'predictor.lead' }, async () => {
        const data = predictorLeadSchema.parse(input);

        const actor = await getCurrentActor();
        const access = predictionSessionAccess(actor?.id, data.guestProof);
        const unavailable = () => new NotFoundError('Prediction session unavailable or expired. Please run the predictor again.');
        if (!access) throw unavailable();

        const limited = await rateLimit({ key: 'predictor:lead', limit: 8, windowSeconds: 600 });
        if (!limited.success) return fail('Too many follow-up requests. Try again in a few minutes.', 'RATE_LIMITED');
        const session = await getPredictionSessionSummary(data.sessionId, access);
        if (!session) throw unavailable();
        if (session.resultCount < 1) return fail('There are no result rows to send. Run the predictor with different inputs first.', 'VALIDATION');

        // Never use the client-supplied retry key as a CRM key. The server
        // binds a single contact to a single authorized session instead.
        const captureKey = predictionLeadCaptureKey(session.id, data.phone, data.email);
        if (!await reservePredictionLead(session.id, access, captureKey)) {
            return fail('This result has another pending or completed request. Retry with the original contact details or run the predictor again.', 'CONFLICT');
        }

        const leadInput = {
            name: data.name,
            phone: data.phone,
            email: data.email || '',
            consent: data.consent,
            source: 'predictor_submission' as const,
            sourceDetail: session.predictorSlug,
            idempotencyKey: captureKey,
            courseInterest: '',
            preferredTime: '',
            stateId: '',
            cityId: '',
            message: `Predictor: ${session.predictorSlug} • ${session.resultCount} results`,
            userId: access.kind === 'owner' ? access.userId : undefined,
            predictionSessionId: session.id,
        };
        // A parallel retry may race the unique lead key. Re-read using the
        // identical authorized binding once; never issue a different request.
        const { lead } = await createLeadFromForm(leadInput).catch(async (error: unknown) => {
            if ((error as { code?: number })?.code !== 11000) throw error;
            return createLeadFromForm(leadInput);
        });
        const linked = await linkLeadToPredictionSession(session.id, access, captureKey, String(lead._id));
        if (!linked) return fail('Could not confirm that your result list was linked. Retry with the same contact details.', 'CONFLICT');

        return succeed({ reference: lead.reference }, 'Request recorded for this result list. A response or appointment is not guaranteed.');
    });
}
