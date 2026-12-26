// Listening together and playing on a TV are for a few people (docver sxsw-web
// changes/together-for-few.md). The service refuses the others as well.
import { env } from './env.js';

export const listens = (locals: App.Locals) => !!locals.user?.groups.includes(env.TOGETHER_GROUP);
