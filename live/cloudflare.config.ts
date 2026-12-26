// The second Worker (docver sxsw-web changes/live.md). No address of its own.
import { defineConfig, exports } from "cf/config";

export default defineConfig({
	worker: {
		name: "sxsw-live",
		entrypoint: "./index.ts",
		compatibilityDate: "2026-12-01",
		workersDev: false,
		previewUrls: false,
		observability: {
			enabled: true,
		},
		exports: {
			Room: exports.durableObject({ storage: "sqlite" }),
		},
	},
});
