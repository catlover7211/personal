import { Hono } from "hono";
import { paint } from "./color.ts";
import { coverOf, getHeroId, getPublicAlbums } from "./db.ts";
import type { AlbumWithPhotos, Photo } from "./db.ts";
import { photoKey } from "./images.ts";
import { LightSwitch, Page, Picture, SITE } from "./layout.tsx";

const PLAIN_WALL = "#ffffff";

export const site = new Hono();

function length(text: string): string {
	return `--n:${Math.max(2, Array.from(text).length)}`;
}

function AlbumWall(props: { album: AlbumWithPhotos; cover: Photo }) {
	const { album, cover } = props;
	return (
		<a class="wall paint" href={`/albums/${album.slug}`} style={paint(album.wall)}>
			<Picture photo={cover} sizes="(max-width: 760px) 100vw, 66vw" class="wall-photo" />
			<div class="wall-label">
				<h2 class="wall-title" style={length(album.title)}>
					{album.title}
				</h2>
				<p>{album.photos.length} 張照片</p>
			</div>
		</a>
	);
}

function About() {
	return (
		<section class="about paint" id="about" style={paint(PLAIN_WALL)}>
			<h2>林晉丞</h2>
			<div class="about-text">
				<p>我拍同學、舞台和天空，也拍旅行。TCIVS CSE，113 CSE Photographer，也是 Bunnies。</p>
				<p>鏡頭以外也玩資安：第 54 屆全國技能競賽網路安全第 5 名，2024 picoCTF 第 316 名。</p>
			</div>
			<ul class="contacts">
				<li>
					<a href="https://www.instagram.com/e__catt/">Instagram</a>
				</li>
				<li>
					<a href="https://discord.com/users/706474503328235565">Discord</a>
				</li>
				<li>
					<a href="mailto:bm963852@gmail.com">Email</a>
				</li>
				<li>
					<a href="https://github.com/catlover7211">GitHub</a>
				</li>
			</ul>
		</section>
	);
}

site.get("/", async (c) => {
	const [albums, heroId] = await Promise.all([getPublicAlbums(), getHeroId()]);
	const photos = albums.flatMap((album) => album.photos);
	const hero = photos.find((photo) => photo.id === heroId) ?? photos[0];
	const heroAlbum = albums.find((album) => album.slug === hero?.album_slug);

	return c.html(
		<Page
			title={`${SITE.name}｜林晉丞的攝影作品集`}
			wall={heroAlbum?.wall ?? PLAIN_WALL}
			path="/"
			image={hero}
		>
			<header class="bar">
				<a href="#about">關於我</a>
				<LightSwitch />
			</header>
			<main>
				<h1 class="wordmark">{SITE.name}.</h1>
				{hero && <Picture photo={hero} sizes="100vw" eager class="hero-photo" />}
				{albums.length === 0 && <p class="empty">照片還在整理，過一陣子再回來看看。</p>}
				<nav class="swatches" aria-label="相簿">
					{albums.map((album) => (
						<a class="paint" href={`/albums/${album.slug}`} style={paint(album.wall)}>
							{album.title}
						</a>
					))}
				</nav>
				{albums.map((album) => {
					const cover = coverOf(album);
					return cover && <AlbumWall album={album} cover={cover} />;
				})}
				<About />
			</main>
		</Page>,
	);
});

/** 橫式照片大小交錯：一張獨佔一列，接著兩張並排。直式照片一律並排，才不會高過螢幕。 */
function hang(photos: Photo[]): Photo[][] {
	const rows: Photo[][] = [];
	let solo = true;
	for (let i = 0; i < photos.length; solo = !solo) {
		const photo = photos[i];
		const count = solo && photo.width > photo.height ? 1 : 2;
		rows.push(photos.slice(i, i + count));
		i += count;
	}
	return rows;
}

site.get("/albums/:slug", async (c) => {
	const albums = await getPublicAlbums();
	const index = albums.findIndex((album) => album.slug === c.req.param("slug"));
	const album = albums[index];
	if (!album) return c.notFound();
	const next = albums[(index + 1) % albums.length];

	return c.html(
		<Page
			title={`${album.title}｜${SITE.name}`}
			wall={album.wall}
			path={`/albums/${album.slug}`}
			image={coverOf(album)}
			script="/viewer.js"
		>
			<header class="bar">
				<a href="/">{SITE.name}</a>
				<LightSwitch />
			</header>
			<main>
				<h1 class="album-title" style={length(album.title)}>
					{album.title}
				</h1>
				<div class="rows">
					{hang(album.photos).map((row, rowIndex) => (
						<div class="row">
							{row.map((photo) => (
								<figure
									class={row.length === 1 && photo.width <= photo.height ? "portrait" : undefined}
									style={`--ratio:${photo.width / photo.height}`}
								>
									<a href={`/photos/${photoKey(photo.id, "l")}`} data-photo>
										<Picture
											photo={photo}
											sizes={row.length === 1 ? "100vw" : "(max-width: 760px) 100vw, 50vw"}
											eager={rowIndex === 0}
										/>
									</a>
									{photo.caption && <figcaption>{photo.caption}</figcaption>}
								</figure>
							))}
						</div>
					))}
				</div>
			</main>
			{next !== album && (
				<a class="next paint" href={`/albums/${next.slug}`} style={paint(next.wall)}>
					<span>下一本相簿</span>
					<strong>{next.title}</strong>
				</a>
			)}
			<dialog class="viewer" aria-label="看大圖">
				<img alt="" />
				<div class="viewer-bar">
					<p aria-live="polite" />
					<button type="button" class="link" data-step="-1">
						上一張
					</button>
					<button type="button" class="link" data-step="1">
						下一張
					</button>
					<button type="button" class="link" data-close>
						關閉
					</button>
				</div>
			</dialog>
		</Page>,
	);
});

export function NotFound() {
	return (
		<Page title={`找不到這一頁｜${SITE.name}`} wall="#8cc3ea">
			<header class="bar">
				<a href="/">{SITE.name}</a>
				<LightSwitch />
			</header>
			<main class="message">
				<h1>找不到這一頁</h1>
				<p>
					相簿可能改了網址，或已經收起來了。<a href="/">回首頁看所有相簿</a>
				</p>
			</main>
		</Page>
	);
}
