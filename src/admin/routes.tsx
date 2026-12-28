import { Hono } from "hono";
import type { Child } from "hono/jsx";
import { requireAccess, requireSameOrigin } from "../auth.ts";
import { paint } from "../color.ts";
import { coverOf, getAlbums, getHeroId } from "../db.ts";
import { PHOTO_PATH, isSize, readPhoto } from "../images.ts";
import { LightSwitch, Page, Picture } from "../layout.tsx";
import { api } from "./api.ts";

const ADMIN_WALL = "#ffffff";
const ADMIN_PHOTOS = "/admin/photos";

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

function AdminPage(props: { title: string; back?: string; children: Child }) {
	return (
		<Page title={`${props.title}｜後台`} wall={ADMIN_WALL} script="/admin.js" styles="/admin.css">
			<header class="bar">
				{props.back ? <a href={props.back}>所有相簿</a> : <a href="/">看網站</a>}
				<LightSwitch />
			</header>
			<main class="admin">{props.children}</main>
			<p class="status" role="status" data-status hidden />
		</Page>
	);
}

function MoveButtons() {
	return (
		<>
			<button type="button" class="link" data-move="-1">
				往前
			</button>
			<button type="button" class="link" data-move="1">
				往後
			</button>
		</>
	);
}

admin.get("/", async (c) => {
	const [albums, heroId] = await Promise.all([getAlbums(), getHeroId()]);
	const hero = albums.flatMap((album) => album.photos).find((photo) => photo.id === heroId);

	return c.html(
		<AdminPage title="相簿">
			<h1>相簿</h1>
			<ol class="album-list" data-sortable="/admin/api/albums/order">
				{albums.map((album) => {
					const cover = coverOf(album);
					return (
						<li class="paint" style={paint(album.wall)} data-id={album.slug} draggable>
							<a href={`/admin/albums/${album.slug}`}>
								{cover ? (
									<Picture photo={cover} sizes="8rem" base={ADMIN_PHOTOS} />
								) : (
									<span class="no-cover" />
								)}
								<strong>{album.title}</strong>
								<span>
									{album.photos.length} 張照片{album.hidden ? "，已隱藏" : ""}
								</span>
							</a>
							<div class="actions">
								<MoveButtons />
							</div>
						</li>
					);
				})}
			</ol>

			<form class="new-album" data-new-album>
				<h2>新增相簿</h2>
				<label>
					名稱
					<input name="title" required maxlength={20} />
				</label>
				<label>
					網址
					<input
						name="slug"
						required
						maxlength={40}
						pattern="[a-z0-9]+(-[a-z0-9]+)*"
						placeholder="school-trip"
						title="小寫英文、數字和連字號"
						autocapitalize="none"
					/>
				</label>
				<label>
					牆面顏色
					<input name="wall" type="color" value="#8cc3ea" />
				</label>
				<button type="submit" class="button">
					新增相簿
				</button>
			</form>

			<section class="current-hero">
				<h2>首頁大圖</h2>
				{hero && <Picture photo={hero} sizes="20rem" base={ADMIN_PHOTOS} />}
				<p>要換的話，打開相簿，在照片下面按「設為首頁大圖」。</p>
			</section>
		</AdminPage>,
	);
});

admin.get("/albums/:slug", async (c) => {
	const [albums, heroId] = await Promise.all([getAlbums(), getHeroId()]);
	const album = albums.find((item) => item.slug === c.req.param("slug"));
	if (!album) return c.notFound();
	const cover = coverOf(album);
	const endpoint = `/admin/api/albums/${album.slug}`;

	return c.html(
		<AdminPage title={album.title} back="/admin">
			<div class="album-settings paint" style={paint(album.wall)} data-endpoint={endpoint}>
				<label>
					名稱
					<input name="title" value={album.title} required maxlength={20} data-field />
				</label>
				<label>
					牆面顏色
					<input name="wall" type="color" value={album.wall} data-field data-reload />
				</label>
				<label class="check">
					<input name="hidden" type="checkbox" checked={album.hidden === 1} data-field />
					隱藏整本相簿
				</label>
				<button type="button" class="link" data-delete="/admin">
					刪除相簿
				</button>
			</div>

			<label class="drop" data-upload={`${endpoint}/photos`}>
				<input type="file" accept="image/*" multiple />
				<strong>選擇照片，或把照片拖到這裡</strong>
				<span>可以一次選很多張。上傳前會自動縮圖，並移除拍攝地點等資訊。</span>
			</label>

			{album.photos.length === 0 && <p>這本相簿還沒有照片，所以不會出現在網站上。</p>}
			<ol class="photo-list" data-sortable={`${endpoint}/order`}>
				{album.photos.map((photo) => (
					<li
						data-id={photo.id}
						data-endpoint={`/admin/api/photos/${photo.id}`}
						class={photo.hidden ? "is-hidden" : undefined}
						draggable
					>
						<Picture photo={photo} sizes="(max-width: 760px) 100vw, 22rem" base={ADMIN_PHOTOS} />
						<p class="roles">
							{[
								photo.id === cover?.id && "相簿封面",
								photo.id === heroId && "首頁大圖",
								photo.hidden === 1 && "已隱藏",
							]
								.filter(Boolean)
								.join("、")}
						</p>
						<label>
							說明
							<input
								name="caption"
								value={photo.caption}
								maxlength={200}
								placeholder="顯示在照片下面，可以不填"
								data-field
							/>
						</label>
						<label>
							替代文字
							<input
								name="alt"
								value={photo.alt}
								maxlength={200}
								placeholder="描述畫面，給看不到照片的人聽"
								data-field
							/>
						</label>
						<div class="actions">
							<MoveButtons />
							<button type="button" class="link" data-hide={photo.hidden ? "false" : "true"}>
								{photo.hidden ? "重新顯示" : "隱藏"}
							</button>
							{photo.id !== cover?.id && (
								<button type="button" class="link" data-cover={endpoint}>
									設為封面
								</button>
							)}
							{photo.id !== heroId && (
								<button type="button" class="link" data-hero>
									設為首頁大圖
								</button>
							)}
							<button type="button" class="link" data-delete="">
								刪除
							</button>
						</div>
					</li>
				))}
			</ol>
		</AdminPage>,
	);
});
