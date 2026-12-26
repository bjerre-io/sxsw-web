// The way to the crew's room in sxsw-live (docver sxsw-web changes/live.md). Without it, or
// when it fails, phones ask as often as before: nothing here may fail what a person does.
import type { RequestEvent } from '@sveltejs/kit';
import { api } from './api.js';
import { env, type Room } from './env.js';
import type { Crew } from '../types.js';

/** What the crew's phones ask for again after a change that worked, if anything. */
export function concerns(method: string, path: string): 'session' | 'tv' | null {
	if (method === 'GET' || method === 'HEAD') return null;
	if (/^v1\/me\/(crew\/(session(\/(tv|move))?|join)|ratings\/[^/]+\/[^/]+)$/.test(path)) return 'session';
	if (method === 'POST' && /^v1\/me\/invites\/[^/]+$/.test(path)) return 'session'; // joined
	return /^v1\/me\/tvs\/[^/]+\/(play|pause|resume)$/.test(path) ? 'tv' : null;
}

/** The room of the person's crew, and what the crew calls them; null without a crew. */
export async function placeOf(event: RequestEvent): Promise<{ room: Room; name: string } | null> {
	if (!env.ROOM) return null;
	const { crew } = await api<{ crew: (Crew & { id: number }) | null }>(event, '/me/crew');
	return crew && { room: env.ROOM.getByName(String(crew.id)), name: crew.members.find((m) => m.you)?.name ?? '' };
}
export const roomOf = async (event: RequestEvent) => (await placeOf(event))?.room;

/** Runs what tells a room; that it failed is only logged. */
export async function quietly<T>(tell: () => Promise<T>): Promise<T | null> {
	try {
		return await tell();
	} catch (e) {
		console.warn('live', e instanceof Error ? e.message : e);
		return null;
	}
}
