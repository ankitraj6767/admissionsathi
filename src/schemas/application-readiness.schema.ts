import { z } from 'zod';

export const readinessNoteSchema = z.object({
    savedId: z.string().regex(/^[0-9a-f]{24}$/i),
    expectedRevision: z.string().regex(/^[a-f0-9]{64}$/),
    note: z.string().max(600, 'Keep your personal next step under 600 characters.'),
}).strict();
export type ReadinessNoteInput = z.infer<typeof readinessNoteSchema>;
