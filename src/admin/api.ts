import { env } from "cloudflare:workers";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { isHexColor } from "../color.ts";
import { SIZES, photoKey } from "../images.ts";
import type { Size } from "../images.ts";

const SIZE_NAMES = Object.keys(SIZES) as Size[];
const MAX_UPLOAD = 20 * 1024 * 1024;

export const api = new Hono();

/** 後台會送來的欄位。內容還沒檢查過，用之前都要驗證。 */
interface Body {
	title?: unknown;
	slug?: unknown;
	wall?: unknown;
	hidden?: unknown;
	cover?: unknown;
	caption?: unknown;
	alt?: unknown;
	ids?: unknown;
	id?: unknown;
}

async function readJson(request: Request): Promise<Body> {
	const body: unknown = await request.json().catch(() => null);
	return typeof body === "object" && body !== null ? body : {};
}

function text(value: unknown, max: number): string | null {
	return typeof value === "string" && value.trim().length <= max ? value.trim() : null;
}

function ids(value: unknown): string[] | null {
	return Array.isArray(value) && value.every((id) => typeof id === "string") ? value : null;
}

async function removeFiles(photoIds: string[]): Promise<void> {
	const keys = photoIds.flatMap((id) => SIZE_NAMES.map((size) => photoKey(id, size)));
	// R2 一次最多刪 1000 個檔案。
	for (let i = 0; i < keys.length; i += 1000) await env.PHOTOS.delete(keys.slice(i, i + 1000));
}

api.post("/albums", async (c) => {
	const body = await readJson(c.req.raw);
	const title = text(body.title, 20);
	const slug = text(body.slug, 40);
	if (!title) return c.text("請填相簿名稱，最多 20 個字。", 400);
	if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
		return c.text("網址只能用小寫英文、數字和連字號，例如 school-trip。", 400);
	}
	if (!isHexColor(body.wall)) return c.text("請選一個牆面顏色。", 400);

	const result = await env.DB.prepare(
		`INSERT INTO albums (slug, title, wall, position)
		SELECT ?, ?, ?, COALESCE(MAX(position), -1) + 1 FROM albums WHERE true
		ON CONFLICT (slug) DO NOTHING`,
	)
		.bind(slug, title, body.wall)
		.run();
	if (result.meta.changes === 0) return c.text("這個網址已經有相簿在用，請換一個。", 409);
	return c.json({ slug }, 201);
});

api.put("/albums/order", async (c) => {
	const slugs = ids((await readJson(c.req.raw)).ids);
	if (!slugs?.length) return c.text("順序沒有存到，請重新整理後再試。", 400);
	const update = env.DB.prepare("UPDATE albums SET position = ? WHERE slug = ?");
	await env.DB.batch(slugs.map((slug, index) => update.bind(index, slug)));
	return c.body(null, 204);
});

api.patch("/albums/:slug", async (c) => {
	const slug = c.req.param("slug");
	const body = await readJson(c.req.raw);
	const changes: D1PreparedStatement[] = [];

	if ("title" in body) {
		const title = text(body.title, 20);
		if (!title) return c.text("請填相簿名稱，最多 20 個字。", 400);
		changes.push(env.DB.prepare("UPDATE albums SET title = ? WHERE slug = ?").bind(title, slug));
	}
	if ("wall" in body) {
		if (!isHexColor(body.wall)) return c.text("請選一個牆面顏色。", 400);
		changes.push(env.DB.prepare("UPDATE albums SET wall = ? WHERE slug = ?").bind(body.wall, slug));
	}
	if ("hidden" in body) {
		changes.push(
			env.DB.prepare("UPDATE albums SET hidden = ? WHERE slug = ?").bind(
				body.hidden === true ? 1 : 0,
				slug,
			),
		);
	}
	if (typeof body.cover === "string") {
		changes.push(
			env.DB.prepare(
				`UPDATE albums SET cover_id = ?1
				WHERE slug = ?2 AND EXISTS (SELECT 1 FROM photos WHERE id = ?1 AND album_slug = ?2)`,
			).bind(body.cover, slug),
		);
	}
	if (changes.length === 0) return c.text("沒有要修改的內容。", 400);

	const results = await env.DB.batch(changes);
	const missed = results.some((result) => result.meta.changes === 0);
	if (missed) return c.text("找不到這本相簿或照片。", 404);
	return c.body(null, 204);
});

