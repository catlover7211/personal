import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.tsx" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "catlover-photos",
		compatibilityDate: "2026-12-17",
		entrypoint,
		domains: ["catlover.party"],
		// 後台靠 catlover.party 前面的 Cloudflare Access 保護，所以不開 workers.dev 網址。
		workersDev: false,
		previewUrls: false,
		observability: { enabled: true },
		env: {
			DB: bindings.d1({ id: "0c3f1a17-9e97-4eb8-ac63-0ead61817a33", name: "catlover-photos" }),
			ACCESS_TEAM_DOMAIN: bindings.text("catlover7211.cloudflareaccess.com"),
			// Access 應用程式「catlover.party 後台」的 AUD。留空時後台一律拒絕登入。
			ACCESS_AUD: bindings.text("52503bb35cf3d11ad43e5cd579bbff12cec2769246607148a5fdc030e1985343"),
		},
	},
});
