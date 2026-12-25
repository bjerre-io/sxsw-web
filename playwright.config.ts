// End-to-end tests of a production build on a phone-sized screen, against sxsw-mcp's
// dev server (made-up data, a stand-in for Rauthy). Start them with `npm run e2e`:
// e2e/run.sh brings everything up. CHROMIUM names the browser, e.g. nixpkgs#chromium.
import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: 'e2e',
	timeout: 30_000,
	fullyParallel: true,
	workers: 6, // one backend; each worker has its own people (helpers.ts): no more than 6
	use: {
		baseURL: process.env.BASE_URL,
		viewport: { width: 390, height: 844 },
		isMobile: true,
		hasTouch: true,
		serviceWorkers: 'block', // only installable.spec.ts tests it
		launchOptions: { executablePath: process.env.CHROMIUM || undefined },
		trace: 'retain-on-failure'
	}
});