api.delete("/albums/:slug", async (c) => {
	const slug = c.req.param("slug");
	const { results } = await env.DB.prepare("SELECT id FROM photos WHERE album_slug = ?")
		.bind(slug)
		.all<{ id: string }>();
	await env.DB.batch([
		env.DB.prepare("DELETE FROM photos WHERE album_slug = ?").bind(slug),
		env.DB.prepare("DELETE FROM albums WHERE slug = ?").bind(slug),
	]);
	await removeFiles(results.map((photo) => photo.id));
	return c.body(null, 204);
});

api.put("/albums/:slug/order", async (c) => {
	const photoIds = ids((await readJson(c.req.raw)).ids);
	if (!photoIds?.length) return c.text("順序沒有存到，請重新整理後再試。", 400);
	const update = env.DB.prepare("UPDATE photos SET position = ? WHERE id = ? AND album_slug = ?");
	await env.DB.batch(photoIds.map((id, index) => update.bind(index, id, c.req.param("slug"))));
	return c.body(null, 204);
});

function isDimension(value: number): boolean {
	return Number.isInteger(value) && value > 0 && value < 100_000;
}

async function isJpeg(file: File): Promise<boolean> {
	const start = new Uint8Array(await file.slice(0, 3).arrayBuffer());
	return start[0] === 0xff && start[1] === 0xd8 && start[2] === 0xff;
}

api.post(
	"/albums/:slug/photos",
	bodyLimit({ maxSize: MAX_UPLOAD, onError: (c) => c.text("這張照片太大了。", 413) }),
	async (c) => {
		const slug = c.req.param("slug");
		const form = await c.req.formData();
		const width = Number(form.get("width"));
		const height = Number(form.get("height"));
		if (!isDimension(width) || !isDimension(height)) return c.text("讀不到照片的尺寸。", 400);

		const files: [Size, File][] = [];
		for (const size of SIZE_NAMES) {
			const file = form.get(size);
			if (file === null || typeof file === "string" || !(await isJpeg(file))) {
				return c.text("照片檔案不完整。", 400);
			}
			files.push([size, file]);
		}
		const album = await env.DB.prepare("SELECT 1 AS found FROM albums WHERE slug = ?")
			.bind(slug)
			.first();
		if (!album) return c.text("找不到這本相簿。", 404);

		const id = crypto.randomUUID();
		try {
			await Promise.all(
				files.map(([size, file]) =>
					env.PHOTOS.put(photoKey(id, size), file, {
						httpMetadata: { contentType: "image/jpeg" },
					}),
				),
			);
			await env.DB.prepare(
				`INSERT INTO photos (id, album_slug, width, height, position)
				SELECT ?1, ?2, ?3, ?4, COALESCE(MAX(position), -1) + 1 FROM photos WHERE album_slug = ?2`,
			)
				.bind(id, slug, width, height)
				.run();
		} catch (error) {
			await removeFiles([id]);
			throw error;
		}
		return c.json({ id }, 201);
	},
);

api.patch("/photos/:id", async (c) => {
	const id = c.req.param("id");
	const body = await readJson(c.req.raw);
	const changes: D1PreparedStatement[] = [];

	for (const field of ["caption", "alt"] as const) {
		if (!(field in body)) continue;
		const value = text(body[field], 200);
		if (value === null) return c.text("文字最多 200 個字。", 400);
		changes.push(env.DB.prepare(`UPDATE photos SET ${field} = ? WHERE id = ?`).bind(value, id));
	}
	if ("hidden" in body) {
		changes.push(
			env.DB.prepare("UPDATE photos SET hidden = ? WHERE id = ?").bind(
				body.hidden === true ? 1 : 0,
				id,
			),
		);
	}
	if (changes.length === 0) return c.text("沒有要修改的內容。", 400);

	const results = await env.DB.batch(changes);
	if (results.some((result) => result.meta.changes === 0)) return c.text("找不到這張照片。", 404);
	return c.body(null, 204);
});

api.delete("/photos/:id", async (c) => {
	const id = c.req.param("id");
	await env.DB.prepare("DELETE FROM photos WHERE id = ?").bind(id).run();
	await removeFiles([id]);
	return c.body(null, 204);
});

api.put("/hero", async (c) => {
	const { id } = await readJson(c.req.raw);
	const result = await env.DB.prepare(
		`INSERT INTO settings (key, value) SELECT 'hero', id FROM photos WHERE id = ?
		ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
	)
		.bind(typeof id === "string" ? id : "")
		.run();
	if (result.meta.changes === 0) return c.text("找不到這張照片。", 404);
	return c.body(null, 204);
});
