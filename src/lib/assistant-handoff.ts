/** A question submitted on the homepage may be consumed once by the assistant
 * within the same browser JS session. Never put personal questions in a URL,
 * referrer, localStorage, sessionStorage or a server-rendered query prop. */
let pending: { question: string; expires: number } | undefined;
const TTL_MS = 60_000;

export function stageAssistantQuestion(question: string, now = Date.now()): string {
    const clean = question.trim().slice(0, 600);
    pending = clean.length >= 3 ? { question: clean, expires: now + TTL_MS } : undefined;
    return '/ai-assistant';
}
export function takeAssistantQuestion(now = Date.now()): string | undefined {
    const current = pending;
    pending = undefined;
    return current && current.expires > now ? current.question : undefined;
}
