'use client';

import { useCallback, useRef, useState } from 'react';
import { getAnonymousId } from '@/lib/analytics/client';
import type { AiSource } from '@/services/ai.service';
import { isAssistantAnswerMode, redactAssistantSecrets, safeAssistantCitations, type AssistantAnswerMode } from '@/lib/assistant-citation-safety';
import { stageAssistantQuestion } from '@/lib/assistant-handoff';

/**
 * Single source of truth for the browser side of the assistant.
 *
 * Both the compact homepage composer and the full `/ai-assistant` page speak the
 * same contract: the composer only builds the hand-off link, the full page owns
 * the streamed conversation. Keeping the limits and the URL builder here means a
 * change to the API contract cannot drift between the two entry points.
 */
export const MIN_QUESTION_LENGTH = 3;
export const MAX_QUESTION_LENGTH = 600;

/** Hand-off link used by every compact entry point (homepage panel, nav, CTAs). */
export function buildAssistantHref(question: string): string {
    return stageAssistantQuestion(question);
}

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    sources: AiSource[];
    mode?: AssistantAnswerMode;
    /** True while deltas are still arriving, so the UI can show a caret. */
    streaming: boolean;
}

export type AiChatStatus = 'idle' | 'thinking' | 'streaming' | 'error';

export interface AiChatError {
    message: string;
    /** Set when the API refused the question because of the rate limit. */
    rateLimited: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function anonymousId(): string | undefined {
    try { return getAnonymousId() || undefined; } catch { return undefined; }
}

function messageId(): string {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseEvent(block: string): { event: string; data: unknown } | null {
    const lines = block.split('\n');
    const eventLine = lines.find((line) => line.startsWith('event:'));
    const dataLine = lines.find((line) => line.startsWith('data:'));
    if (!eventLine || !dataLine) return null;
    try {
        return {
            event: eventLine.slice(6).trim(),
            data: JSON.parse(dataLine.slice(5).trim()) as unknown,
        };
    } catch {
        return null;
    }
}

export interface UseAiChatResult {
    messages: ChatMessage[];
    status: AiChatStatus;
    error: AiChatError | null;
    /** Account/guest continuation could not be verified; a fresh thread was started. */
    restarted: boolean;
    /** True when the last answer could not be grounded in platform content. */
    uncertain: boolean;
    isBusy: boolean;
    ask: (question: string) => Promise<void>;
    reset: () => void;
}

/**
 * Streams an answer from `/api/ai/chat`.
 *
 * The endpoint returns server-sent events (`meta` → `delta`* → `sources` → `done`),
 * so we read the body as a stream rather than awaiting JSON: the first words show
 * up while the rest is still being written.
 */
export function useAiChat(options: { consent?: boolean } = {}): UseAiChatResult {
    const consent = options.consent ?? false;
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [status, setStatus] = useState<AiChatStatus>('idle');
    const [error, setError] = useState<AiChatError | null>(null);
    const [uncertain, setUncertain] = useState(false);
    const [restarted, setRestarted] = useState(false);
    const sessionIdRef = useRef<string | undefined>(undefined);
    // Capability is intentionally in-memory only (no URL, analytics or storage).
    const sessionProofRef = useRef<string | undefined>(undefined);
    const busyRef = useRef(false);

    const reset = useCallback(() => {
        if (busyRef.current) return;
        setMessages([]);
        setStatus('idle');
        setError(null);
        setUncertain(false);
        setRestarted(false);
        sessionIdRef.current = undefined;
        sessionProofRef.current = undefined;
    }, []);

    const ask = useCallback(
        async (question: string) => {
            const clean = redactAssistantSecrets(question.trim().slice(0, MAX_QUESTION_LENGTH)).slice(0, MAX_QUESTION_LENGTH);
            if (clean.length < MIN_QUESTION_LENGTH || busyRef.current) return;

            busyRef.current = true;
            setError(null);
            setUncertain(false);
            setStatus('thinking');

            const userMessageId = messageId();
            const assistantId = messageId();
            const history = messages.slice(-6).map((message) => ({
                role: message.role,
                content: redactAssistantSecrets(message.content).slice(0, 4000),
            }));

            setMessages((prev) => [
                ...prev,
                { id: userMessageId, role: 'user', content: clean, sources: [], streaming: false },
                { id: assistantId, role: 'assistant', content: '', sources: [], streaming: true },
            ]);

            const finish = (failure?: AiChatError) => {
                busyRef.current = false;
                setMessages((prev) =>
                    prev.map((message) =>
                        message.id === assistantId ? { ...message, streaming: false } : message,
                    ),
                );
                if (failure) {
                    setError(failure);
                    setStatus('error');
                } else {
                    setStatus('idle');
                }
            };

            try {
                const response = await fetch('/api/ai/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        question: clean,
                        sessionId: sessionIdRef.current,
                        sessionProof: sessionProofRef.current,
                        anonymousId: anonymousId(),
                        consent,
                        history,
                    }),
                });

                if (!response.ok || !response.body) {
                    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
                    const rateLimited = response.status === 429;
                    setMessages((prev) => prev.filter((message) => message.id !== assistantId));
                    finish({
                        rateLimited,
                        message:
                            (typeof payload?.error === 'string' ? redactAssistantSecrets(payload.error).slice(0, 200) : undefined) ??
                            (rateLimited
                                ? 'You have asked a lot of questions in a short time. Please try again shortly, or talk to a counsellor.'
                                : 'The assistant could not answer right now. Please try again in a moment.'),
                    });
                    return;
                }

                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let buffer = '';
                let grounded = false;
                let receivedMeta = false;
                let receivedDone = false;
                let answer = '';
                let citations: AiSource[] = [];
                let mode: AssistantAnswerMode | undefined;

                while (true) {
                    const { value, done } = await reader.read();
                    if (done) {
                        buffer += decoder.decode();
                        break;
                    }
                    buffer += decoder.decode(value, { stream: true });
                    const blocks = buffer.split('\n\n');
                    buffer = blocks.pop() ?? '';
                    if (buffer.length > 64_000) throw new Error('Invalid assistant event.');

                    for (const block of blocks) {
                        if (block.length > 64_000) throw new Error('Invalid assistant event.');
                        const parsed = parseEvent(block);
                        if (!parsed || !isRecord(parsed.data) || receivedDone) throw new Error('Invalid assistant event.');
                        const data = parsed.data;

                        if (parsed.event === 'meta') {
                            if (receivedMeta || typeof data.sessionId !== 'string' || data.sessionId.length > 80 ||
                                typeof data.sessionProof !== 'string' || data.sessionProof.length > 80) {
                                throw new Error('Invalid assistant session.');
                            }
                            receivedMeta = true;
                            sessionIdRef.current = data.sessionId;
                            sessionProofRef.current = data.sessionProof;
                            if (data.restarted === true) {
                                setRestarted(true);
                                setMessages(prev => prev.filter(message => message.id === userMessageId || message.id === assistantId));
                            }
                            grounded = data.grounded === true;
                            setStatus('streaming');
                        } else if (parsed.event === 'error') {
                            throw new Error('Assistant response interrupted.');
                        } else if (!receivedMeta) {
                            throw new Error('Assistant session not established.');
                        } else if (parsed.event === 'delta') {
                            if (typeof data.text !== 'string') throw new Error('Invalid assistant text.');
                            answer += data.text;
                            if (answer.length > 16_000) throw new Error('Assistant answer exceeded limit.');
                            setMessages(prev => prev.map(message => message.id === assistantId
                                ? { ...message, content: redactAssistantSecrets(answer) } : message));
                        } else if (parsed.event === 'sources') {
                            citations = safeAssistantCitations(data.sources);
                        } else if (parsed.event === 'done') {
                            if (data.sessionId !== sessionIdRef.current || !isAssistantAnswerMode(data.mode) || !answer.trim()) {
                                throw new Error('Invalid assistant completion.');
                            }
                            mode = data.mode;
                            receivedDone = true;
                        }
                    }
                }
                if (!receivedMeta || !receivedDone || !mode || buffer.trim()) throw new Error('Incomplete assistant answer.');
                // No partial response or unvalidated source list is published as
                // complete; only the explicit completion event sets provenance.
                if (!citations.length && (mode === 'source-model' || mode === 'reviewed-guide' || mode === 'source-fallback')) {
                    mode = mode === 'source-model' ? 'general-model' : 'general-fallback';
                }
                const completedMode = mode;
                setMessages(prev => prev.map(message => message.id === assistantId
                    ? { ...message, sources: citations, mode: completedMode } : message));
                setUncertain(!grounded || mode === 'general-model' || mode === 'general-fallback' || mode === 'unavailable');
                finish();
            } catch {
                setMessages((prev) => prev.filter((message) => message.id !== assistantId));
                finish({
                    rateLimited: false,
                    message: 'The answer did not finish. An incomplete response is not shown as a completed answer. Please try again.',
                });
            }
        },
        [consent, messages],
    );

    return { messages, status, error, restarted, uncertain, isBusy: status === 'thinking' || status === 'streaming', ask, reset };
}
