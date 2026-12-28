import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { admin } from "./admin/routes.tsx";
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

app.route("/admin", admin);
app.route("/", site);

app.notFound((c) => c.html(<NotFound />, 404));
app.onError((error, c) => {
	console.error(error);
	return c.text("網站出了問題，請稍後再試。", 500);
});

export default app;
