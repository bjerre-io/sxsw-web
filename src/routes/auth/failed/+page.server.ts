import { error } from '@sveltejs/kit';
import { env } from '#lib/server/env.js';
import type { PageServerLoad } from './$types';

// Where the callback sends a sign-in that didn't work: an error thrown by an endpoint
// gets a bare fallback page, one from a page gets the app's (+error.svelte).
export const load: PageServerLoad = ({ url }) => {
	if (url.searchParams.get('why') === 'group') {
		throw error(403, `Your account isn't in the group "${env.READ_GROUP}" that this app needs.`);
	}
	throw error(502, "Sign-in didn't work. Try again.");
};
