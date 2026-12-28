import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { admin } from "./admin/routes.tsx";
import { isPublicPhoto } from "./db.ts";
import { PHOTO_PATH, isSize, readPhoto } from "./images.ts";
import { NotFound, site } from "./site.tsx";

const app = new Hono();

app.use(
	secureHeaders({
		contentSecurityPolicy: {
			defaultSrc: ["'self'"],
			imgSrc: ["'self'", "blob:"],
			styleSrc: ["'self'", "'unsafe-inline'"],
			objectSrc: ["'none'"],
			baseUri: ["'none'"],
			frameAncestors: ["'none'"],
		},
		xFrameOptions: "DENY",
	}),
);

app.get(PHOTO_PATH, async (c) => {
	const { id, file } = c.req.param();
	const size = file.slice(0, 1);
	if (!isSize(size) || !(await isPublicPhoto(id))) return c.notFound();
	const response = await readPhoto(id, size, c.req.raw);
	// 只快取一小時，照片在後台隱藏或刪除後才會很快從訪客那邊消失。
	if (response.status !== 404) response.headers.set("Cache-Control", "public, max-age=3600");
	return response;
});

app.route("/admin", admin);
app.route("/", site);

app.notFound((c) => c.html(<NotFound />, 404));
app.onError((error, c) => {
	console.error(error);
	return c.text("網站出了問題，請稍後再試。", 500);
});

export default app;
