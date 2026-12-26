// The way to the crew's room in sxsw-live (docver sxsw-web changes/live.md). Without it, or
// when it fails, phones ask as often as before: nothing here may fail what a person does.
import type { RequestEvent } from '@sveltejs/kit';
import { api } from './api.js';
import { env, type Room } from './env.js';

/** What the crew's phones ask for again after a change that worked, if anything. */
export function concerns(method: string, path: string): 'session' | 'tv' | null {
	if (method === 'GET' || method === 'HEAD') return null;
	if (/^v1\/me\/(crew\/(session(\/(tv|move))?|join)|ratings\/[^/]+\/[^/]+)$/.test(path)) return 'session';
	return /^v1\/me\/tvs\/[^/]+\/(play|pause|resume)$/.test(path) ? 'tv' : null;
}

/** The room of the person's crew; null without a crew. */
export async function roomOf(event: RequestEvent): Promise<Room | null> {
	if (!env.ROOM) return null;
	const { crew } = await api<{ crew: { id: number } | null }>(event, '/me/crew');
	return crew && env.ROOM.getByName(String(crew.id));
}

/** Runs what tells a room; that it failed is only logged. */
export async function quietly<T>(tell: () => Promise<T>): Promise<T | null> {
	try {
		return await tell();
	} catch (e) {
		console.warn('live', e instanceof Error ? e.message : e);
		return null;
	}
}
