import { Hono } from "hono";
import { requireAccess, requireSameOrigin } from "../auth.ts";
import { getCard, getPhotos } from "../db.ts";
import { PHOTO_PATH, isSize, readPhoto } from "../images.ts";
import { Page, Picture } from "../layout.tsx";
import { api } from "./api.ts";

const PHOTOS = "/admin/photos";

export const admin = new Hono();

// 在自己電腦上開發時不用登入。正式建置時 import.meta.env.DEV 固定是 false。
admin.use(requireAccess(import.meta.env.DEV), requireSameOrigin);
admin.use(async (c, next) => {
	await next();
	c.header("Cache-Control", "private, no-store");
});

admin.route("/api", api);

admin.get(PHOTO_PATH, async (c) => {
	const { id, file } = c.req.param();
	const size = file.slice(0, 1);
	return isSize(size) ? readPhoto(id, size, c.req.raw) : c.notFound();
});

admin.get("/", async (c) => {
	const [card, photos] = await Promise.all([getCard(), getPhotos()]);
	const { photo, color, focus } = card;

	return c.html(
		<Page title="換小卡｜Catlover" color={color} assets="admin">
			<main class="admin">
				<section class="editor">
					<div class="face front" data-preview>
						{photo && <Picture photo={photo} sizes="1000px" base={PHOTOS} focus={focus} />}
						<p class="wordmark">Catlover.</p>
					</div>
					<div class="controls">
						<h1>換小卡</h1>
						<label>
							照片左右位置
							<input type="range" name="focus" min="0" max="100" value={focus} data-card-field />
						</label>
						<label>
							底色
							<input type="color" name="color" value={color} data-card-field />
						</label>
						{photo && (
							<label>
								照片描述，給看不到照片的人聽
								<input
									name="alt"
									value={photo.alt}
									maxlength={200}
									data-alt={`/admin/api/photos/${photo.id}`}
								/>
							</label>
						)}
						<a href="/">看網站</a>
					</div>
				</section>

				<section class="library">
					<h2>照片</h2>
					<p>點一張放上小卡。只有小卡上的那張會公開，其他的只有你看得到。</p>
					<label class="upload" data-upload>
						<input type="file" accept="image/*" multiple />
						上傳照片
					</label>
					<ul>
						{photos.map((item) => (
							<li>
								<button
									type="button"
									class="choice"
									data-choose={item.id}
									aria-pressed={item.id === photo?.id ? "true" : "false"}
								>
									<Picture photo={item} sizes="12rem" base={PHOTOS} lazy />
									{!item.alt && <span class="visually-hidden">沒有描述的照片</span>}
								</button>
								{item.id === photo?.id ? (
									<span>在小卡上</span>
								) : (
									<button type="button" class="link" data-delete={`/admin/api/photos/${item.id}`}>
										刪除
									</button>
								)}
							</li>
						))}
					</ul>
				</section>
			</main>
			<p class="status" role="status" data-status hidden />
		</Page>,
	);
});
