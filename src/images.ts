import { env } from "cloudflare:workers";
import type { Photo } from "./db.ts";

export const SIZES = { s: 640, m: 1280, l: 2400 } as const;
export type Size = keyof typeof SIZES;

export const PHOTO_PATH = "/photos/:id/:file{[sml][.]jpg}";

export function isSize(value: string): value is Size {
	return value in SIZES;
}

export function photoKey(id: string, size: Size): string {
	return `${id}/${size}.jpg`;
}

export function srcSet(photo: Photo, base: string): string {
	const longest = Math.max(photo.width, photo.height);
	const widths = new Map<number, Size>();
	for (const size of ["s", "m", "l"] as const) {
		const width = Math.round(photo.width * Math.min(1, SIZES[size] / longest));
		if (!widths.has(width)) widths.set(width, size);
	}
	return [...widths]
		.map(([width, size]) => `${base}/${photoKey(photo.id, size)} ${width}w`)
		.join(", ");
}

/** 上傳的照片在 R2，網站一開始就有的照片在靜態檔案裡。 */
export async function readPhoto(id: string, size: Size, request: Request): Promise<Response> {
	const headers = new Headers({
		"Content-Type": "image/jpeg",
		"X-Content-Type-Options": "nosniff",
	});
	const key = photoKey(id, size);
	const object = await env.PHOTOS.get(key, { onlyIf: request.headers });
	if (object) {
		headers.set("ETag", object.httpEtag);
		return "body" in object
			? new Response(object.body, { headers })
			: new Response(null, { status: 304, headers });
	}

	const seed = await env.ASSETS.fetch(new URL(`/seed/${key}`, request.url), {
		headers: request.headers,
	});
	if (!seed.ok && seed.status !== 304) return new Response("找不到這張照片", { status: 404 });
	const etag = seed.headers.get("ETag");
	if (etag) headers.set("ETag", etag);
	return new Response(seed.body, { status: seed.status, headers });
}
