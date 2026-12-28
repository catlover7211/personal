import { applyD1Migrations } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { Hono } from "hono";
import { SignJWT, exportJWK, generateKeyPair } from "jose";
import { beforeAll, describe, expect, inject, it, vi } from "vite-plus/test";
import { requireAccess } from "../src/auth.ts";
import { paint } from "../src/color.ts";

const ORIGIN = "https://catlover.party";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

async function fakeAsset(): Promise<Response> {
	return new Response(JPEG);
}

async function get(path: string): Promise<Response> {
	return exports.default.fetch(ORIGIN + path);
}

async function send(method: string, path: string, body?: object, origin = ORIGIN) {
	return exports.default.fetch(ORIGIN + path, {
		method,
		headers: { Origin: origin },
		body: body && "append" in body ? (body as FormData) : JSON.stringify(body),
	});
}

function photoForm(content: Uint8Array): FormData {
	const form = new FormData();
	form.set("width", "3000");
	form.set("height", "2000");
	for (const size of ["s", "m", "l"]) form.set(size, new File([content], `${size}.jpg`));
	return form;
}

async function upload(album: string): Promise<string> {
	const response = await send("POST", `/admin/api/albums/${album}/photos`, photoForm(JPEG));
	expect(response.status).toBe(201);
	return (await response.json<{ id: string }>()).id;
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
	// 測試環境沒有靜態檔案，這裡代替 public/seed/ 裡的初始照片。
	Object.assign(env, { ASSETS: { fetch: fakeAsset } });
});

describe("公開頁面", () => {
	it("首頁列出所有相簿", async () => {
		const html = await (await get("/")).text();
		expect(html).toContain("彰化高商");
		expect(html).toContain('href="/albums/japan"');
	});

	it("沒有這本相簿時回 404", async () => {
		expect((await get("/albums/nope")).status).toBe(404);
	});

	it("初始照片不能繞過檢查直接下載", async () => {
		expect((await get("/photos/tcivs-01/s.jpg")).status).toBe(200);
		expect((await get("/seed/tcivs-01/s.jpg")).status).toBe(404);
	});
});

describe("後台", () => {
	it("上傳的照片會出現在相簿裡，刪除後檔案也會消失", async () => {
		const id = await upload("japan");
		expect(await (await get("/albums/japan")).text()).toContain(id);
		const photo = await get(`/photos/${id}/l.jpg`);
		expect(new Uint8Array(await photo.arrayBuffer())).toEqual(JPEG);

		expect((await send("DELETE", `/admin/api/photos/${id}`)).status).toBe(204);
		expect((await get(`/photos/${id}/l.jpg`)).status).toBe(404);
		expect((await env.PHOTOS.list({ prefix: id })).objects).toEqual([]);
	});

	it("隱藏的照片連圖檔網址都打不開，後台還看得到", async () => {
		await send("PATCH", "/admin/api/photos/chsc-03", { hidden: true });
		expect((await get("/photos/chsc-03/m.jpg")).status).toBe(404);
		expect(await (await get("/albums/chsc")).text()).not.toContain("chsc-03");
		expect((await get("/admin/photos/chsc-03/m.jpg")).status).toBe(200);

		await send("PATCH", "/admin/api/photos/chsc-03", { hidden: false });
		expect((await get("/photos/chsc-03/m.jpg")).status).toBe(200);
	});

	it("隱藏整本相簿時，裡面的照片也一起隱藏", async () => {
		await send("PATCH", "/admin/api/albums/hanbok", { hidden: true });
		expect((await get("/albums/hanbok")).status).toBe(404);
		expect((await get("/photos/hanbok-kbc01/m.jpg")).status).toBe(404);
	});

	it("可以換首頁大圖和照片順序", async () => {
		await send("PUT", "/admin/api/hero", { id: "japan-firework" });
		expect(await (await get("/")).text()).toMatch(/class="hero-photo"[^>]*japan-firework/);

		const ids = ["tcivs-03", "tcivs-01", "tcivs-02"];
		await send("PUT", "/admin/api/albums/tcivs/order", { ids });
		const html = await (await get("/albums/tcivs")).text();
		const shown = Array.from(html.matchAll(/href="\/photos\/([^/]+)\//g), (match) => match[1]);
		expect(shown).toEqual(ids);
	});

	it("新增、刪除相簿", async () => {
		const album = { title: "畢業旅行", slug: "school-trip", wall: "#ff8800" };
		expect((await send("POST", "/admin/api/albums", album)).status).toBe(201);
		expect((await send("POST", "/admin/api/albums", album)).status).toBe(409);
		// 空相簿不會公開。
		expect((await get("/albums/school-trip")).status).toBe(404);
		const id = await upload("school-trip");
		expect((await get("/albums/school-trip")).status).toBe(200);

		await send("DELETE", "/admin/api/albums/school-trip");
		expect((await get("/albums/school-trip")).status).toBe(404);
		expect((await env.PHOTOS.list({ prefix: id })).objects).toEqual([]);
	});

	it("拒絕不合格的內容", async () => {
		const fake = photoForm(new TextEncoder().encode("<script>"));
		expect((await send("POST", "/admin/api/albums/japan/photos", fake)).status).toBe(400);
		expect((await send("POST", "/admin/api/albums/nope/photos", photoForm(JPEG))).status).toBe(404);
		const injected = { wall: "red;background:url(x)" };
		expect((await send("PATCH", "/admin/api/albums/japan", injected)).status).toBe(400);
		const otherAlbum = { cover: "tcivs-01" };
		expect((await send("PATCH", "/admin/api/albums/japan", otherAlbum)).status).toBe(404);
	});

	it("拒絕從其他網站送來的修改", async () => {
		const response = await send(
			"DELETE",
			"/admin/api/photos/japan-river",
			{},
			"https://evil.example",
		);
		expect(response.status).toBe(403);
		expect((await get("/photos/japan-river/s.jpg")).status).toBe(200);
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

describe("牆面顏色", () => {
	it("不管選什麼顏色，開燈關燈時文字都讀得清楚", () => {
		for (let step = 0; step < 512; step += 1) {
			const channels = [(step >> 6) & 7, (step >> 3) & 7, step & 7];
			const wall = `#${channels
				.map((c) =>
					Math.round((c * 255) / 7)
						.toString(16)
						.padStart(2, "0"),
				)
				.join("")}`;
			const [on, ink, off, inkOff] = Array.from(paint(wall).matchAll(/#[0-9a-f]{6}/g), (m) =>
				luminance(m[0]),
			);
			for (const [a, b] of [
				[on, ink],
				[off, inkOff],
			]) {
				const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
				expect(ratio, wall).toBeGreaterThan(4.4);
			}
		}
	});
});
