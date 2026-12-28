import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { admin } from "./admin.tsx";
import { getProfile } from "./profile.ts";
import { Card, Page } from "./views.tsx";

const ORIGIN = "https://catlover.party";

const app = new Hono();

app.use(
	secureHeaders({
		contentSecurityPolicy: {
			defaultSrc: ["'self'"],
			styleSrc: ["'self'", "'unsafe-inline'"],
			objectSrc: ["'none'"],
			baseUri: ["'none'"],
			frameAncestors: ["'none'"],
		},
		xFrameOptions: "DENY",
	}),
);

app.route("/admin", admin);

app.get("/", async (c) => {
	const profile = await getProfile();
	const title = `${profile.name}｜Catlover`;
	return c.html(
		<Page
			title={title}
			background={profile.background}
			head={
				<>
					<meta name="description" content={profile.bio} />
					<link rel="canonical" href={`${ORIGIN}/`} />
					<meta property="og:title" content={title} />
					<meta property="og:description" content={profile.bio} />
					<meta property="og:url" content={`${ORIGIN}/`} />
					<meta property="og:image" content={`${ORIGIN}/share.png`} />
					<meta name="twitter:card" content="summary_large_image" />
				</>
			}
		>
			<main>
				<Card profile={profile} />
			</main>
		</Page>,
	);
});

app.notFound(async (c) => {
	const { background } = await getProfile();
	return c.html(
		<Page
			title="這裡沒有東西｜Catlover"
			background={background}
			head={<meta name="robots" content="noindex" />}
		>
			<main class="message">
				<h1>這裡沒有東西</h1>
				<p>
					<a href="/">回去找貓</a>
				</p>
			</main>
		</Page>,
		404,
	);
});

app.onError((error, c) => {
	console.error(error);
	return c.text("網站出了問題，請稍後再試。", 500);
});

export default app;
