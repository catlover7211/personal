import { Hono } from "hono";
import { getCard } from "./db.ts";
import { PHOTO_PATH, isSize, photoKey, readPhoto } from "./images.ts";
import { Page, Picture } from "./layout.tsx";

const ORIGIN = "https://catlover.party";
const DESCRIPTION = "林晉丞，拍照的人，也玩資安。";

export const site = new Hono();

site.get("/", async (c) => {
	const { photo, color, focus } = await getCard();
	return c.html(
		<Page
			title="Catlover｜林晉丞"
			color={color}
			assets="card"
			head={
				<>
					<meta name="description" content={DESCRIPTION} />
					<link rel="canonical" href={`${ORIGIN}/`} />
					<meta property="og:title" content="Catlover" />
					<meta property="og:description" content={DESCRIPTION} />
					<meta property="og:url" content={`${ORIGIN}/`} />
					{photo && (
						<meta property="og:image" content={`${ORIGIN}/photos/${photoKey(photo.id, "m")}`} />
					)}
					<meta name="twitter:card" content="summary_large_image" />
				</>
			}
		>
			<main class="stage">
				<div class="card" data-card>
					<section class="face front" aria-label="小卡正面">
						{/* 橫式照片裁成直式，實際要載入的寬度比小卡寬。 */}
						{photo && <Picture photo={photo} sizes="max(1000px, 140vw)" focus={focus} />}
						<h1>Catlover.</h1>
					</section>
					<section class="face back" aria-label="小卡背面">
						<h2>林晉丞</h2>
						<ul class="facts">
							<li>TCIVS CSE</li>
							<li>113 CSE Photographer</li>
							<li>第 54 屆全國技能競賽網路安全第 5 名</li>
							<li>2024 picoCTF 第 316 名</li>
							<li>Bunnies</li>
						</ul>
						<ul class="links">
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
				</div>
				<button type="button" class="flip" data-flip hidden>
					翻到背面
				</button>
			</main>
		</Page>,
	);
});

// 只有小卡上的那張照片是公開的。
site.get(PHOTO_PATH, async (c) => {
	const { id, file } = c.req.param();
	const size = file.slice(0, 1);
	const { photo } = await getCard();
	if (!isSize(size) || photo?.id !== id) return c.notFound();
	const response = await readPhoto(id, size, c.req.raw);
	// 只快取一小時，換掉的照片才會很快從訪客那邊消失。
	if (response.status !== 404) response.headers.set("Cache-Control", "public, max-age=3600");
	return response;
});

export function NotFound() {
	return (
		<Page title="找不到這一頁｜Catlover" color="#f7b9cf" assets="card">
			<main class="stage">
				<h1>找不到這一頁</h1>
				<p>
					<a href="/">回到小卡</a>
				</p>
			</main>
		</Page>
	);
}
