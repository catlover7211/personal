import { Hono } from "hono";
import { requireAccess, requireSameOrigin } from "./auth.ts";
import { BACKGROUNDS, LIMITS, getProfile, saveProfile } from "./profile.ts";
import type { Profile } from "./profile.ts";
import { Card, Page } from "./views.tsx";

export const admin = new Hono();

// 在自己電腦上開發時不用登入。正式建置時 import.meta.env.DEV 固定是 false。
admin.use(requireAccess(import.meta.env.DEV), requireSameOrigin);
admin.use(async (c, next) => {
	await next();
	c.header("Cache-Control", "private, no-store");
});

admin.get("/", async (c) => {
	const profile = await getProfile();
	return c.html(
		<Page
			title="編輯小卡｜Catlover"
			background={profile.background}
			head={
				<>
					<meta name="robots" content="noindex" />
					<link rel="stylesheet" href="/admin.css" />
					<script src="/admin.js" type="module" />
				</>
			}
		>
			<main class="editor">
				<Card profile={profile} />
				<form data-editor>
					<h2>編輯小卡</h2>
					<label>
						名字
						<input name="name" value={profile.name} maxlength={LIMITS.name} required />
					</label>
					<label>
						介紹
						<textarea name="bio" rows={5} maxlength={LIMITS.bio}>
							{profile.bio}
						</textarea>
					</label>
					<fieldset>
						<legend>底色</legend>
						{BACKGROUNDS.map(({ value, label }) => (
							<label class="swatch" style={`--swatch:${value}`}>
								<input
									type="radio"
									name="background"
									value={value}
									checked={value === profile.background}
								/>
								<span class="visually-hidden">{label}</span>
							</label>
						))}
					</fieldset>
					<div class="actions">
						<button type="submit">儲存</button>
						<a href="/">看網站</a>
					</div>
					<p role="status" data-status />
				</form>
			</main>
		</Page>,
	);
});

admin.put("/profile", async (c) => {
	const form = await c.req.formData().catch(() => new FormData());
	const read = (key: keyof Profile) => {
		const value = form.get(key);
		// 表單送出的換行是兩個字元，會讓字數和畫面上算的不一樣。
		return typeof value === "string" ? value.replaceAll("\r\n", "\n").trim() : "";
	};
	const profile: Profile = {
		name: read("name"),
		bio: read("bio"),
		background: read("background"),
	};

	if (!profile.name || Array.from(profile.name).length > LIMITS.name) {
		return c.text(`名字要填 1 到 ${LIMITS.name} 個字。`, 400);
	}
	if (Array.from(profile.bio).length > LIMITS.bio) {
		return c.text(`介紹最多 ${LIMITS.bio} 個字。`, 400);
	}
	if (!BACKGROUNDS.some(({ value }) => value === profile.background)) {
		return c.text("請選一個底色。", 400);
	}

	await saveProfile(profile);
	return c.body(null, 204);
});
