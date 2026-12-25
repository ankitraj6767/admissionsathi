import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getCurrentActor } from '@/lib/auth/session';
import { RATE_LIMITS, rateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import { resolveAiSession } from '@/lib/ai-session-access';
import { assistantAnswerMode, redactAssistantSecrets, safeAssistantCitations, safeAssistantTextStream } from '@/lib/assistant-citation-safety';
import { saveConversationTurn, streamAssistant } from '@/services/ai.service';
import { recordAnalyticsEvent } from '@/services/analytics-collector.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
    question: z.string().min(1).max(600),
    sessionId: z.string().max(80).optional(),
    sessionProof: z.string().max(80).optional(),
    anonymousId: z.string().max(80).optional(),
    consent: z.boolean().optional(),
    history: z
        .array(
            z.object({
                role: z.enum(['user', 'assistant']),
                content: z.string().max(4000),
            }),
        )
        .max(12)
        .optional(),
});

/**
 * Streaming assistant endpoint.
 *
 * A Route Handler rather than a Server Action because the response is streamed
 * token-by-token to keep the UI responsive. Retrieval, moderation and provider
 * selection all live in `ai.service` so nothing model-related runs client-side.
 */
export async function POST(request: NextRequest) {
    let payload: z.infer<typeof bodySchema>;
    try {
        payload = bodySchema.parse(await request.json());
    } catch {
        return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const actor = await getCurrentActor();
    const limited = await rateLimit({ ...RATE_LIMITS.aiChat, identifier: actor?.id });
    if (!limited.success) {
        return NextResponse.json(
            {
                error: `You have reached the question limit. Please try again in about ${Math.ceil(
                    limited.retryAfterSeconds / 60,
                )} minute(s), or book a free counselling session.`,
            },
            { status: 429, headers: { 'Retry-After': String(limited.retryAfterSeconds) } },
        );
    }

    const question = redactAssistantSecrets(payload.question);
    let result: Awaited<ReturnType<typeof streamAssistant>>;
    let session: ReturnType<typeof resolveAiSession>;
    try {
        session = resolveAiSession({ sessionId: payload.sessionId, sessionProof: payload.sessionProof,
            userId: actor?.id, anonymousId: payload.anonymousId });
        result = await streamAssistant({
            question,
            // A rejected or legacy continuation cannot carry old browser
            // history into a new account/guest thread.
            history: session.continued ? payload.history?.map(message => ({ ...message, content: redactAssistantSecrets(message.content) })) : undefined,
            sessionId: session.access.sessionId,
            userId: actor?.id,
            anonymousId: payload.anonymousId,
            consentGiven: payload.consent ?? false,
            abortSignal: request.signal,
        });
    } catch {
        logger.error('ai.chat_failed');
        return NextResponse.json(
            { error: 'The assistant is unavailable right now. Please try again shortly.' },
            { status: 503 },
        );
    }

    const sources = safeAssistantCitations(result.sources);
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
            const send = (event: string, data: unknown) => {
                controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
            };

            send('meta', {
                sessionId: session.access.sessionId,
                sessionProof: session.proof,
                restarted: session.restarted,
                provider: result.provider,
                grounded: result.grounded,
            });

            let answer = '';
            let completed = false;
            try {
                for await (const text of safeAssistantTextStream(result.textStream)) {
                    answer += text;
                    send('delta', { text });
                }

                if (!answer.trim()) throw new Error('Assistant returned no answer.');
                const completion = result.completion ?? { provider: result.provider, model: result.model,
                    mode: assistantAnswerMode(result.provider, result.grounded) };
                send('sources', { sources });
                send('done', { sessionId: session.access.sessionId, mode: completion.mode });
                completed = true;
            } catch {
                logger.error('ai.response_stream_failed');
                if (!request.signal.aborted) send('error', { message: 'The answer was interrupted. Please try again.' });
            } finally {
                if (completed && answer.trim() && !request.signal.aborted) {
                    // Finish the best-effort scoped write before closing the
                    // stream rather than losing it after a serverless return.
                    if (payload.consent === true) await saveConversationTurn({
                        access: session.access,
                        consentGiven: true,
                        question,
                        answer,
                        sources,
                        provider: result.completion?.provider ?? result.provider,
                        model: result.completion?.model ?? result.model,
                    });

                    void recordAnalyticsEvent({
                        name: 'ai_question_asked',
                        path: '/ai-assistant',
                        userId: actor?.id,
                        anonymousId: payload.anonymousId,
                        sessionId: session.access.sessionId,
                        properties: {
                            provider: result.completion?.provider ?? result.provider,
                            grounded: result.grounded,
                            sourceCount: sources.length,
                        },
                    });
                }

                controller.close();
            }
        },
    });

    return new Response(stream, {
        headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-store, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no',
        },
    });
}
