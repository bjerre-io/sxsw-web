import { listens } from '#lib/server/listens.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => ({
	user: locals.user && { name: locals.user.name, listens: listens(locals) }
});
