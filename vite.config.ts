import workersLint from "@cloudflare/oxlint-config/vite-plus";
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflare()],
	fmt: { useTabs: true },
	lint: {
		extends: [workersLint],
		env: workersLint.env,
		// Worker 的規則不適用於瀏覽器端的腳本和建置腳本。
		ignorePatterns: [...(workersLint.ignorePatterns ?? []), "public/**", "scripts/**"],
		options: { typeAware: true, typeCheck: true },
		rules: {
			curly: ["error", "multi-line"],
			"typescript/array-type": ["error", { default: "array" }],
			// D1 的查詢結果沒有型別，只能由我們標註。
			"typescript/no-unsafe-type-assertion": "off",
		},
		overrides: [
			{
				// 這裡的 JSX 是 Hono 在伺服器上產生的 HTML，不是 React。
				files: ["**/*.tsx"],
				rules: {
					"react/checked-requires-onchange-or-readonly": "off",
					"react/jsx-key": "off",
					"react/no-unknown-property": "off",
				},
			},
			{
				// `import * as entrypoint` lets defineConfig infer the Worker's types.
				// cf only reads the entrypoint's path and doesn't load the module.
				files: ["cloudflare.config.ts"],
				rules: { "import/no-namespace": "off" },
			},
			{
				// Workers Logs captures console output from the Worker.
				files: ["src/**"],
				rules: {
					"no-console": ["error", { allow: ["log", "warn", "error"] }],
				},
			},
		],
	},
});
