// 把 photos/<相簿>/<檔名>.jpg 縮成三種尺寸，放到 public/seed/<相簿>-<檔名>/。
// 只有網站一開始就有的照片走這裡，之後的照片都從後台上傳到 R2。
import { existsSync } from "node:fs";
import { mkdir, readdir } from "node:fs/promises";
import sharp from "sharp";

const SIZES = { s: 640, m: 1280, l: 2400 };

for (const album of await readdir("photos")) {
	for (const file of await readdir(`photos/${album}`)) {
		const out = `public/seed/${album}-${file.replace(/\.jpg$/, "")}`;
		if (existsSync(`${out}/l.jpg`)) continue;
		await mkdir(out, { recursive: true });
		for (const [name, size] of Object.entries(SIZES)) {
			await sharp(`photos/${album}/${file}`)
				.rotate()
				.resize(size, size, { fit: "inside", withoutEnlargement: true })
				.jpeg({ quality: 82, mozjpeg: true })
				.toFile(`${out}/${name}.jpg`);
		}
	}
}
