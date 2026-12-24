// The Worker's bindings and variables (cloudflare.config.ts; secrets set with cf).
import { env as cf } from 'cloudflare:workers';
import type { Fetcher } from '@cloudflare/workers-types';

export interface AppEnv {
	ISSUER: string;
	OIDC_CLIENT_ID: string;
	OIDC_CLIENT_SECRET: string;
	SESSION_KEY: string; // base64 of 32 random bytes
	API_BASE: string;
	PUBLIC_URL: string;
	READ_GROUP: string;
	WRITE_GROUP: string;
	API?: Fetcher; // service binding to api-auth (production)
	/** Development and tests only: call the sxsw service directly with plain fetch. */
	API_DIRECT?: string;
}

export const env = cf as unknown as AppEnv;
