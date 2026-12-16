import type { WriteEffect } from '@/lib/query/effects';
import { useWrite } from '@/lib/query/use-write';
import { implementTicket, resumeTicket } from './api';

// A ticket's write that queues a resolver session: the ticket where it shows, the projects that
// count it, and the sessions (D197). Resume, and the answers to a stopped session's questions.
export const TICKET_RESUMED: readonly WriteEffect[] = ['ticket', 'project', 'session'];

// A planned ticket started queues one too: its plan says it, and the tickets of the projects.
export const useImplementTicket = () => useWrite(implementTicket, ['plan', 'session']);

// A resume queues a resolver session.
export const useResumeTicket = () => useWrite(resumeTicket, TICKET_RESUMED);
