import type { D1Migration } from "cloudflare:test";

declare module "vite-plus/test" {
	interface ProvidedContext {
		migrations: D1Migration[];
	}
}
