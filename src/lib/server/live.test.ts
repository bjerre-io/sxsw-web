import { expect, test, vi } from 'vitest';
vi.mock('./env.js', () => ({ env: {} }));
import { concerns } from './live.js';

test('what the other phones hear of', () => {
	const of = (s: string) => concerns(...(s.split(' ') as [string, string]));
	for (const s of ['PUT v1/me/crew/session', 'DELETE v1/me/crew/session', 'PUT v1/me/crew/session/tv', 'POST v1/me/crew/session/move', 'POST v1/me/crew/join', 'POST v1/me/invites/4', 'PUT v1/me/ratings/artist/7', 'DELETE v1/me/ratings/film/7'])
		expect(of(s), s).toBe('session');
	for (const s of ['POST v1/me/tvs/3/play', 'POST v1/me/tvs/3/pause', 'POST v1/me/tvs/3/resume']) expect(of(s), s).toBe('tv');
	for (const s of ['GET v1/me/crew/session', 'HEAD v1/me/crew/session', 'POST v1/me/lists', 'PATCH v1/me/lists/4', 'DELETE v1/me/crew', 'POST v1/me/tvs', 'POST v1/me/crew/look', 'POST v1/me/crew/invites', 'DELETE v1/me/crew/invites/4', 'DELETE v1/me/invites/4', 'GET v1/me/invites']) expect(of(s), s).toBeNull();
});
