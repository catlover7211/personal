import { env } from "cloudflare:workers";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { isHexColor } from "../color.ts";
import { UPLOAD_ALBUM, setting } from "../db.ts";
import { SIZES, photoKey } from "../images.ts";
import type { Size } from "../images.ts";

const SIZE_NAMES = Object.keys(SIZES) as Size[];
const MAX_UPLOAD = 20 * 1024 * 1024;

export const api = new Hono();

/** 後台會送來的欄位。內容還沒檢查過，用之前都要驗證。 */
interface Body {
	photo?: unknown;
	color?: unknown;
	focus?: unknown;
	alt?: unknown;
}

async function readJson(request: Request): Promise<Body> {
	const body: unknown = await request.json().catch(() => null);
	return typeof body === "object" && body !== null ? body : {};
}

async function removeFiles(id: string): Promise<void> {
	await env.PHOTOS.delete(SIZE_NAMES.map((size) => photoKey(id, size)));
}

api.patch("/card", async (c) => {
	const { photo, color, focus } = await readJson(c.req.raw);
	const changes: D1PreparedStatement[] = [];

	if (photo !== undefined) {
		const found =
			typeof photo === "string" &&
			(await env.DB.prepare("SELECT 1 AS found FROM photos WHERE id = ?").bind(photo).first());
		if (!found) return c.text("找不到這張照片。", 404);
		changes.push(setting("hero", photo));
	}
	if (color !== undefined) {
		if (!isHexColor(color)) return c.text("請選一個顏色。", 400);
		changes.push(setting("color", color));
	}
	if (focus !== undefined) {
		if (typeof focus !== "number" || !(focus >= 0 && focus <= 100)) {
			return c.text("照片位置要在 0 到 100 之間。", 400);
		}
		changes.push(setting("focus", String(focus)));
	}
	if (changes.length === 0) return c.text("沒有要修改的內容。", 400);

	await env.DB.batch(changes);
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
	"/photos",
	bodyLimit({ maxSize: MAX_UPLOAD, onError: (c) => c.text("這張照片太大了。", 413) }),
	async (c) => {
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

		const id = crypto.randomUUID();
		try {
			await Promise.all(
				files.map(([size, file]) =>
					env.PHOTOS.put(photoKey(id, size), file, { httpMetadata: { contentType: "image/jpeg" } }),
				),
			);
			await env.DB.prepare(
				"INSERT INTO photos (id, album_slug, width, height, position) VALUES (?, ?, ?, ?, 0)",
			)
				.bind(id, UPLOAD_ALBUM, width, height)
				.run();
		} catch (error) {
			await removeFiles(id);
			throw error;
		}
		return c.json({ id }, 201);
	},
);

api.patch("/photos/:id", async (c) => {
	const { alt } = await readJson(c.req.raw);
	if (typeof alt !== "string" || alt.length > 200) return c.text("文字最多 200 個字。", 400);
	const result = await env.DB.prepare("UPDATE photos SET alt = ? WHERE id = ?")
		.bind(alt.trim(), c.req.param("id"))
		.run();
	if (result.meta.changes === 0) return c.text("找不到這張照片。", 404);
	return c.body(null, 204);
});

api.delete("/photos/:id", async (c) => {
	const id = c.req.param("id");
	const result = await env.DB.prepare(
		`DELETE FROM photos
		WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'hero' AND value = ?1)`,
	)
		.bind(id)
		.run();
	if (result.meta.changes === 0) {
		return c.text("這張照片正在小卡上，或已經刪掉了。要刪的話，先換一張照片。", 409);
	}
	await removeFiles(id);
	return c.body(null, 204);
});
