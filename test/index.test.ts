import { applyD1Migrations } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { Hono } from "hono";
import { SignJWT, exportJWK, generateKeyPair } from "jose";
import { beforeAll, describe, expect, inject, it, vi } from "vite-plus/test";
import { requireAccess } from "../src/auth.ts";
import { BACKGROUNDS } from "../src/profile.ts";

const ORIGIN = "https://catlover.party";
const PROFILE = { name: "貓", bio: "喵", background: "#274b85" };

async function get(path: string): Promise<Response> {
	return exports.default.fetch(ORIGIN + path);
}

async function save(profile: Record<string, string>, origin = ORIGIN): Promise<number> {
	const body = new FormData();
	for (const [key, value] of Object.entries(profile)) body.set(key, value);
	const headers = { Origin: origin };
	const response = await exports.default.fetch(`${ORIGIN}/admin/profile`, {
		method: "PUT",
		headers,
		body,
	});
	return response.status;
}

async function sign(audience: string, key: CryptoKey): Promise<string> {
	return new SignJWT({})
		.setProtectedHeader({ alg: "RS256", kid: "test" })
		.setIssuer(`https://${env.ACCESS_TEAM_DOMAIN}`)
		.setAudience(audience)
		.setExpirationTime("5m")
		.sign(key);
}

function luminance(hex: string): number {
	const channels = [1, 3, 5].map((start) => {
		const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

beforeAll(async () => {
	await applyD1Migrations(env.DB, inject("migrations"));
});

describe("小卡", () => {
	it("還沒改過內容時，顯示預設的介紹", async () => {
		const html = await (await get("/")).text();
		expect(html).toContain("林晉丞");
		expect(html).toContain("--background:#741f41");
	});

	it("以前存的底色已經不能選時，改用預設的底色", async () => {
		await env.DB.prepare(
			"INSERT INTO settings (key, value) VALUES ('background', '#ff9ec4')",
		).run();
		expect(await (await get("/")).text()).toContain("--background:#741f41");
	});

	it("其他網址回 404", async () => {
		for (const path of ["/albums/japan", "/photos/tcivs-01/m.jpg"]) {
			expect((await get(path)).status).toBe(404);
		}
	});

	it("貓和文字在每一種底色上都看得清楚", () => {
		for (const { value } of BACKGROUNDS) {
			expect((luminance("#f1eeea") + 0.05) / (luminance(value) + 0.05)).toBeGreaterThan(6);
		}
	});
});

describe("後台", () => {
	it("儲存後網站跟著更新", async () => {
		expect(await save({ ...PROFILE, bio: "<b>喵</b>" })).toBe(204);
		const html = await (await get("/")).text();
		expect(html).toContain("<title>貓｜Catlover</title>");
		expect(html).toContain("&lt;b&gt;喵&lt;/b&gt;");
		expect(html).toContain("--background:#274b85");
	});

	it("介紹的換行只算一個字", async () => {
		expect(await save({ ...PROFILE, bio: "喵\r\n".repeat(80).trim() })).toBe(204);
	});

	it("拒絕不合格的內容，原本的資料不變", async () => {
		await save(PROFILE);
		for (const change of [
			{ name: " " },
			{ name: "貓".repeat(13) },
			{ bio: "喵".repeat(161) },
			{ background: "red;background:url(x)" },
		]) {
			expect(await save({ ...PROFILE, ...change })).toBe(400);
		}
		expect(await save({})).toBe(400);
		expect(await (await get("/")).text()).toContain("<title>貓｜Catlover</title>");
	});

	it("拒絕從其他網站送來的修改", async () => {
		expect(await save(PROFILE, "https://evil.example")).toBe(403);
	});
});

describe("後台登入", () => {
	const app = new Hono().use(requireAccess(false)).get("/", (c) => c.text("後台"));

	async function request(token?: string): Promise<number> {
		const headers: HeadersInit = token ? { "Cf-Access-Jwt-Assertion": token } : {};
		return (await app.request("/", { headers })).status;
	}

	it("只接受 Access 簽給這個後台的憑證", async () => {
		const { publicKey, privateKey } = await generateKeyPair("RS256", { extractable: true });
		const stranger = await generateKeyPair("RS256");
		const jwk = { ...(await exportJWK(publicKey)), kid: "test", alg: "RS256" };
		vi.stubGlobal("fetch", async () => Response.json({ keys: [jwk] }));

		const audience = vi.spyOn(env, "ACCESS_AUD", "get");
		const setAudience = (value: string) => audience.mockReturnValue(value as typeof env.ACCESS_AUD);

		// 沒有設定 AUD 時，一律拒絕。
		setAudience("");
		expect(await request(await sign("", privateKey))).toBe(403);

		setAudience("this-admin");
		expect(await request()).toBe(403);
		expect(await request("not-a-token")).toBe(403);
		expect(await request(await sign("another-app", privateKey))).toBe(403);
		expect(await request(await sign("this-admin", stranger.privateKey))).toBe(403);
		expect(await request(await sign("this-admin", privateKey))).toBe(200);
	});
});
